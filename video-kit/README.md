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

Only download videos you own or have permission to use.
