#!/bin/bash
# Build a package in a throwaway Arch base-devel container: test-build.sh <pkgdir>
set -euo pipefail

pkgdir=$(cd -- "$1" && pwd)
image=archlinux:base-devel

# Docker Hub occasionally times out; retry the pull so a network blip does not
# fail the whole update.
max_attempts=5
for ((attempt = 1; attempt <= max_attempts; attempt++)); do
  docker pull --quiet "$image" && break

  if ((attempt == max_attempts)); then
    echo "Failed to pull ${image} after ${max_attempts} attempts." >&2
    exit 1
  fi

  echo "Pull of ${image} failed; retrying (${attempt}/${max_attempts})..." >&2
  sleep $((attempt * 10))
done

docker run --rm -v "$pkgdir:/src:ro" "$image" bash -euc '
  pacman -Syu --noconfirm
  useradd -m builder
  echo "builder ALL=(ALL) NOPASSWD: ALL" > /etc/sudoers.d/builder
  cp -r /src /tmp/build
  chown -R builder: /tmp/build
  cd /tmp/build
  runuser -u builder -- makepkg --syncdeps --noconfirm
'
