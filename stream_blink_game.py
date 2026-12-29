#!/usr/bin/env python3
"""
Blink • Play • Relax — Automated 9:16 Vertical (1080x1920 @ 30fps) Streaming Runner

Supports:
  1. Local Offline Render Test (--test-output test_blink.mp4 --duration 30):
     Launches headless Chromium via Playwright, captures deterministic 1080x1920 frames
     via CDP and sample-accurate stereo piano audio from Chromium's OfflineAudioContext,
     and muxes cleanly into an H.264/AAC MP4 matching YouTube Live's encoding spec.

  2. Real-Time Live Stream to YouTube RTMP (--rtmp):
     Launches Chromium onto an Xvfb virtual display (1080x1920) routed into a PulseAudio
     virtual sink (`virtual_speaker.monitor`), then encodes and pushes live video+audio
     via FFmpeg (x11grab + pulse -> libx264 4500k + aac 128k 44.1kHz -> flv RTMP).
"""

import argparse
import base64
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import secrets
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
import time

from playwright.sync_api import sync_playwright

ROOT_DIR = Path(__file__).resolve().parent
GAME_DIR = ROOT_DIR / "blink-game"
WIDTH = 1080
HEIGHT = 1920


class GameHTTPHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".html": "text/html; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".svg": "image/svg+xml",
        ".png": "image/png",
    }

    def log_message(self, format, *args):
        return  # Keep stdout clean


def start_local_server() -> tuple[ThreadingHTTPServer, int]:
    handler = partial(GameHTTPHandler, directory=str(GAME_DIR))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, port


def find_browser_executable() -> str | None:
    """
    Prefer Playwright's own downloaded Chromium if installed;
    otherwise reuse Remotion's bundled Chrome Headless Shell or system Chrome/Edge.
    """
    # Check standard Playwright cache locations quickly
    pw_dirs = [
        Path.home() / ".cache" / "ms-playwright",
        Path(os.environ.get("LOCALAPPDATA", "")) / "ms-playwright",
    ]
    for d in pw_dirs:
        if d.exists() and any(d.glob("chromium*")):
            return None  # Let Playwright launch its managed Chromium

    # Fallback: system Chrome / Chromium / Edge
    candidates = [
        shutil.which("chromium"),
        shutil.which("chromium-browser"),
        shutil.which("google-chrome"),
        shutil.which("chrome"),
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    ]
    # Also check Remotion's local headless shell if present in yt-animator
    remotion_dir = ROOT_DIR / "node_modules" / ".remotion" / "chrome-headless-shell"
    if remotion_dir.exists():
        for exe in remotion_dir.rglob("chrome-headless-shell*"):
            if exe.is_file() and exe.suffix in (".exe", ""):
                candidates.append(str(exe))

    for path_str in candidates:
        if path_str and Path(path_str).exists():
            return path_str
    return None


