#!/bin/bash
# Створює зображення схем. Потрібні: Linux, git, uv, Python 3.13, ~3 ГБ на диску.
# Запуск: bash tools/build.sh <робоча папка> <вправа> [вправа...]
# Модель тіла готується один раз; далі змінюються лише пози (tools/pose.py).
set -e
T=$(cd "$(dirname "$0")" && pwd); mkdir -p "$1/w"; cd "$1"; shift
PY="env/v/bin/python"
[ -x $PY ] || { uv venv -q --python 3.13 env/v; uv pip install -q --python $PY bpy==5.2.6 numpy scipy pillow; }
[ -d dl ] || git clone -q --depth 1 https://github.com/Z-Anatomy/Models-of-human-anatomy dl
[ -f x/z/Z-Anatomy/Startup.blend ] || { mkdir -p x/z; $PY -I -m zipfile -e dl/Z-Anatomy.zip x/z; }
[ -f w/prep.npz ] || for s in 1_extract 2_skin 3_fuse 4_rig 5_prepare; do $PY -I "$T/$s.py"; done
for id in "$@"; do
  $PY "$T/pose.py" "$id"
  $PY -I "$T/render.py" "$PWD/w/a" 640 32 side,angle,front 0 & $PY -I "$T/render.py" "$PWD/w/b" 640 32 side,angle,front 1; wait
  $PY - "$id" "$T/../schemes" <<'P'
import sys
from PIL import Image
for v in ('side','angle','front'):
    a,b=(Image.open(f'w/{q}-{v}.png') for q in 'ab');o=Image.new('RGB',(a.width*2,a.height));o.paste(a,(0,0));o.paste(b,(a.width,0))
    o.save(f'{sys.argv[2]}/{sys.argv[1]}-{v}.webp',quality=86,method=6)
P
done
