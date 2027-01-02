#!/usr/bin/env bash
# Publish the Paper web code in dist-native/ as a live update (see src/lib/paperLiveUpdate.ts).
# Usage: scripts/paper-live-publish.sh <channel> <build> <minNativeVersion>
# Needs GH_TOKEN with contents:write (GitHub Actions) and GITHUB_REPOSITORY / GITHUB_SHA.
# Uploads paper-web-<build>.zip, then paper-update.json pointing to it, to the <channel> pre-release.
# Never replaces a newer build, and keeps the five newest zips.
set -euo pipefail
CHANNEL="$1"; BUILD="$2"; MIN="$3"
echo "$CHANNEL" | grep -Eq '^paper-live(-[a-z0-9]{1,20})?$' || { echo "Channel must be paper-live or paper-live-<name>"; exit 1; }
echo "$BUILD" | grep -Eq '^[0-9]{9,12}$' || { echo "Build must be a number of seconds"; exit 1; }
test -f dist-native/index.html || { echo "dist-native/index.html missing: build first"; exit 1; }

ZIP="paper-web-${BUILD}.zip"
rm -f "$ZIP" paper-update.json
(cd dist-native && zip -qr -X "../$ZIP" .)
SUM="$(sha256sum "$ZIP" | cut -d' ' -f1)"
URL="https://github.com/${GITHUB_REPOSITORY}/releases/download/${CHANNEL}/${ZIP}"
node -e 'const [b,u,c,m,s]=process.argv.slice(1); require("fs").writeFileSync("paper-update.json", JSON.stringify({build:Number(b),url:u,checksum:c,minNativeVersion:m,commit:s,publishedAt:new Date().toISOString()},null,2)+"\n")' "$BUILD" "$URL" "$SUM" "$MIN" "${GITHUB_SHA:-}"
cat paper-update.json
ls -lh "$ZIP"

if ! gh release view "$CHANNEL" >/dev/null 2>&1; then
  gh release create "$CHANNEL" --prerelease --title "Paper app live updates ($CHANNEL)" \
    --notes "Web code for the Brains Heist Paper Android app. The app reads paper-update.json. Made by scripts/paper-live-publish.sh." --target "${GITHUB_SHA:-main}"
fi
CURRENT="$( (gh release download "$CHANNEL" -p paper-update.json -O - 2>/dev/null || true) | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(Number(JSON.parse(s).build)||0)}catch{console.log(0)}})')"
if [ "${CURRENT:-0}" -ge "$BUILD" ]; then echo "The release already has build $CURRENT (this is $BUILD): nothing to do."; exit 0; fi
gh release upload "$CHANNEL" "$ZIP" --clobber
gh release upload "$CHANNEL" paper-update.json --clobber
gh release view "$CHANNEL" --json assets -q '.assets[].name' | grep -E '^paper-web-[0-9]+\.zip$' | sort -t- -k3 -n | head -n -5 | while read -r old; do
  gh release delete-asset "$CHANNEL" "$old" -y
done
echo "Published build $BUILD to $CHANNEL."
