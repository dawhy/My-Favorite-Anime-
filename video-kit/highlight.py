#!/usr/bin/env python3
"""Enemy highlight: turn a target into a glowing neon-violet silhouette for short bursts.

    python3 video-kit/highlight.py in.mp4 out.mp4 spec.json

spec.json lists bursts. Each burst has a start and end in seconds and boxes
around the target, as [x1, y1, x2, y2] in video pixels, keyed by time. Boxes
between keys are interpolated, so a target that moves needs a key every
few tenths of a second:

    {"bursts": [
      {"start": 12.0, "end": 12.8, "boxes": {"12.0": [300, 700, 520, 1100],
                                              "12.8": [340, 690, 560, 1090]}}
    ],
     "color": "#B04CFF"}

The target in each frame is cut out with rembg's SAM model, prompted by the box.
With "track": true a burst needs only its first box: after that the box follows
the target, taken from where it was cut out on the previous frame. If the cutout
suddenly grows past "guard" times its first size (default 1.6; null turns it off),
it has slipped off the target and the burst ends there.
With "freeze": true the picture holds on the burst's first frame, with the target
glowing, until the burst ends; audio keeps running, so timing does not shift. Use it
when the target is too tangled up with the scene to follow in motion. "points"
([[x, y], ...] on the target) helps the cutout pick the right thing.
Frames outside every burst are copied untouched; audio is copied.
"""
import json, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter
from rembg import new_session, remove

FADE = 0.08  # seconds to fade a burst in and out


def hex_rgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i+2], 16) for i in (0, 2, 4)], np.float32) / 255


def probe(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                          "stream=width,height,r_frame_rate", "-of", "csv=p=0", path],
                         capture_output=True, text=True, check=True).stdout.strip().split(",")
    n, d = out[2].split("/")
    return int(out[0]), int(out[1]), float(n) / float(d)


def box_at(boxes, t):
    keys = sorted((float(k), v) for k, v in boxes.items())
    if t <= keys[0][0]:
        return keys[0][1]
    for (t0, b0), (t1, b1) in zip(keys, keys[1:]):
        if t <= t1:
            a = (t - t0) / (t1 - t0)
            return [b0[i] + (b1[i] - b0[i]) * a for i in range(4)]
    return keys[-1][1]


def blur(a, r):
    return np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)),
                      np.float32) / 255


def neon(frame, mask, color, amount):
    """frame: HxWx3 uint8, mask: HxW 0..1. Returns the frame with the target turned neon."""
    f = frame.astype(np.float32) / 255
    m = blur(mask, 1.2)
    luma = f @ np.array([0.299, 0.587, 0.114], np.float32)
    lum_img = Image.fromarray((luma * 255).astype(np.uint8))
    edges = np.asarray(lum_img.filter(ImageFilter.FIND_EDGES), np.float32) / 255
    edges = np.clip(blur(np.clip(edges * 3.5, 0, 1), 0.8) * 1.6, 0, 1)
    fill = color[None, None] * (0.32 + 0.85 * luma[..., None]) + (color[None, None] * 0.6 + 0.4) * edges[..., None] * 1.2
    fill += np.clip(edges[..., None] - 0.65, 0, 1) * 1.2           # white-hot core on strong edges
    rim = np.clip(blur(mask, 2.0) - blur(mask, 2.0) ** 4, 0, 1) * 1.6  # bright outline at the mask edge
    fill += color[None, None] * rim[..., None]
    glow = blur(mask, 8) * (1 - m) * 1.3 + blur(mask, 20) * (1 - m) * 0.7
    out = f * (1 - m[..., None]) + np.clip(fill, 0, 1) * m[..., None]
    out = 1 - (1 - out) * (1 - color[None, None] * glow[..., None])  # screen the outer glow
    out = f + (out - f) * amount
    return (np.clip(out, 0, 1) * 255).astype(np.uint8)


def main(src, dst, spec_path):
    spec = json.load(open(spec_path))
    color = hex_rgb(spec.get("color", "#B04CFF"))
    bursts = spec["bursts"]
    w, h, fps = probe(src)
    session = new_session("sam")
    dec = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-i", src, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                           stdout=subprocess.PIPE)
    enc = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
                            "-s", f"{w}x{h}", "-r", str(fps), "-i", "-", "-i", src, "-map", "0:v", "-map", "1:a?",
                            "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-pix_fmt", "yuv420p",
                            "-c:a", "copy", "-movflags", "+faststart", dst], stdin=subprocess.PIPE)
    i, size = 0, w * h * 3
    state = {}
    while True:
        buf = dec.stdout.read(size)
        if len(buf) < size:
            break
        t = i / fps
        frame = np.frombuffer(buf, np.uint8).reshape(h, w, 3)
        for bi, b in enumerate(bursts):
            if b["start"] <= t <= b["end"]:
                amount = min(1, (t - b["start"]) / FADE, (b["end"] - t) / FADE)
                st = state.setdefault(bi, {})
                if st.get("lost"):
                    break
                if b.get("freeze"):
                    # hold the first frame of the burst, glowing; audio keeps running underneath
                    if "frame" not in st:
                        x1, y1, x2, y2 = [int(round(v)) for v in box_at(b["boxes"], t)]
                        prompt = [{"type": "rectangle", "data": [x1, y1, x2, y2], "label": 1}] + \
                                 [{"type": "point", "data": q, "label": 1} for q in b.get("points", [])]
                        m = remove(Image.fromarray(frame), session=session, only_mask=True, sam_prompt=prompt)
                        st["frame"], st["mask"] = frame.copy(), np.asarray(m.convert("L"), np.float32) / 255
                    frame = neon(st["frame"], st["mask"], color, max(0, amount))
                    break
                if b.get("track") and "box" in st:
                    x1, y1, x2, y2 = st["box"]       # follow the target from the previous frame
                else:
                    x1, y1, x2, y2 = [int(round(v)) for v in box_at(b["boxes"], t)]
                m = remove(Image.fromarray(frame), session=session, only_mask=True,
                           sam_prompt=[{"type": "rectangle", "data": [x1, y1, x2, y2], "label": 1}])
                mask = np.asarray(m.convert("L"), np.float32) / 255
                pad = 30  # keep the cutout near its box so a stray mask can't light up the scene
                keep = np.zeros_like(mask)
                keep[max(0, y1-pad):y2+pad, max(0, x1-pad):x2+pad] = 1
                mask *= keep
                ys, xs = np.nonzero(mask > 0.5)
                # safety stop: if the cutout suddenly balloons it has slipped off the target,
                # so end this burst rather than light up the scene
                area = len(xs)
                if "area0" not in st:
                    st["area0"] = max(area, 1)
                elif b.get("guard", 1.6) and (area > b.get("guard", 1.6) * st["area0"] or area < 0.3 * st["area0"]):
                    st["lost"] = True
                    print(f"burst {bi}: target lost at {t:.2f}s, ending it there", file=sys.stderr)
                    break
                if b.get("track") and len(xs) > 50:
                    gx, gy = (xs.max() - xs.min()) * 0.12, (ys.max() - ys.min()) * 0.12
                    st["box"] = [int(max(0, xs.min() - gx)), int(max(0, ys.min() - gy)),
                                 int(min(w - 1, xs.max() + gx)), int(min(h - 1, ys.max() + gy))]
                frame = neon(frame, mask, color, max(0, amount))
                break
        enc.stdin.write(frame.tobytes())
        i += 1
    enc.stdin.close(); enc.wait(); dec.wait()
    print(f"wrote {dst} ({i} frames)")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
