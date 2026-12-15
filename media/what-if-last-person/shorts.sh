#!/usr/bin/env bash
# Render + encode the 8 vertical shorts listed in work/shorts.json.
set -e
mkdir -p video/shorts
for row in $(node -e "for(const o of require('./work/shorts.json'))console.log([o.n,o.a,o.b,encodeURIComponent(o.hook)].join('|'))"); do
  IFS='|' read n a b hook <<< "$row"
  d=$(node -e "console.log(($b-$a+1.8).toFixed(2))")
  SCENE="page.html?vert=1&a=$a&b=$b&part=$n&hook=$hook" FRAMES=sframes node render.mjs frames 4 > /dev/null
  ffmpeg -y -v error -ss $a -t $(node -e "console.log(($b-$a).toFixed(3))") -i work/mix.wav -af "afade=t=in:d=0.12,afade=t=out:st=$(node -e "console.log(($b-$a-0.7).toFixed(3))"):d=0.7,apad=whole_dur=$d,loudnorm=I=-14:TP=-1.5:LRA=11" -ar 44100 work/short_$n.wav
  ffmpeg -y -v error -framerate 30 -i sframes/%05d.jpg -i work/short_$n.wav -c:v libx264 -crf 21 -preset medium -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart video/shorts/last-person-short-$n.mp4
  echo "short $n done $(du -h video/shorts/last-person-short-$n.mp4 | cut -f1)"
done
echo SHORTSDONE
