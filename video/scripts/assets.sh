#!/usr/bin/env bash
# Copies the film's fonts, logo, Pip and map data into public/ and src/data from the rest of the repo,
# and makes the grain. Nothing here is new material: the fonts are brand/fonts, the logo is brand/logo,
# the map is the site's own (apps/web/public/graph). The footage of the site is made by scripts/footage.mjs.
set -euo pipefail
cd "$(dirname "$0")/.."
R=..
mkdir -p public/fonts public/img public/grain src/data
cp $R/brand/fonts/Inter-Latin-Variable.woff2 public/fonts/inter.woff2
cp $R/brand/fonts/GeistMono-Latin-Variable.woff2 public/fonts/geist-mono.woff2
cp $R/brand/logo/lockup-dark.svg $R/brand/logo/mark-dark.svg public/img/
cp $R/apps/web/public/graph/places.json $R/apps/web/public/graph/land.json src/data/
# Film grain: six frames of soft noise around mid-grey, laid over every frame of the film.
ffmpeg -v error -y -f lavfi -i "color=c=gray:s=960x540:r=6,noise=alls=34:allf=t+u,gblur=sigma=0.7,format=gray" -frames:v 6 public/grain/g%d.png
for i in 1 2 3 4 5 6; do mv public/grain/g$i.png public/grain/g$((i-1)).png; done
echo "assets ready"
