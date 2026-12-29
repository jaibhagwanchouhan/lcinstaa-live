"""24/7 Cloud AI PNGTuber 9:16 Live Streamer for YouTube Live (GitHub Actions / Linux + local Windows test)."""
from __future__ import annotations

import argparse
import asyncio
import collections
import glob
import math
import os
import queue
import random
import re
import signal
import socket
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from typing import Optional

import edge_tts
import numpy as np
from PIL import Image

try:
    import fcntl
except ImportError:
    fcntl = None

try:
    import pytchat
except Exception:
    pytchat = None

try:
    from groq import Groq
except Exception:
    Groq = None


AVATAR_W = 360
AVATAR_H = 380
SPRITE_SIZE = 310
OVERLAY_X = 34
OVERLAY_Y = 205  # Clear of top HUD (0..180) and bottom 35% mobile chat (1248..1920)
FPS = 30
SAMPLE_RATE = 44100
CHANNELS = 2
AUDIO_CHUNK_SAMPLES = SAMPLE_RATE // FPS  # 1470 samples per 30fps tick = 5880 bytes/tick

SYSTEM_PROMPT = (
    "You are a casual, fun US Roblox gamer streaming live. "
    "Reply in max 12 to 14 words. ALWAYS naturally greet or include the viewer's username/name. "
    "Never mention being an AI, bot, or language model. "
    "Never output the standalone letter 'W' (say 'win' or 'big dub' instead). "
    "Keep your tone friendly, hype, natural, and easy to speak aloud."
)

PRIMARY_VOICE = "en-US-EmmaMultilingualNeural"
FALLBACK_VOICE = "en-US-AvaMultilingualNeural"

BOT_AUTHORS = {"nightbot", "streamelements", "moobot", "fossabot", "streamlabs", "lcinstaa"}


