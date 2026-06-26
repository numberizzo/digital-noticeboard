#!/usr/bin/env python3
# ─────────────────────────────────────────────────────────
# FILE: raspberry-pi/client.py
#
# Runs on the Raspberry Pi.
# • Connects to the Node.js server via WebSocket
# • When a voice announcement is published it downloads
#   the audio file and plays it through the speaker
# • Also polls /api/voice/latest every 30 s as a backup
# ─────────────────────────────────────────────────────────

import asyncio
import json
import math
import os
import signal
import struct
import subprocess
import tempfile
import urllib.request
import urllib.error
import wave
import websockets
from datetime import datetime

# ── CONFIGURATION ─────────────────────────────────────────
# Change this to your server PC's local IP address.
# Find it on Windows:  ipconfig
# Find it on Linux:    ifconfig  or  ip addr show
SERVER_IP   = "192.168.1.100"    # ← CHANGE THIS
SERVER_PORT = 3000
SERVER_URL  = f"http://{SERVER_IP}:{SERVER_PORT}"
WS_URL      = f"ws://{SERVER_IP}:{SERVER_PORT}"

VOLUME       = 90    # speaker volume 0–100
POLL_SECONDS = 30    # how often to poll for missed clips

# ── TERMINAL COLOURS ──────────────────────────────────────
G = '\033[92m';  Y = '\033[93m';  R = '\033[91m'
B = '\033[94m';  X = '\033[0m';   BOLD = '\033[1m'

def log(msg, color=X):
    t = datetime.now().strftime('%H:%M:%S')
    print(f"{color}[{t}] {msg}{X}", flush=True)

# ── SET SYSTEM VOLUME ─────────────────────────────────────
def set_volume(pct):
    for ctl in ['Master', 'PCM', 'Headphone']:
        subprocess.run(['amixer', 'sset', ctl, f'{pct}%'],
                       capture_output=True, check=False)
    log(f"Volume set to {pct}%", G)

# ── PLAY SCHEDULE BELL ────────────────────────────────────
def play_schedule_bell():
    """Generate and play a short chime through the speaker."""
    import struct, wave, math
    try:
        sr, dur = 22050, 0.4
        n = int(sr * dur)
        samples = []
        for i in range(n):
            t = i / sr
            env = math.exp(-t * 5)
            val = (math.sin(2 * math.PI * 880 * t) * 0.5 +
                   math.sin(2 * math.PI * 1320 * t) * 0.3) * env
            samples.append(int(max(-1, min(1, val)) * 32767))
        tmp = tempfile.NamedTemporaryFile(suffix='.wav', delete=False)
        with wave.open(tmp.name, 'w') as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(sr)
            wf.writeframes(struct.pack(f'<{n}h', *samples))
        subprocess.run(['aplay', '-q', tmp.name], check=False)
        os.unlink(tmp.name)
    except Exception as e:
        log(f"⚠️  Bell failed: {e}", Y)

# ── PLAY AN AUDIO FILE ────────────────────────────────────
def play_audio(audio_url, title="Voice Announcement"):
    """Download the clip from the server and play it."""
    log(f"🔊  Playing: {title}", BOLD + B)

    full_url = f"{SERVER_URL}{audio_url}"
    ext      = os.path.splitext(audio_url)[1].lower() or '.mp3'

    tmp_path = None
    try:
        # 1. Download to a temp file
        with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
            tmp_path = tmp.name

        log(f"📥  Downloading {full_url}", Y)
        urllib.request.urlretrieve(full_url, tmp_path)
        size = os.path.getsize(tmp_path)
        log(f"✅  Downloaded  ({size:,} bytes)", G)

        # 2. Choose player based on file type
        if ext in ('.mp3', '.mpeg', '.m4a'):
            cmd = ['mpg123', '-q', tmp_path]
        elif ext == '.wav':
            cmd = ['aplay',  '-q', tmp_path]
        elif ext == '.ogg':
            cmd = ['ogg123', '-q', tmp_path]
        else:
            cmd = ['mpg123', '-q', tmp_path]   # fallback

        result = subprocess.run(cmd, capture_output=True)

        if result.returncode == 0:
            log(f"✅  Finished: {title}", G)
        else:
            log(f"⚠️   Player error: {result.stderr.decode()}", Y)

    except urllib.error.URLError as e:
        log(f"❌  Download failed: {e}", R)
    except FileNotFoundError as e:
        log(f"❌  Player not found: {e}", R)
        log("    Install:  sudo apt install -y mpg123", Y)
    except Exception as e:
        log(f"❌  Unexpected error: {e}", R)
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.unlink(tmp_path)

