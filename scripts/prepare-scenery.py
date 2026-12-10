"""Optional offline fixture authoring tool. See docs/CAMERA-SOURCES.md."""
import hashlib
import json
import math
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "browser/public/scenery"
WIDTH, HEIGHT = 640, 400
FPS, FRAMES = 20, 160


def download_source(cache, key, info):
    path = cache / (key + ".hdr")
    if not path.exists():
        request = urllib.request.Request(info["url"], headers={"User-Agent": "FRAME fixture authoring"})
        with urllib.request.urlopen(request, timeout=60) as response:
            path.write_bytes(response.read())
    if hashlib.sha256(path.read_bytes()).hexdigest() != info["sha256"]:
        raise ValueError("Unexpected source digest: " + key)
    return path


def tone_map(ffmpeg, source):
    raw = subprocess.check_output([ffmpeg, "-loglevel", "error", "-i", str(source),
                                   "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "gbrpf32le", "-"])
    # The asset manifest pins 2048 x 1024 linear RGBE panoramas.
    hdr = np.frombuffer(raw, "<f4").reshape(3, 1024, 2048).transpose(1, 2, 0)[:, :, [2, 0, 1]]
    exposure = .21 / np.median(hdr[450:640].mean(axis=2))
    x = hdr * exposure
    film = x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14)
    srgb = np.where(film < .0031308, 12.92 * film, 1.055 * film ** (1 / 2.4) - .055)
    return (np.clip(srgb, 0, 1) * 255).astype("uint8")


def render(ffmpeg, panorama, key, heading):
    y, x = np.mgrid[0:HEIGHT, 0:WIDTH]
    focal = WIDTH / (2 * math.tan(math.radians(38)))
    longitude = np.arctan((x - WIDTH / 2) / focal) * 2048 / (2 * math.pi)
    latitude = np.arctan((y - HEIGHT / 2) / np.hypot(focal, x - WIDTH / 2))
    v = np.clip(512 + latitude * 1024 / math.pi, 0, 1022)
    y0 = np.floor(v).astype(int)
    dy = (v - y0)[:, :, None]
    with subprocess.Popen([ffmpeg, "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
                           "-s", f"{WIDTH}x{HEIGHT}", "-framerate", str(FPS), "-i", "-", "-an",
                           "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-pix_fmt", "yuv420p",
                           "-movflags", "+faststart", str(OUT / (key + ".mp4"))], stdin=subprocess.PIPE) as encoder:
        for index in range(FRAMES):
            pan = math.sin(2 * math.pi * index / FRAMES) * 78
            u = (heading * 2048 + longitude + pan) % 2048
            x0 = u.astype(int)
            x1 = (x0 + 1) % 2048
            dx = (u - x0)[:, :, None]
            top = panorama[y0, x0] * (1 - dx) + panorama[y0, x1] * dx
            bottom = panorama[y0 + 1, x0] * (1 - dx) + panorama[y0 + 1, x1] * dx
            frame = (top * (1 - dy) + bottom * dy).astype("uint8")
            if index == 0:
                Image.fromarray(frame).save(OUT / (key + ".jpg"), quality=85)
            encoder.stdin.write(frame.tobytes())
        encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError("Video encoding failed: " + key)


def prepare(cache):
    cache.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    for key, info in json.loads((ROOT / "provenance/scenic-sources.json").read_text()).items():
        panorama = tone_map(ffmpeg, download_source(cache, key, info))
        render(ffmpeg, panorama, key, info["longitudeFraction"])


if __name__ == "__main__":
    if len(sys.argv) == 2:
        prepare(Path(sys.argv[1]))
    else:
        with tempfile.TemporaryDirectory() as cache_dir:
            prepare(Path(cache_dir))
