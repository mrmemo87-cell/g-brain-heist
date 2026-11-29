#!/usr/bin/env bash
# usage: ./sbx.sh t1,t2,... out.jpg  -> stills + contact sheet (6 per row, 270x480)
T=$1; OUT=$2; rm -rf stills; node render.mjs stills $T 2>&1 | grep -iE "PAGEERR|Error" | head -5
N=$(echo $T | tr ',' '\n' | wc -l); ROWS=$(( (N+5)/6 )); args=""; i=0
for t in ${T//,/ }; do args="$args -i stills/t$t.jpg"; done
for j in $(seq $N $((ROWS*6-1))); do args="$args -f lavfi -i color=black:s=270x480"; done
F=""; for j in $(seq 0 $((ROWS*6-1))); do lab=$(echo $T | cut -d, -f$((j+1))); F="$F[$j:v]scale=270:480,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:text='$lab':x=6:y=6:fontsize=18:fontcolor=red[v$j];"; done
L=""; for j in $(seq 0 $((ROWS*6-1))); do L="$L$((j%6*270))_$((j/6*480))|"; done
ffmpeg -v error -y $args -filter_complex "$F$(for j in $(seq 0 $((ROWS*6-1))); do echo -n "[v$j]"; done)xstack=inputs=$((ROWS*6)):layout=${L%|}" -frames:v 1 -update 1 -q:v 3 $OUT
