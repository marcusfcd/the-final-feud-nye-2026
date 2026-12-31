cd /home/claude/art; O=/home/claude/feud/client/public/img
[ -f studio.png ] && convert studio.png -quality 86 $O/studio.webp; [ -f finale.png ] && convert finale.png -quality 86 $O/finale.webp || cp $O/studio.webp $O/finale.webp
for f in prop/*.png; do [ -f $f ] || continue; n=$(basename $f .png); case $n in curtain|cabin|bed_front) convert $f -channel RGB -level 0%,86%,1.08 +channel -quality 88 $O/$n.webp;; *) convert $f -trim +repage -channel RGB -level 0%,78%,1.12 +channel -modulate 100,125 -quality 90 $O/$n.webp;; esac; done
for f in set/*.png; do [ -f $f ] || continue; n=$(basename $f .png); convert $f -quality 86 $O/set-$n.webp; done
[ -f fly/f053.png ] && ffmpeg -y -loglevel error -framerate 10.8 -i fly/f%03d.png -vf "minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc,scale=1280:720" -c:v libx264 -crf 23 -preset slow -pix_fmt yuv420p -movflags +faststart -an $O/fly.mp4
ls -la $O | awk '{print $5,$9}'
