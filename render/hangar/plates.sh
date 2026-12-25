# 渲染机库问诊用的 22 张近景。用法：PY=装了 bpy 的 python OUT=输出文件夹 bash plates.sh
# 需要先有一张整幅的 wide.exr：$PY close.py 1920 24 wide.exr wide torch torn_front
cd "$(dirname "$0")"; PY=${PY:-python3}; OUT=${OUT:-../../hangar}; T=${T:-$(mktemp -d)}; mkdir -p "$OUT"
jpg(){ $PY -c "from PIL import Image;Image.open('$T/$1.png').convert('RGB').save('$OUT/$1.jpg',quality=88)"; }
shot(){ n=$1; [ -f "$OUT/$n.jpg" ] && return; sp=12; ex=.5; [ $3 = uv ] && sp=4; [ $3 = dim ] && { sp=9; ex=-.75; }
 $PY close.py 1440 $sp "$T/$n.exr" $2 $3 $4; $PY grade2.py "$T/$n.exr" "$T/$n.png" 1440 810 .0015 $ex; jpg $n; }
for v in torn melt; do for l in torch dim uv; do shot wing-$v-$l wing $l $v; done; done
for v in front rear; do for l in torch dim uv; do shot side-$v-$l side $l $v; done; done
for h in 0 1 2; do for l in torch dim; do shot hatch-$h-$l hatch $l $h; done; done
for v in torn_front torn_rear melt_front melt_rear; do n=wide-$v; [ -f "$OUT/$n.jpg" ] && continue
 $PY close.py 1920 16 "$T/$n.exr" wide torch $v .32,.86,.34,.72; $PY patch.py wide.exr "$T/$n.exr" .32 .72 "$T/$n-f.exr"; $PY grade2.py "$T/$n-f.exr" "$T/$n.png" 1920 1080 .0015 .5; jpg $n; done