def run_test_output(output_path: Path, duration: float, fps: int, seed: int) -> None:
    server, port = start_local_server()
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        raise RuntimeError("ffmpeg binary not found in PATH.")

    url = f"http://127.0.0.1:{port}/index.html?manualRender=1&seed={seed}"
    browser_exe = find_browser_executable()
    total_frames = int(round(duration * fps))

    print(f"[Blink] Starting deterministic {WIDTH}x{HEIGHT} @ {fps}fps render ({duration:.1f}s / {total_frames} frames, seed={seed})")
    if browser_exe:
        print(f"[Blink] Using browser binary: {browser_exe}")

    with tempfile.TemporaryDirectory(prefix="blink_render_") as tmpdir:
        wav_path = Path(tmpdir) / "piano_audio.wav"

        with sync_playwright() as p:
            launch_kwargs = {
                "headless": True,
                "args": [
                    f"--window-size={WIDTH},{HEIGHT}",
                    "--autoplay-policy=no-user-gesture-required",
                    "--no-sandbox",
                    "--disable-dev-shm-usage",
                    "--disable-background-timer-throttling",
                    "--disable-renderer-backgrounding",
                ],
            }
            if browser_exe:
                launch_kwargs["executable_path"] = browser_exe

            browser = p.chromium.launch(**launch_kwargs)
            context = browser.new_context(
                viewport={"width": WIDTH, "height": HEIGHT},
                device_scale_factor=1,
            )
            page = context.new_page()
            page.goto(url, wait_until="domcontentloaded")
            page.wait_for_function("() => Boolean(window.BLINK_ENGINE)", timeout=15000)

            # Give web fonts a brief chance to load cleanly if online, never block offline
            page.evaluate(
                "() => Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1200))])"
            )

            print("[Blink] Synthesizing stereo felt-piano audio via Chromium OfflineAudioContext...")
            wav_b64 = page.evaluate(
                f"() => window.BLINK_ENGINE.renderOfflineAudioWav({duration:.3f}, 44100)"
            )
            wav_path.write_bytes(base64.b64decode(wav_b64))

            cdp = context.new_cdp_session(page)
            output_path.parent.mkdir(parents=True, exist_ok=True)

            ffmpeg_cmd = [
                ffmpeg_bin,
                "-y",
                "-hide_banner",
                "-loglevel",
                "warning",
                "-f",
                "image2pipe",
                "-vcodec",
                "mjpeg",
                "-framerate",
                str(fps),
                "-i",
                "-",
                "-i",
                str(wav_path),
                "-vf",
                "scale=in_range=full:out_range=limited,format=yuv420p",
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-pix_fmt",
                "yuv420p",
                "-color_range",
                "tv",
                "-b:v",
                "4500k",
                "-maxrate",
                "4500k",
                "-bufsize",
                "9000k",
                "-g",
                str(fps * 2),
                "-c:a",
                "aac",
                "-b:a",
                "128k",
                "-ar",
                "44100",
                "-movflags",
                "+faststart",
                "-shortest",
                str(output_path),
            ]

            print(f"[Blink] Capturing {total_frames} frames -> FFmpeg -> {output_path}")
            proc = subprocess.Popen(
                ffmpeg_cmd,
                stdin=subprocess.PIPE,
                stderr=subprocess.PIPE,
            )

            t0 = time.monotonic()
            try:
                for frame_idx in range(total_frames):
                    t_sec = frame_idx / fps
                    page.evaluate("(t) => window.BLINK_ENGINE.seek(t)", t_sec)
                    shot = cdp.send(
                        "Page.captureScreenshot",
                        {"format": "jpeg", "quality": 96, "fromSurface": True},
                    )
                    proc.stdin.write(base64.b64decode(shot["data"]))

                    if (frame_idx + 1) % (fps * 5) == 0 or frame_idx + 1 == total_frames:
                        elapsed = time.monotonic() - t0
                        pct = (frame_idx + 1) / total_frames * 100
                        print(f"[Blink] Frame {frame_idx + 1}/{total_frames} ({pct:.0f}%) [{elapsed:.1f}s]")
            finally:
                if proc.stdin:
                    proc.stdin.close()
                stderr_out = proc.stderr.read().decode("utf-8", errors="replace") if proc.stderr else ""
                ret = proc.wait()
                browser.close()
                server.shutdown()

            if ret != 0:
                raise RuntimeError(f"FFmpeg failed with exit code {ret}:\n{stderr_out}")

    size_mb = output_path.stat().st_size / (1024 * 1024)
    print(f"[Blink] Saved {output_path} ({size_mb:.2f} MB)")


