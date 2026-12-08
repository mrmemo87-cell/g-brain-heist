#!/usr/bin/env bash
# usage: ./sb.sh t1,t2,... out.jpg   -> stills + labelled contact sheet (6 per row)
T=$1; OUT=$2; rm -rf stills; node render.mjs stills $T 2>&1 | grep -iE "PAGEERR|Error" | head -5
N=$(echo $T | tr ',' '\n' | wc -l); args=""; for t in ${T//,/ }; do args="$args -i stills/t$t.jpg"; done
ROWS=$(( (N+5)/6 )); for i in $(seq $N $((ROWS*6-1))); do args="$args -f lavfi -i color=black:s=270x480"; done
F=""; for i in $(seq 0 $((ROWS*6-1))); do lab=$(echo $T | cut -d, -f$((i+1))); F="$F[$i:v]scale=270:480,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:text='$lab':x=6:y=6:fontsize=18:fontcolor=red[v$i];"; done
L=""; for i in $(seq 0 $((ROWS*6-1))); do L="$L$((i%6*270))_$((i/6*480))|"; done
ffmpeg -v error -y $args -filter_complex "$F$(for i in $(seq 0 $((ROWS*6-1))); do echo -n "[v$i]"; done)xstack=inputs=$((ROWS*6)):layout=${L%|}" -q:v 3 $OUT
