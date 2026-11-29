#!/usr/bin/env sh
# Makes display copies of ForgeFit-Maskot.png without changing how it looks:
# Lanczos downscaling by whole factors (512 -> 256 -> 128), which keeps the look; lossless WebP plus a PNG fallback.
# The original file is never modified; its checksum is verified first.
set -eu
cd "$(dirname "$0")/.."
expected=3bb315151f0d5b2ebf92cd440f1c122def11cb62f4703513e61558b470a72829
actual=$(sha256sum ForgeFit-Maskot.png | cut -d' ' -f1)
[ "$actual" = "$expected" ] || { echo "ForgeFit-Maskot.png changed (sha256 $actual)"; exit 1; }
out=src/assets/mascot
mkdir -p "$out"
for size in 128 256 512; do
  magick ForgeFit-Maskot.png -filter Lanczos -resize "${size}x${size}" -define webp:lossless=true "$out/forgefit-mascot-$size.webp"
done
magick ForgeFit-Maskot.png -filter Lanczos -resize 256x256 -strip "$out/forgefit-mascot-256.png"
cp "$out/forgefit-mascot-256.png" public/mascot/forgefit-mascot-256.png
ls -l "$out"
