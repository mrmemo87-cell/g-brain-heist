#!/usr/bin/env bash
# Publish the web code in dist-native/ as a live update for the Paper app (see src/lib/paperLiveUpdate.ts) or,
# with LIVE_APP=ielts, for the IELTS app (src/lib/ieltsLiveUpdate.ts).
# Usage: [LIVE_APP=paper|ielts] scripts/paper-live-publish.sh <channel> <build> <minNativeVersion>
# Needs GH_TOKEN with contents:write (GitHub Actions) and GITHUB_REPOSITORY / GITHUB_SHA.
# Uploads <app>-web-<build>.zip, then <app>-update.json pointing to it, to the <channel> pre-release.
# Never replaces a newer build, and keeps the five newest zips.
set -euo pipefail
CHANNEL="$1"; BUILD="$2"; MIN="$3"
APP="${LIVE_APP:-paper}"
case "$APP" in paper) NAME="Paper";; ielts) NAME="IELTS";; *) echo "LIVE_APP must be paper or ielts"; exit 1;; esac
echo "$CHANNEL" | grep -Eq "^${APP}-live(-[a-z0-9]{1,20})?\$" || { echo "Channel must be ${APP}-live or ${APP}-live-<name>"; exit 1; }
echo "$BUILD" | grep -Eq '^[0-9]{9,12}$' || { echo "Build must be a number of seconds"; exit 1; }
test -f dist-native/index.html || { echo "dist-native/index.html missing: build first"; exit 1; }

ZIP="${APP}-web-${BUILD}.zip"
MANIFEST="${APP}-update.json"
rm -f "$ZIP" "$MANIFEST"
(cd dist-native && zip -qr -X "../$ZIP" .)
SUM="$(sha256sum "$ZIP" | cut -d' ' -f1)"
URL="https://github.com/${GITHUB_REPOSITORY}/releases/download/${CHANNEL}/${ZIP}"
MANIFEST="$MANIFEST" node -e 'const [b,u,c,m,s]=process.argv.slice(1); require("fs").writeFileSync(process.env.MANIFEST, JSON.stringify({build:Number(b),url:u,checksum:c,minNativeVersion:m,commit:s,publishedAt:new Date().toISOString()},null,2)+"\n")' "$BUILD" "$URL" "$SUM" "$MIN" "${GITHUB_SHA:-}"
cat "$MANIFEST"
ls -lh "$ZIP"

if ! gh release view "$CHANNEL" >/dev/null 2>&1; then
  gh release create "$CHANNEL" --prerelease --title "$NAME app live updates ($CHANNEL)" \
    --notes "Web code for the Brains Heist $NAME Android app. The app reads $MANIFEST. Made by scripts/paper-live-publish.sh." --target "${GITHUB_SHA:-main}"
fi
CURRENT="$( (gh release download "$CHANNEL" -p "$MANIFEST" -O - 2>/dev/null || true) | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(Number(JSON.parse(s).build)||0)}catch{console.log(0)}})')"
if [ "${CURRENT:-0}" -ge "$BUILD" ]; then echo "The release already has build $CURRENT (this is $BUILD): nothing to do."; exit 0; fi
gh release upload "$CHANNEL" "$ZIP" --clobber
gh release upload "$CHANNEL" "$MANIFEST" --clobber
gh release view "$CHANNEL" --json assets -q '.assets[].name' | grep -E "^${APP}-web-[0-9]+\\.zip\$" | sort -t- -k3 -n | head -n -5 | while read -r old; do
  gh release delete-asset "$CHANNEL" "$old" -y
done
echo "Published build $BUILD to $CHANNEL."