class VoicePlayer:
    """Thread-safe real-time PCM queue supplying 44.1kHz stereo s16le chunks + live RMS for lip-sync."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._buf = bytearray()
        self._current_rms = 0.0
        self._talking_until = 0.0
        self._last_voice_end = time.monotonic() - 18.0  # Ready for quick intro greeting after startup

    def enqueue_pcm(self, pcm_bytes: bytes) -> None:
        with self._lock:
            self._buf.extend(pcm_bytes)

    def is_busy(self) -> bool:
        with self._lock:
            return len(self._buf) > 0 or time.monotonic() < self._talking_until

    def seconds_since_last_voice(self) -> float:
        with self._lock:
            if len(self._buf) > 0 or time.monotonic() < self._talking_until:
                return 0.0
            return time.monotonic() - self._last_voice_end

    def get_talking_state(self) -> tuple[bool, float]:
        with self._lock:
            talking = time.monotonic() < self._talking_until
            return talking, self._current_rms

    def pop_chunk(self, n_bytes: int = AUDIO_CHUNK_SAMPLES * CHANNELS * 2) -> bytes:
        now = time.monotonic()
        with self._lock:
            avail = len(self._buf)
            if avail == 0:
                self._current_rms = 0.0
                return b"\x00" * n_bytes
            take = min(avail, n_bytes)
            chunk = bytes(self._buf[:take])
            del self._buf[:take]
            if take < n_bytes:
                chunk += b"\x00" * (n_bytes - take)
                # Buffer just finished
                self._last_voice_end = now

            samples = np.frombuffer(chunk, dtype=np.int16).astype(np.float32) / 32768.0
            rms = float(np.sqrt(np.mean(samples * samples)))
            self._current_rms = rms
            if rms > 0.012:
                # 90ms hangover creates crisp syllable mouth open/close without robotic freeze
                self._talking_until = max(self._talking_until, now + 0.09)
                self._last_voice_end = max(self._last_voice_end, now + 0.09)
            return chunk


def load_sprite_arrays(idle_path: str, talk_path: str) -> tuple[np.ndarray, np.ndarray]:
    def _load(p: str) -> np.ndarray:
        im = Image.open(p).convert("RGBA")
        im = im.resize((SPRITE_SIZE, SPRITE_SIZE), Image.Resampling.LANCZOS)
        return np.array(im, dtype=np.uint8)

    return _load(idle_path), _load(talk_path)


def render_avatar_frame(idle_arr: np.ndarray, talk_arr: np.ndarray, talking: bool, rms: float, t_sec: float) -> bytes:
    canvas = np.zeros((AVATAR_H, AVATAR_W, 4), dtype=np.uint8)
    base_y = (AVATAR_H - SPRITE_SIZE) // 2  # 35
    x0 = (AVATAR_W - SPRITE_SIZE) // 2      # 25
    if talking:
        energy = min(1.0, rms * 5.0)
        dy = -int(round(6 + 12 * energy * abs(math.sin(2.0 * math.pi * 4.2 * t_sec))))
        sprite = talk_arr
    else:
        dy = int(round(7.0 * math.sin(2.0 * math.pi * 0.42 * t_sec)))
        sprite = idle_arr
    y0 = max(0, min(AVATAR_H - SPRITE_SIZE, base_y + dy))
    canvas[y0 : y0 + SPRITE_SIZE, x0 : x0 + SPRITE_SIZE] = sprite
    return canvas.tobytes()


def decode_audio_to_pcm(path: str) -> bytes:
    """Decode any WAV/MP3 cleanly to 44.1kHz stereo s16le normalized gently (~ -15.5 dB / peak <= -2.0 dB)."""
    cmd = [
        "ffmpeg", "-v", "error", "-y", "-i", path,
        "-vn",
        "-af", "aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo,loudnorm=I=-15.5:TP=-2.2:LRA=8",
        "-ar", str(SAMPLE_RATE), "-ac", str(CHANNELS), "-f", "s16le", "-",
    ]
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=30)
    if res.returncode != 0 or not res.stdout:
        raise RuntimeError(f"FFmpeg decode failed for {path}: {res.stderr.decode(errors='replace')}")
    return res.stdout


async def synth_edge_tts_to_pcm(text: str) -> bytes:
    with tempfile.NamedTemporaryFile(suffix=".mp3", delete=False) as tf:
        tmp_mp3 = tf.name
    try:
        last_err: Optional[Exception] = None
        for voice in (PRIMARY_VOICE, FALLBACK_VOICE):
            try:
                comm = edge_tts.Communicate(text, voice=voice, rate="+6%", pitch="+4Hz")
                await asyncio.wait_for(comm.save(tmp_mp3), timeout=18.0)
                if os.path.exists(tmp_mp3) and os.path.getsize(tmp_mp3) > 400:
                    return decode_audio_to_pcm(tmp_mp3)
            except Exception as e:
                last_err = e
                print(f"[TTS] Voice {voice} failed: {e}")
        raise RuntimeError(f"All edge-tts voices failed: {last_err}")
    finally:
        if os.path.exists(tmp_mp3):
            try:
                os.remove(tmp_mp3)
            except OSError:
                pass


def sanitize_username(name: str) -> str:
    cleaned = re.sub(r"^@+", "", name or "").strip()
    cleaned = re.sub(r"[^A-Za-z0-9 _.-]", "", cleaned)
    cleaned = cleaned.replace("_", " ").strip()
    return (cleaned[:22] or "friend").strip()


def sanitize_reply(reply: str, username: str) -> str:
    txt = re.sub(r"\s+", " ", (reply or "")).strip()
    txt = re.sub(r"[\*`#\"]", "", txt)
    # Remove emojis/non-ASCII symbols that TTS handles awkwardly
    txt = txt.encode("ascii", errors="ignore").decode("ascii").strip()
    # Never output standalone "W"
    txt = re.sub(r"\b[Ww]\b", "big dub", txt)
    # Never mention being an AI
    txt = re.sub(r"\b(AI|language model|chatbot|assistant)\b", "gamer", txt, flags=re.IGNORECASE)
    words = txt.split()
    if len(words) > 15:
        txt = " ".join(words[:14]).rstrip(",;:") + "!"
    if username.lower() not in txt.lower():
        txt = f"Yo {username}, {txt}"
    return txt


def detect_live_video_id(channel_handle: str) -> Optional[str]:
    handle = channel_handle.strip()
    if not handle.startswith("@"):
        handle = "@" + handle
    url = f"https://www.youtube.com/{handle}/live"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36",
            "Accept-Language": "en-US,en;q=0.9",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=12) as resp:
            final_url = resp.geturl()
            html = resp.read().decode("utf-8", errors="ignore")
        # Check watch redirect or canonical live flag
        m_live = re.search(r'"isLive"\s*:\s*true', html)
        m_vid = re.search(r'watch\?v=([A-Za-z0-9_-]{11})', final_url)
        if not m_vid:
            m_vid = re.search(r'<link rel="canonical" href="https://www\.youtube\.com/watch\?v=([A-Za-z0-9_-]{11})"', html)
        if not m_vid and m_live:
            m_vid = re.search(r'"videoId"\s*:\s*"([A-Za-z0-9_-]{11})"', html)
        if m_vid and (m_live or '"isLiveNow":true' in html):
            return m_vid.group(1)
    except Exception as e:
        print(f"[ChatAutoDetect] Check failed for {url}: {e}")
    return None


def chat_reader_worker(
    explicit_video_id: str,
    channel_handle: str,
    chat_q: "queue.Queue[tuple[float, str, str]]",
    stop_event: threading.Event,
) -> None:
    if pytchat is None:
        print("[Chat] pytchat not installed; live chat reader disabled.")
        return

    current_vid = explicit_video_id.strip()
    while not stop_event.is_set():
        try:
            vid = current_vid or detect_live_video_id(channel_handle)
            if not vid:
                print(f"[Chat] No active live stream detected for {channel_handle} yet; retrying in 30s...")
                stop_event.wait(30.0)
                continue

            print(f"[Chat] Connecting pytchat to video_id={vid}...")
            chat = pytchat.create(video_id=vid)
            while chat.is_alive() and not stop_event.is_set():
                items = chat.get().sync_items()
                now = time.monotonic()
                for c in items:
                    author = getattr(c.author, "name", "") or ""
                    msg = (c.message or "").strip()
                    if not msg or len(msg) < 2:
                        continue
                    if author.lower() in BOT_AUTHORS:
                        continue
                    if msg.startswith("!") or "http://" in msg or "https://" in msg:
                        continue
                    # Keep queue bounded cleanly to freshest messages
                    while chat_q.qsize() >= 15:
                        try:
                            chat_q.get_nowait()
                        except queue.Empty:
                            break
                    chat_q.put((now, author, msg))
                stop_event.wait(1.0)
            try:
                chat.terminate()
            except Exception:
                pass
            print("[Chat] Chat connection ended; reconnecting in 10s...")
            stop_event.wait(10.0)
        except Exception as e:
            print(f"[Chat] Reader error: {e}; retrying in 20s...")
            stop_event.wait(20.0)


def voice_brain_worker(
    chat_q: "queue.Queue[tuple[float, str, str]]",
    voice_player: VoicePlayer,
    voice_lines_dir: str,
    groq_api_key: str,
    stop_event: threading.Event,
) -> None:
    groq_client = None
    if groq_api_key and Groq is not None:
        try:
            groq_client = Groq(api_key=groq_api_key)
            print("[AI] Groq client initialized (llama-3.1-8b-instant).")
        except Exception as e:
            print(f"[AI] Failed initializing Groq client: {e}")
    else:
        print("[AI] GROQ_API_KEY unset; running evergreen voice_lines + fallback chat shoutouts.")

    last_ai_ts = -999.0
    ai_cooldown = random.uniform(16.0, 20.0)
    idle_target = random.uniform(22.0, 38.0)
    recent_lines: collections.deque[str] = collections.deque(maxlen=15)

    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)

    while not stop_event.is_set():
        try:
            if voice_player.is_busy():
                stop_event.wait(0.35)
                continue

            now = time.monotonic()

            # 1. Check fresh live chat messages if Groq cooldown satisfied (15-20s rate limit)
            fresh_item: Optional[tuple[float, str, str]] = None
            while not chat_q.empty():
                ts, author, msg = chat_q.get_nowait()
                if now - ts <= 40.0:
                    fresh_item = (ts, author, msg)  # Pick freshest viewer message

            if fresh_item is not None and (now - last_ai_ts >= ai_cooldown):
                _, raw_author, raw_msg = fresh_item
                clean_name = sanitize_username(raw_author)
                reply_text: Optional[str] = None

                if groq_client is not None:
                    try:
                        resp = groq_client.chat.completions.create(
                            model="llama-3.1-8b-instant",
                            messages=[
                                {"role": "system", "content": SYSTEM_PROMPT},
                                {
                                    "role": "user",
                                    "content": f"Viewer username: {clean_name}\nChat message: {raw_msg[:140]}",
                                },
                            ],
                            max_tokens=45,
                            temperature=0.85,
                            timeout=10.0,
                        )
                        raw_reply = resp.choices[0].message.content or ""
                        reply_text = sanitize_reply(raw_reply, clean_name)
                    except Exception as e:
                        print(f"[AI] Groq call failed: {e}")

                if not reply_text:
                    reply_text = sanitize_reply(f"Yo {clean_name}, appreciate you hanging out in chat today!", clean_name)

                print(f"[AI Reply -> {clean_name}] {reply_text}")
                try:
                    pcm = loop.run_until_complete(synth_edge_tts_to_pcm(reply_text))
                    voice_player.enqueue_pcm(pcm)
                    last_ai_ts = time.monotonic()
                    ai_cooldown = random.uniform(16.0, 20.0)
                    idle_target = random.uniform(22.0, 38.0)
                    continue
                except Exception as e:
                    print(f"[TTS] Synthesis error: {e}")

            # 2. If chat quiet for 22-38s, play randomly shuffled evergreen voice line (no repeat in last 15)
            if voice_player.seconds_since_last_voice() >= idle_target:
                pool = sorted(
                    glob.glob(os.path.join(voice_lines_dir, "*.mp3"))
                    + glob.glob(os.path.join(voice_lines_dir, "*.wav"))
                )
                if pool:
                    candidates = [p for p in pool if p not in recent_lines] or pool
                    pick = random.choice(candidates)
                    recent_lines.append(pick)
                    try:
                        pcm = decode_audio_to_pcm(pick)
                        voice_player.enqueue_pcm(pcm)
                        print(f"[VoiceLine] Playing {os.path.basename(pick)} (quiet gap {idle_target:.1f}s)")
                    except Exception as e:
                        print(f"[VoiceLine] Decode error for {pick}: {e}")
                    idle_target = random.uniform(22.0, 38.0)

            stop_event.wait(0.4)
        except Exception as e:
            print(f"[Brain] Unexpected loop error: {e}")
            stop_event.wait(2.0)

    loop.close()


def _tune_pipe_size(fd: int, size_bytes: int = 2 * 1024 * 1024) -> None:
    if fcntl is not None and hasattr(fcntl, "F_SETPIPE_SZ"):
        try:
            fcntl.fcntl(fd, fcntl.F_SETPIPE_SZ, size_bytes)
        except OSError:
            pass


def run_ffmpeg_session(
    video_path: str,
    target_output: str,
    is_rtmp: bool,
    session_sec: int,
    idle_arr: np.ndarray,
    talk_arr: np.ndarray,
    voice_player: VoicePlayer,
    x264_preset: str,
    v_bitrate: str,
    stop_event: threading.Event,
) -> int:
    """Spawn FFmpeg blending looped MP4 + dynamic PNGTuber overlay pipe + ducked PCM audio pipe."""
    session_stop = threading.Event()
    use_tcp_win = os.name == "nt"

    vid_sock_srv = None
    aud_sock_srv = None
    r_vid = w_vid = r_aud = w_aud = None

    if use_tcp_win:
        vid_sock_srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        vid_sock_srv.bind(("127.0.0.1", 0))
        vid_sock_srv.listen(1)
        vid_port = vid_sock_srv.getsockname()[1]

        aud_sock_srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        aud_sock_srv.bind(("127.0.0.1", 0))
        aud_sock_srv.listen(1)
        aud_port = aud_sock_srv.getsockname()[1]

        vid_in = f"tcp://127.0.0.1:{vid_port}"
        aud_in = f"tcp://127.0.0.1:{aud_port}"
        pass_fds = ()
    else:
        r_vid, w_vid = os.pipe()
        r_aud, w_aud = os.pipe()
        _tune_pipe_size(w_vid, 4 * 1024 * 1024)
        _tune_pipe_size(w_aud, 1024 * 1024)
        vid_in = f"/dev/fd/{r_vid}"
        aud_in = f"/dev/fd/{r_aud}"
        pass_fds = (r_vid, r_aud)

    # Sidechain compression ducks [0:a] smoothly by ~-10dB when [2:a] speaks, then mix cleanly with normalize=0
    fc = (
        f"[0:v]setpts=PTS-STARTPTS[bgv];"
        f"[1:v]setpts=PTS-STARTPTS[av];"
        f"[bgv][av]overlay=x={OVERLAY_X}:y={OVERLAY_Y}:shortest=0:eof_action=repeat[vout];"
        f"[2:a]asplit=2[vsc][vmix];"
        f"[0:a][vsc]sidechaincompress=threshold=0.012:ratio=2.2:attack=35:release=350:knee=4:makeup=1[bg_ducked];"
        f"[bg_ducked][vmix]amix=inputs=2:duration=first:normalize=0,"
        f"lowpass=f=16500,alimiter=limit=0.84:level=disabled:attack=5:release=80[aout]"
    )

    cmd = [
        "ffmpeg", "-hide_banner", "-loglevel", "warning", "-stats", "-stats_period", "30",
        "-stream_loop", "-1", "-re", "-i", video_path,
        "-f", "rawvideo", "-pixel_format", "rgba", "-video_size", f"{AVATAR_W}x{AVATAR_H}", "-framerate", str(FPS), "-i", vid_in,
        "-f", "s16le", "-ar", str(SAMPLE_RATE), "-ac", str(CHANNELS), "-i", aud_in,
        "-filter_complex", fc,
        "-map", "[vout]", "-map", "[aout]",
        "-t", str(session_sec),
        "-c:v", "libx264", "-preset", x264_preset, "-pix_fmt", "yuv420p",
        "-r", str(FPS), "-g", str(FPS * 2), "-keyint_min", str(FPS * 2),
        "-b:v", v_bitrate, "-maxrate", "5500k", "-bufsize", "9000k",
        "-c:a", "aac", "-b:a", "192k", "-ar", str(SAMPLE_RATE), "-ac", str(CHANNELS),
    ]
    if is_rtmp:
        cmd += ["-flvflags", "no_duration_filesize", "-f", "flv", target_output]
    else:
        cmd += ["-y", "-movflags", "+faststart", target_output]

    print(f"[FFmpeg] Starting {'RTMP live stream' if is_rtmp else 'local test output'} (preset={x264_preset}, bitrate={v_bitrate}, limit={session_sec}s)...")
    proc = subprocess.Popen(cmd, pass_fds=pass_fds)

    if not use_tcp_win:
        os.close(r_vid)
        os.close(r_aud)

    def _write_all(write_fn, data: bytes) -> bool:
        view = memoryview(data)
        sent = 0
        while sent < len(view) and not session_stop.is_set() and not stop_event.is_set():
            try:
                n = write_fn(view[sent:])
                if n <= 0:
                    return False
                sent += n
            except (BrokenPipeError, OSError):
                return False
        return sent == len(view)

    def video_writer() -> None:
        conn = None
        try:
            if use_tcp_win:
                vid_sock_srv.settimeout(20.0)
                conn, _ = vid_sock_srv.accept()
                wfn = conn.send
            else:
                wfn = lambda mv: os.write(w_vid, mv)
            t0 = time.monotonic()
            frame_idx = 0
            while not session_stop.is_set() and not stop_event.is_set():
                talking, rms = voice_player.get_talking_state()
                raw = render_avatar_frame(idle_arr, talk_arr, talking, rms, time.monotonic() - t0)
                if not _write_all(wfn, raw):
                    break
                frame_idx += 1
                # Gentle pacing slightly ahead of 30fps so kernel pipe backpressure keeps real-time lock without spin
                next_t = t0 + frame_idx / FPS - 0.05
                dt = next_t - time.monotonic()
                if dt > 0:
                    time.sleep(min(dt, 0.04))
        finally:
            if conn:
                conn.close()
            if not use_tcp_win and w_vid is not None:
                try:
                    os.close(w_vid)
                except OSError:
                    pass

    def audio_writer() -> None:
        conn = None
        try:
            if use_tcp_win:
                aud_sock_srv.settimeout(20.0)
                conn, _ = aud_sock_srv.accept()
                wfn = conn.send
            else:
                wfn = lambda mv: os.write(w_aud, mv)
            t0 = time.monotonic()
            tick = 0
            while not session_stop.is_set() and not stop_event.is_set():
                pcm = voice_player.pop_chunk()
                if not _write_all(wfn, pcm):
                    break
                tick += 1
                next_t = t0 + tick / FPS - 0.05
                dt = next_t - time.monotonic()
                if dt > 0:
                    time.sleep(min(dt, 0.04))
        finally:
            if conn:
                conn.close()
            if not use_tcp_win and w_aud is not None:
                try:
                    os.close(w_aud)
                except OSError:
                    pass

    tv = threading.Thread(target=video_writer, daemon=True)
    ta = threading.Thread(target=audio_writer, daemon=True)
    tv.start()
    ta.start()

    try:
        while proc.poll() is None:
            if stop_event.is_set():
                proc.terminate()
                break
            time.sleep(0.5)
    finally:
        session_stop.set()
        if proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()
        tv.join(timeout=2)
        ta.join(timeout=2)
        if vid_sock_srv:
            vid_sock_srv.close()
        if aud_sock_srv:
            aud_sock_srv.close()

    return proc.returncode or 0


def main() -> None:
    parser = argparse.ArgumentParser(description="Cloud AI PNGTuber 9:16 Live Streamer")
    parser.add_argument("--video", default="final_live_loop.mp4")
    parser.add_argument("--idle-sprite", default="avatar_idle.png")
    parser.add_argument("--talk-sprite", default="avatar_talk.png")
    parser.add_argument("--voice-lines", default="voice_lines")
    parser.add_argument("--duration", type=int, default=19200, help="Max total stream seconds (default 5h20m)")
    parser.add_argument("--video-id", default=os.getenv("YOUTUBE_VIDEO_ID", ""))
    parser.add_argument("--channel-handle", default=os.getenv("YOUTUBE_CHANNEL_HANDLE", "@lcinstaa"))
    parser.add_argument("--preset", default=os.getenv("X264_PRESET", "superfast"))
    parser.add_argument("--bitrate", default=os.getenv("VIDEO_BITRATE", "4500k"))
    parser.add_argument("--test-output", default="", help="Render N seconds to a local MP4 instead of RTMP")
    parser.add_argument("--test-say", default="", help="Optional spoken TTS phrase right at t=2s during local test")
    args = parser.parse_args()

    idle_arr, talk_arr = load_sprite_arrays(args.idle_sprite, args.talk_sprite)
    voice_player = VoicePlayer()
    chat_q: queue.Queue[tuple[float, str, str]] = queue.Queue()
    stop_event = threading.Event()

    def _sig(_signum, _frame):
        stop_event.set()

    signal.signal(signal.SIGINT, _sig)
    if hasattr(signal, "SIGTERM"):
        signal.signal(signal.SIGTERM, _sig)

    if args.test_output:
        if args.test_say:
            def _inject():
                time.sleep(2.5)
                pcm = asyncio.run(synth_edge_tts_to_pcm(args.test_say))
                voice_player.enqueue_pcm(pcm)
            threading.Thread(target=_inject, daemon=True).start()
        rc = run_ffmpeg_session(
            args.video, args.test_output, False, args.duration,
            idle_arr, talk_arr, voice_player, args.preset, args.bitrate, stop_event,
        )
        print(f"[Test] Finished exit={rc} output={args.test_output}")
        sys.exit(rc)

    rtmp_base = os.getenv("YOUTUBE_RTMP_URL", "rtmp://a.rtmp.youtube.com/live2").rstrip("/")
    stream_key = os.getenv("YOUTUBE_STREAM_KEY", "").strip()
    if not stream_key:
        raise RuntimeError("YOUTUBE_STREAM_KEY environment variable is required for RTMP mode.")
    target_rtmp = f"{rtmp_base}/{stream_key}"

    groq_key = os.getenv("GROQ_API_KEY", "").strip()

    t_chat = threading.Thread(
        target=chat_reader_worker,
        args=(args.video_id, args.channel_handle, chat_q, stop_event),
        daemon=True,
    )
    t_brain = threading.Thread(
        target=voice_brain_worker,
        args=(chat_q, voice_player, args.voice_lines, groq_key, stop_event),
        daemon=True,
    )
    t_chat.start()
    t_brain.start()

    start_ts = time.monotonic()
    while not stop_event.is_set():
        elapsed = time.monotonic() - start_ts
        remaining = int(args.duration - elapsed)
        if remaining <= 0:
            print(f"[Main] Reached scheduled duration {args.duration}s. Exiting cleanly.")
            break
        rc = run_ffmpeg_session(
            args.video, target_rtmp, True, remaining,
            idle_arr, talk_arr, voice_player, args.preset, args.bitrate, stop_event,
        )
        if stop_event.is_set() or (time.monotonic() - start_ts) >= args.duration:
            break
        print(f"[Main] FFmpeg exited (code={rc}); reconnecting cleanly in 5s...")
        stop_event.wait(5.0)

    stop_event.set()
    t_chat.join(timeout=2)
    t_brain.join(timeout=2)


if __name__ == "__main__":
    main()
