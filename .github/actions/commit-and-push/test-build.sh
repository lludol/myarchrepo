#!/bin/bash
# Build a package in a throwaway Arch base-devel container: test-build.sh <pkgdir>
set -euo pipefail

pkgdir=$(cd -- "$1" && pwd)

docker run --rm -v "$pkgdir:/src:ro" archlinux:base-devel bash -euc '
  pacman -Syu --noconfirm
  useradd -m builder
  echo "builder ALL=(ALL) NOPASSWD: ALL" > /etc/sudoers.d/builder
  cp -r /src /tmp/build
  chown -R builder: /tmp/build
  cd /tmp/build
  runuser -u builder -- makepkg --syncdeps --noconfirm
'
