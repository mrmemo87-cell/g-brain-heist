#!/usr/bin/env bash
# assemble tail.js from the shared library + this video's scenes and shots
cd "$(dirname "$0")"
cat lib_main.js cat.js thought.js lib_text.js tail_use.js tail_ctl.js subs.js blocky_ce.js tail_shots.js > tail.js
# blocky palette for the living room set
perl -pi -e 'if(/^function SOFAU/){s/#1b1636/#2a3566/;s/#4a3a5a/#ffe1d1/;s/#2f2440/#c7a07a/} s/fill="#6a5a8a"/fill="#e94b5f"/; s/fill="#7a6a9a"/fill="#ff6f7f"/' tail.js
