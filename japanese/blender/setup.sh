#!/bin/bash
# Fresh machine -> ready to build. Usage: bash setup.sh /path/to/empty/workdir
# Needs: python3.13, uv (or pip), git, about 2.5 GB of disk. No GPU.
set -e
HERE=$(cd "$(dirname "$0")" && pwd); W=$1; [ -n "$W" ] || { echo "give an empty work folder"; exit 1; }
mkdir -p "$W/cast"; cd "$W"
get(){ # folder url commit paths...
  local d=$1 u=$2 c=$3; shift 3
  [ -d $d/.git ] || git init -q $d
  git -C $d remote add origin $u 2>/dev/null || true
  git -C $d sparse-checkout set --no-cone "$@"
  GIT_LFS_SKIP_SMUDGE=1 git -C $d fetch -q --depth 1 --filter=blob:none origin $c
  GIT_LFS_SKIP_SMUDGE=1 git -C $d checkout -q FETCH_HEAD
}
get mh https://github.com/makehumancommunity/makehuman a8bc2d54ff0ac92e78ff71431b1023eda42bf482 /makehuman/data/3dobjs/base.obj /makehuman/data/rigs/ /makehuman/data/targets/ &
get x_HumanGenWeb https://github.com/NastyFFM/HumanGenWeb a8ee33f96791ed15534246ac88cc8b20f9da8f6a /data/proxies/ /data/skins/ &
( [ -x bv/bin/python ] || { uv venv -q -p 3.13 bv; uv pip install -q -p bv/bin/python bpy==5.3.1 numpy==2.5.5 scipy==1.18.1 pillow==13.0.0; } ) &
wait
cp "$HERE"/*.py "$HERE"/build_all.sh .
echo "ready: cd $W"
