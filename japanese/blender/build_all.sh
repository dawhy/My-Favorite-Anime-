#!/bin/bash
# Run inside the work folder. Rebuilds every character, 4 at a time, then packs them for the game.
export OMP_NUM_THREADS=1; : ${KOTOBA_WORLD:?set to .../japanese/world}
printf '%s\n' "cast samurai" "cast master" "cast lady" "cast man" "cast manb" "cast mali" "cast neon" "cast citym" "cast cityj" "cast cityf" "war ninja" "war musket" "war viking" "war spain" "war knight" "war zulu" "war oni" "war pink" "war wine" | xargs -P 4 -L 1 sh -c 'timeout 400 bv/bin/python $0.py $1 > l_$1.log 2>&1; echo "$1 exit $? $(tail -n1 l_$1.log | cut -c1-120)"'
bv/bin/python castpack.py | tail -2
