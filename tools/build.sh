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
n=25   # кадрів від початку до кінця руху
even=$(seq -s, 0 2 $((n-1))); odd=$(seq -s, 1 2 $((n-1)))
for id in "$@"; do
  rm -f w/posed?.npz
  for k in 0 1 2 3; do OMP_NUM_THREADS=1 $PY "$T/pose.py" "$id" $n $k/4 & done; wait
  $PY -I "$T/render.py" "$PWD/w/a" 640 24 side,angle,front $even & $PY -I "$T/render.py" "$PWD/w/b" 640 24 side,angle,front $odd; wait
  for v in side angle front; do $PY "$T/animate.py" w/a-$v.png w/b-$v.png "w/$id-$v.webp"; done   # готові анімації лишаються в робочій папці
done
