#!/usr/bin/env bash
# يقص أصوات الحيوانات من تسجيلات freesound.org (كلها CC0). المصادر في CREDITS.md
# الاستعمال: tools/build_animal_sounds.sh <مجلد فيه ملفات mp3 باسم رقم التسجيل، مثل 437980.mp3>
set -euo pipefail
src=$1; out=$(cd "$(dirname "$0")/../animals" && pwd)
# cut رقم البداية المدة الهدف زمن_التلاشي حد_الجهير [تنقية]
cut() {
  local st; st=$(python3 -c "print($3-$5)")
  ffmpeg -v error -y -ss "$2" -t "$3" -i "$src/$1.mp3" -ac 1 -ar 44100 -b:a 96k \
    -af "highpass=f=$6,${7:-}afade=t=in:d=0.03,afade=t=out:st=$st:d=$5,loudnorm=I=-16:TP=-1.5:LRA=11" "$out/$4.mp3" </dev/null
}
hiss="afftdn=nr=8:nf=-45,"
cut 437980 90.38 1.10 lion/audio/call_1 0.25 35 "$hiss"
cut 437980 91.62 1.45 lion/audio/call_2 0.35 35 "$hiss"
cut 500646 40.30 10.2 wolf/audio/call_1 1.80 120
cut 437949 3.55 2.75 elephant/audio/call_1 0.40 60 "$hiss"
cut 437110 10.7 1.80 horse/audio/call_1 0.12 90 "$hiss"
cut 538697 7.65 0.90 horse/audio/call_2 0.30 60
