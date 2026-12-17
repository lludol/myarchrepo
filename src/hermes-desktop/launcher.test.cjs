const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { test } = require('node:test')

const launcher = fs.readFileSync(process.env.HERMES_LAUNCHER_PATH || path.join(__dirname, 'hermes-desktop'), 'utf8')

function runLauncher(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'hermes-launcher-test-'))
  t.after(() => fs.rmSync(home, { recursive: true, force: true }))
  fs.mkdirSync(path.join(home, '.config'))
  fs.writeFileSync(path.join(home, '.config', 'hermes-desktop-flags.conf'),
    '# comment\n\n  --disable-vulkan  \n--flag=two words\n--literal=$(touch should-not-exist)\n')
  const env = { HOME: home, PATH: '/usr/bin:/bin' }
  // Replace only the final process launch, so tests exercise the real wrapper
  // without starting Electron or touching the user's home.
  const result = spawnSync('/bin/bash', ['-c', `
    exec() {
      /bin/bash -c 'printf "%s\\0" "$@"' probe "$@"
    }
    ${launcher}
  `, 'hermes-desktop', 'hermes://test'], { env, cwd: home, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  return { home, stderr: result.stderr, values: result.stdout.split('\0').slice(0, -1) }
}

test('the launcher marks a packaged, remote-only client', t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'hermes-launcher-env-'))
  t.after(() => fs.rmSync(home, { recursive: true, force: true }))
  const result = spawnSync('/bin/bash', ['-c', `
    exec() {
      /bin/bash -c 'printf "%s\\0" "\${HERMES_DESKTOP_IS_PACKAGED:-}" "\${HERMES_DESKTOP_PACKAGE_MANAGED_RUNTIME:-}" "\${HERMES_DESKTOP_IGNORE_EXISTING:-}"' probe
    }
    ${launcher}
  `, 'hermes-desktop'], { env: { HOME: home, PATH: '/usr/bin:/bin' }, cwd: home, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(result.stdout.split('\0').slice(0, -1), ['1', '1', '1'])
})

test('the launcher keeps Electron flags and desktop arguments literal', t => {
  const result = runLauncher(t)
  assert.deepEqual(result.values, [
    'electron44', '--disable-vulkan', '--flag=two words',
    '--literal=$(touch should-not-exist)',
    '/usr/lib/hermes-desktop/app.asar', 'hermes://test'
  ])
  assert.equal(fs.existsSync(path.join(result.home, 'should-not-exist')), false)
  assert.equal(result.stderr, '')
})