# ── MARK CLIP AS PLAYED ───────────────────────────────────
def mark_played(clip_id):
    """Tell the server this clip has been played."""
    try:
        url = f"{SERVER_URL}/api/voice/{clip_id}/played"
        req = urllib.request.Request(url, method='PUT')
        req.add_header('Content-Type', 'application/json')
        with urllib.request.urlopen(req, data=b'{}', timeout=10):
            log(f"  ✔  Marked clip #{clip_id} as played", G)
    except Exception as e:
        log(f"  ⚠  Could not mark as played: {e}", Y)

# ── POLL FOR MISSED CLIPS ─────────────────────────────────
def poll_once():
    """Fallback: check if any unplayed clips are waiting."""
    try:
        with urllib.request.urlopen(f"{SERVER_URL}/api/voice/latest", timeout=10) as r:
            data = json.loads(r.read())

        clip = data.get('clip')
        if clip:
            log(f"📬  Pending clip found: {clip['title']}", Y)
            play_audio(clip['audio_url'], clip['title'])
            mark_played(clip['id'])
        else:
            log("📭  No pending clips", X)

    except urllib.error.URLError:
        log(f"❌  Cannot reach {SERVER_URL}", R)
    except Exception as e:
        log(f"⚠️   Poll error: {e}", Y)

# ── WEBSOCKET CLIENT ──────────────────────────────────────
async def ws_client():
    """Connect to the server and wait for real-time events."""
    delay = 3

    while True:
        try:
            log(f"🔌  Connecting to {WS_URL} …", Y)

            async with websockets.connect(
                WS_URL,
                ping_interval=25,
                ping_timeout=10
            ) as ws:
                log(f"✅  WebSocket connected!", G)
                delay = 3   # reset backoff on success

                async for raw in ws:
                    try:
                        msg = json.loads(raw)
                        kind = msg.get('type', '')

                        if kind == 'voice_announcement':
                            data = msg.get('data', {})
                            log(f"📢  New voice clip: {data.get('title','')}", BOLD + Y)
                            loop = asyncio.get_event_loop()
                            await loop.run_in_executor(
                                None,
                                play_audio,
                                data.get('audio_url',''),
                                data.get('title','Announcement')
                            )
                            if data.get('id'):
                                mark_played(data['id'])

                        elif kind == 'schedule_alert':
                            s = msg.get('data', {})
                            log(f"⏰  Schedule alert: {s.get('title','')}", Y)
                            play_schedule_bell()

                        elif kind == 'connected':
                            log("🔗  Server acknowledged connection", G)

                    except json.JSONDecodeError:
                        log("⚠️   Bad JSON from server", Y)
                    except Exception as e:
                        log(f"⚠️   Handler error: {e}", Y)

        except websockets.exceptions.ConnectionClosed as e:
            log(f"❌  Connection closed: {e}", R)
        except OSError as e:
            log(f"❌  Network error: {e}", R)
        except Exception as e:
            log(f"❌  {type(e).__name__}: {e}", R)

        log(f"⏳  Reconnecting in {delay}s …", Y)
        await asyncio.sleep(delay)
        delay = min(delay * 2, 60)   # exponential backoff, max 60 s

# ── POLLING LOOP ──────────────────────────────────────────
async def poll_loop():
    """Safety net: poll every 30 s in case WebSocket missed something."""
    log(f"⏱   Polling backup every {POLL_SECONDS}s", B)
    while True:
        await asyncio.sleep(POLL_SECONDS)
        poll_once()

# ── STARTUP ───────────────────────────────────────────────
def startup():
    print()
    print(f"{BOLD}{'='*54}{X}")
    print(f"{BOLD}   📢  EduBoard Raspberry Pi Client{X}")
    print(f"{BOLD}{'='*54}{X}")
    print(f"  Server : {SERVER_URL}")
    print(f"  WS     : {WS_URL}")
    print(f"{'='*54}")
    print()

    # Check mpg123 is installed
    r = subprocess.run(['which', 'mpg123'], capture_output=True)
    if r.returncode == 0:
        log("✅  mpg123 found", G)
    else:
        log("⚠️   mpg123 not found — install:  sudo apt install -y mpg123", Y)

    # Test server connection
    try:
        with urllib.request.urlopen(f"{SERVER_URL}/api/health", timeout=5) as r:
            d = json.loads(r.read())
            log(f"✅  Server online  (clients: {d.get('clients',0)})", G)
    except Exception:
        log(f"❌  Cannot reach {SERVER_URL}", R)
        log("    Check SERVER_IP in this file and make sure the server is running.", Y)

    # Set speaker volume
    set_volume(VOLUME)
    print()

# ── MAIN ──────────────────────────────────────────────────
async def main():
    startup()
    poll_once()   # check immediately for anything queued while offline
    await asyncio.gather(
        ws_client(),
        poll_loop()
    )

def handle_exit(sig, _frame):
    log("\n👋  Shutting down. Goodbye!", Y)
    sys.exit(0)

if __name__ == '__main__':
    signal.signal(signal.SIGINT,  handle_exit)
    signal.signal(signal.SIGTERM, handle_exit)
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        log("👋  Stopped.", Y)
