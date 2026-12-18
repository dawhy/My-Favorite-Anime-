# Video kit

The toolkit from @vic.aigrowth's "edit videos with Claude" reel, set up for this repo.

| Tool | What it does here | Repo |
|---|---|---|
| HyperFrames | Motion graphics in code: text behind your head, timed captions, before/after slider. Its skills are in `.claude/skills/`, so Claude picks them up in this repo. | github.com/heygen-com/hyperframes |
| Whisper | Speech to text with a time for every word, so captions land on cue. | github.com/openai/whisper |
| FFmpeg | Cutting, encoding, and the warm and moody color grades (`grade.sh`). | github.com/FFmpeg/FFmpeg |
| yt-dlp | Downloads your own videos from Instagram, TikTok, YouTube and more. | github.com/yt-dlp/yt-dlp |
| rembg | Cuts you out of the background so text can sit behind you. The reel doesn't name its tool; this is a free stand-in. | github.com/danielgatis/rembg |

## Install

```bash
bash video-kit/setup.sh
```

## Use

Start every edit the way the reel says: **ask Claude for a storyboard first** and agree on it before anything is rendered.

```bash
yt-dlp -o "clips/%(title)s.%(ext)s" "<link to your own video>"
whisper clip.mp4 --model small --word_timestamps True --output_format json
bash video-kit/grade.sh moody clip.mp4 clip-moody.mp4
rembg i -m u2net frame.png frame-cutout.png
npx hyperframes --help
```

## Enemy highlight

House style for every edit: on the key beats (an enemy appears, attacks, or gets hit), the enemy turns into a glowing neon-violet silhouette for a short burst (about 0.5 to 1.5 seconds), then back to normal. The game stays untouched around it.

```bash
python3 video-kit/highlight.py edit.mp4 edit-highlighted.mp4 spec.json
```

`spec.json` lists the bursts, each with a start, an end, and boxes around the enemy keyed by time (in pixels of the finished edit). Boxes in between are interpolated. Inside each box, rembg's SAM model cuts out the enemy. See `examples-world-serpent-highlight.json`. The default color is `#B04CFF`; set `"color"` to change it.

It runs last, on the finished edit, so the boxes match what is on screen. It takes about 2 seconds a frame on a CPU, and uses a lot of memory: run one at a time.

Fast, crowded fights: add `"track": true` so the box follows the enemy from frame to frame (only the first box is needed). If the enemy is too tangled up with the scene to follow, use `"freeze": true`: the picture holds on one frame with the enemy glowing while the audio keeps running. Add `"points"` on the enemy's body when the cutout picks the wrong thing. Always check every highlighted frame before delivering.

Only download videos you own or have permission to use.
