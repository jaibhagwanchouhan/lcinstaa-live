#!/usr/bin/env bash
set -euo pipefail

# Linux / GitHub Actions wrapper for Blink • Play • Relax 9:16 Live Streaming
# Uses Xvfb (1080x1920) + openbox + PulseAudio null sink + Playwright Chromium + FFmpeg -> YouTube RTMP

DISPLAY_NUM="${DISPLAY_NUM:-:99}"
export DISPLAY="$DISPLAY_NUM"
PULSE_SINK_NAME="virtual_speaker"
export PULSE_SINK="$PULSE_SINK_NAME"

export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/tmp/runtime-$(id -u)}"
mkdir -p "$XDG_RUNTIME_DIR"
chmod 700 "$XDG_RUNTIME_DIR"

YOUTUBE_RTMP_URL="${YOUTUBE_RTMP_URL:-rtmp://a.rtmp.youtube.com/live2}"
YOUTUBE_STREAM_KEY="${YOUTUBE_STREAM_KEY:-}"

if [ -z "$YOUTUBE_STREAM_KEY" ] && [[ "${1:-}" != "--test-output" ]]; then
  echo "ERROR: YOUTUBE_STREAM_KEY environment variable is required for live RTMP streaming."
  exit 1
fi

cleanup() {
  if [ -n "${WM_PID:-}" ] && kill -0 "$WM_PID" 2>/dev/null; then
    kill "$WM_PID" || true
  fi
  if [ -n "${XVFB_PID:-}" ] && kill -0 "$XVFB_PID" 2>/dev/null; then
    kill "$XVFB_PID" || true
  fi
}
trap cleanup EXIT

# 1. Start PulseAudio + null virtual sink for Web Audio capture
if command -v pulseaudio >/dev/null 2>&1; then
  pulseaudio --start --exit-idle-time=-1 || true
  sleep 0.5
  if ! pactl list short sinks | grep -q "$PULSE_SINK_NAME"; then
    pactl load-module module-null-sink \
      sink_name="$PULSE_SINK_NAME" \
      sink_properties=device.description="$PULSE_SINK_NAME" >/dev/null
  fi
  pactl set-default-sink "$PULSE_SINK_NAME" || true
fi

# 2. Start 1080x1920 Xvfb virtual display + openbox WM for clean fullscreen kiosk capture
if [ ! -e "/tmp/.X${DISPLAY_NUM#:}-lock" ]; then
  Xvfb "$DISPLAY" -screen 0 1080x1920x24 -ac +extension GLX +render -noreset &
  XVFB_PID=$!
  sleep 1.5
fi

if command -v openbox >/dev/null 2>&1 && ! pgrep -x openbox >/dev/null 2>&1; then
  openbox &
  WM_PID=$!
  sleep 0.6
fi

# 3. Run Python Playwright + FFmpeg streamer
PYTHON_BIN="python3"
if [ -x ".venv/bin/python" ]; then
  PYTHON_BIN=".venv/bin/python"
fi

if [ "$#" -gt 0 ]; then
  exec "$PYTHON_BIN" -u stream_blink_game.py "$@"
else
  exec "$PYTHON_BIN" -u stream_blink_game.py --rtmp --display "$DISPLAY" --pulse-sink "$PULSE_SINK_NAME"
fi
