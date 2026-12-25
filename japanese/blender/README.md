# Building the Kotoba Samurai characters

Tested from an empty folder on Linux, CPU only, 4 cores, with samurai, lady, viking and pink. The other characters, the portraits, the places and the NeDO scripts were not re-tested from a fresh folder.

## Set up
Needs Python 3.13, `uv`, git, Node with Playwright, and about 1.5 GB of disk.

    bash japanese/blender/setup.sh /path/to/empty/work
    cd /path/to/empty/work
    export KOTOBA_WORLD=/path/to/repo/japanese/world OMP_NUM_THREADS=1

`setup.sh` installs bpy 5.3.1, numpy 2.5.5, scipy 1.18.1 and pillow 13.0.0 in `bv/`, and fetches fixed commits of:
- `makehumancommunity/makehuman`: base body, rig and shape targets
- `NastyFFM/HumanGenWeb`: MakeHuman skins, hair, brows and clothes as json/webp

It copies the scripts into the work folder. After editing a script in the repo, copy it there again.

## Build, pack, photograph
    bv/bin/python cast.py samurai        # robes and city clothes
    bv/bin/python war.py viking          # armour, boots, bare skin, leather
    bv/bin/python castpack.py samurai viking   # writes world/c/*.bin and world/t/*.webp
    bash build_all.sh                    # everybody

- `cast.py`: samurai master lady man manb mali neon citym cityj cityf. The first run also simulates the cloth (about a minute) and keeps it in `cast/sim_NAME.pkl`; later runs reuse it. Add `-fresh` after changing `kimono.py`.
- `war.py`: ninja musket viking spain knight zulu oni pink wine.
- `faces.py` holds one face recipe per body. Hair, brows, beards, hats, weapons, skin shading and walks are not in Blender: they are in `../cast.js` (`WHO`, `HAIR`, `GAIT`, `step`).

Serve `japanese/` and take pictures (PORT defaults to 8132):

    python3 -m http.server 8132 --directory japanese &
    node japanese/blender/photo/sh.js out samurai:20:walk:1:3 lady1:200   # who:angle[:stand|walk|fight:height:distance]
    node japanese/blender/photo/walks.js out 60 samurai viking             # 6 moments of each walk, at most 3 people a run
    python3 japanese/blender/photo/strip.py out 12 6                       # joins out_0..11.png into out.png, 6 to a row
    node japanese/blender/photo/studio.js 400 860 page zulu fight          # the whole studio page

Studio names differ from body names: man = man1, smith, doctor, butcher; manb = armourer; lady = lady1; ninja = ninja, shadow; samurai = samurai, ronin; oni = oni, blueoni; musket = musketeer; spain = spaniard.

## Not in the repo
- `hq/*.pkl`: high detail versions for the still portraits (`who.py`, `women.py`). 4 to 6 MB each. Remake with `cast.py NAME -hq` (samurai master man_1 man_2 lady_1 lady_2 neon neon_pink neon_wine citym).
- `tx/*.jpg`: 1k Poly Haven textures (CC0) for the portraits. `old/fetch.py` with `old/ix.txt` shows the mirror each came from.
- `cast/statue.pkl`: from `old/statue.py`. The packed `world/c/statue.bin` is in the repo, so packing people does not need it.
- NeDO: `github.com/zhojyu/nedo` at `c9134bfb432291fb196ecbac6e19c8f402718c62`, Apache-2.0. Own environment: warp-lang 1.20.1, newton 1.9.0, torch 2.16.0, numpy 2.5.5, scipy 1.18.1, trimesh 5.2.6, PyYAML 6.0.5.

## NeDO walking cloth: unfinished
`nedo_walk.py BODY PART` makes a looping cloth table (`world/c/BODY.mov`); set `NEDO_DIR` and `KOTOBA_WORLD`, and have `walk.json` in the current folder. Nothing in the game uses it yet (`MOVES` in `cast.js` is empty). To finish:
1. Remake `walk.json` with `node photo/walkdump.js walk.json`. The old one had one shared walk.
2. Robes are now one part called `robe`, no longer `top`, `slv1`, `slv-1`.
3. One costume took about 10 minutes on one core.
The path changes made for this kit are untested in the NeDO scripts.