def ensure_linux_virtual_av(display: str, pulse_sink: str) -> tuple[subprocess.Popen | None, subprocess.Popen | None]:
    """
    On Linux/GitHub Actions, ensure Xvfb (1080x1920), openbox (for clean --kiosk),
    and PulseAudio null sink are available for real-time capture.
    """
    xvfb_proc = None
    wm_proc = None

    if sys.platform.startswith("linux"):
        if not os.environ.get("XDG_RUNTIME_DIR"):
            rt_dir = Path(f"/tmp/runtime-{os.getuid()}")
            rt_dir.mkdir(parents=True, exist_ok=True)
            rt_dir.chmod(0o700)
            os.environ["XDG_RUNTIME_DIR"] = str(rt_dir)

        disp_num = display.lstrip(":").split(".")[0]
        x_lock = Path(f"/tmp/.X{disp_num}-lock")
        if not x_lock.exists() and shutil.which("Xvfb"):
            print(f"[Blink] Starting Xvfb {display} ({WIDTH}x{HEIGHT}x24)...")
            xvfb_proc = subprocess.Popen(
                ["Xvfb", f":{disp_num}", "-screen", "0", f"{WIDTH}x{HEIGHT}x24", "-ac", "+nolisten", "tcp"],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            time.sleep(1.2)
        os.environ["DISPLAY"] = f":{disp_num}"

        # Lightweight window manager so Chromium --kiosk snaps cleanly to 1080x1920
        if shutil.which("openbox"):
            wm_check = subprocess.run(["pgrep", "-x", "openbox"], capture_output=True)
            if wm_check.returncode != 0:
                print("[Blink] Starting openbox window manager...")
                wm_proc = subprocess.Popen(
                    ["openbox"],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
                time.sleep(0.6)

        # Ensure PulseAudio null sink exists for Web Audio capture
        if shutil.which("pulseaudio") and shutil.which("pactl"):
            check = subprocess.run(["pactl", "info"], capture_output=True, text=True)
            if check.returncode != 0:
                print("[Blink] Starting PulseAudio daemon...")
                subprocess.run(
                    ["pulseaudio", "--start", "--exit-idle-time=-1"],
                    check=False,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
                time.sleep(0.8)

            sinks = subprocess.run(["pactl", "list", "short", "sinks"], capture_output=True, text=True)
            if pulse_sink not in sinks.stdout:
                print(f"[Blink] Creating PulseAudio null sink '{pulse_sink}'...")
                subprocess.run(
                    [
                        "pactl",
                        "load-module",
                        "module-null-sink",
                        f"sink_name={pulse_sink}",
                        f"sink_properties=device.description={pulse_sink}",
                    ],
                    check=False,
                    stdout=subprocess.DEVNULL,
                )
            subprocess.run(["pactl", "set-default-sink", pulse_sink], check=False)
            os.environ["PULSE_SINK"] = pulse_sink

    return xvfb_proc, wm_proc


def run_live_rtmp(
    rtmp_url: str,
    stream_key: str,
    duration: float,
    fps: int,
    seed: int,
    display: str,
    pulse_sink: str,
) -> None:
    if not sys.platform.startswith("linux"):
        raise RuntimeError(
            "Real-time Xvfb + PulseAudio RTMP streaming requires Linux (use GitHub Actions or stream.sh on Ubuntu/WSL, "
            "or run with --test-output test_blink.mp4 --duration 30 locally on Windows)."
        )

    if not stream_key:
        raise RuntimeError("Missing YouTube stream key. Pass --stream-key or set YOUTUBE_STREAM_KEY.")

    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        raise RuntimeError("ffmpeg binary not found in PATH.")

    xvfb_proc, wm_proc = ensure_linux_virtual_av(display, pulse_sink)
    server, port = start_local_server()
    url = f"http://127.0.0.1:{port}/index.html?seed={seed}"
    browser_exe = find_browser_executable()

    stop_requested = False

    def handle_sig(signum, _frame):
        nonlocal stop_requested
        print(f"[Blink] Received signal {signum}, stopping gracefully...")
        stop_requested = True

    signal.signal(signal.SIGINT, handle_sig)
    signal.signal(signal.SIGTERM, handle_sig)

    target_rtmp = f"{rtmp_url.rstrip('/')}/{stream_key}"
    pulse_monitor = f"{pulse_sink}.monitor"
    x11_input = os.environ["DISPLAY"].split(".")[0] + ".0"

    print(f"[Blink] Launching live game engine at {url} (seed={seed}) on DISPLAY={x11_input}")

    with tempfile.TemporaryDirectory(prefix="blink_profile_") as profile_dir:
        with sync_playwright() as p:
            launch_kwargs = {
                "headless": False,
                "viewport": {"width": WIDTH, "height": HEIGHT},
                "device_scale_factor": 1,
                "args": [
                    "--kiosk",
                    f"--window-size={WIDTH},{HEIGHT}",
                    "--window-position=0,0",
                    "--autoplay-policy=no-user-gesture-required",
                    "--no-sandbox",
                    "--disable-dev-shm-usage",
                    "--disable-infobars",
                    "--no-first-run",
                    "--disable-background-timer-throttling",
                    "--disable-renderer-backgrounding",
                ],
            }
            if browser_exe:
                launch_kwargs["executable_path"] = browser_exe

            context = p.chromium.launch_persistent_context(profile_dir, **launch_kwargs)
            page = context.pages[0] if context.pages else context.new_page()
            page.goto(url, wait_until="domcontentloaded")
            page.wait_for_function("() => Boolean(window.BLINK_ENGINE)", timeout=20000)

            # Ensure Web Audio context is running cleanly and inspect viewport/sink status
            page.evaluate("() => window.BLINK_ENGINE._ensureAudioUnlocked()")
            time.sleep(1.5)
            vp_state = page.evaluate(
                "() => ({w: window.innerWidth, h: window.innerHeight, audio: window.BLINK_ENGINE.audioCtx?.state || 'none'})"
            )
            print(f"[Blink] Viewport/Audio state: {vp_state}")
            if shutil.which("pactl"):
                si = subprocess.run(["pactl", "list", "short", "sink-inputs"], capture_output=True, text=True)
                print(f"[Blink] PulseAudio sink-inputs:\n{si.stdout.strip() or '(checking)'}")

            start_time = time.monotonic()
            ffmpeg_cmd = [
                ffmpeg_bin,
                "-hide_banner",
                "-loglevel",
                "warning",
                "-stats",
                "-stats_period",
                "30",
                "-thread_queue_size",
                "512",
                "-f",
                "x11grab",
                "-video_size",
                f"{WIDTH}x{HEIGHT}",
                "-framerate",
                str(fps),
                "-draw_mouse",
                "0",
                "-i",
                x11_input,
                "-thread_queue_size",
                "512",
                "-f",
                "pulse",
                "-ac",
                "2",
                "-ar",
                "44100",
                "-i",
                pulse_monitor,
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-tune",
                "zerolatency",
                "-pix_fmt",
                "yuv420p",
                "-b:v",
                "4500k",
                "-maxrate",
                "4500k",
                "-bufsize",
                "9000k",
                "-g",
                str(fps * 2),
                "-keyint_min",
                str(fps * 2),
                "-c:a",
                "aac",
                "-b:a",
                "128k",
                "-ar",
                "44100",
                "-flvflags",
                "no_duration_filesize",
                "-f",
                "flv",
                target_rtmp,
            ]

            try:
                while not stop_requested:
                    if duration > 0 and (time.monotonic() - start_time) >= duration:
                        break

                    print("[Blink] Starting FFmpeg RTMP live stream...")
                    ff_proc = subprocess.Popen(ffmpeg_cmd)
                    while ff_proc.poll() is None and not stop_requested:
                        if duration > 0 and (time.monotonic() - start_time) >= duration:
                            ff_proc.terminate()
                            break
                        page.wait_for_timeout(1000)

                    if stop_requested or (duration > 0 and (time.monotonic() - start_time) >= duration):
                        if ff_proc.poll() is None:
                            ff_proc.terminate()
                            ff_proc.wait(timeout=10)
                        break

                    print(f"[Blink] FFmpeg exited with code {ff_proc.returncode}; reconnecting in 5s...")
                    time.sleep(5)
            finally:
                context.close()
                server.shutdown()
                if wm_proc and wm_proc.poll() is None:
                    wm_proc.terminate()
                if xvfb_proc and xvfb_proc.poll() is None:
                    xvfb_proc.terminate()


def main() -> None:
    parser = argparse.ArgumentParser(description="Blink • Play • Relax 9:16 Live Stream Runner")
    parser.add_argument(
        "--test-output",
        type=Path,
        default=None,
        help="Render a local MP4 test clip instead of streaming RTMP (e.g. test_blink.mp4)",
    )
    parser.add_argument(
        "--rtmp",
        action="store_true",
        help="Stream live to YouTube RTMP (Linux Xvfb + PulseAudio + FFmpeg)",
    )
    parser.add_argument(
        "--rtmp-url",
        default=os.environ.get("YOUTUBE_RTMP_URL") or "rtmp://a.rtmp.youtube.com/live2",
        help="YouTube RTMP ingest URL",
    )
    parser.add_argument(
        "--stream-key",
        default=os.environ.get("YOUTUBE_STREAM_KEY", ""),
        help="YouTube Live stream key (defaults to $YOUTUBE_STREAM_KEY)",
    )
    parser.add_argument(
        "--duration",
        type=float,
        default=None,
        help="Duration in seconds (defaults to 30 for --test-output, 0 = unlimited for live)",
    )
    parser.add_argument("--fps", type=int, default=30, help="Target output frame rate (default: 30)")
    parser.add_argument(
        "--seed",
        type=int,
        default=None,
        help="Optional seed for reproducible tests (defaults to fresh random seed)",
    )
    parser.add_argument("--display", default=os.environ.get("DISPLAY") or ":99", help="Xvfb display")
    parser.add_argument("--pulse-sink", default="virtual_speaker", help="PulseAudio null sink name")

    args = parser.parse_args()
    seed = args.seed if args.seed is not None else secrets.randbits(31)

    if args.test_output is not None:
        dur = args.duration if args.duration is not None else 30.0
        run_test_output(args.test_output.resolve(), dur, args.fps, seed)
    elif args.rtmp or args.stream_key:
        dur = args.duration if args.duration is not None else 0.0
        run_live_rtmp(
            args.rtmp_url,
            args.stream_key,
            dur,
            args.fps,
            seed,
            args.display,
            args.pulse_sink,
        )
    else:
        parser.error("Specify either --test-output <file.mp4> or --rtmp (with YOUTUBE_STREAM_KEY).")


if __name__ == "__main__":
    main()
