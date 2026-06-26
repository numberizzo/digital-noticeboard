# EduBoard — Setup Guide

## 📁 Final Folder Structure

```
eduboard-core/
│
├── backend/                 ← Node.js server (runs on your PC)
│   ├── server.js            ← START HERE → node server.js
│   ├── package.json
│   ├── .env                 ← Edit your settings here
│   ├── database/
│   │   └── db.js
│   ├── middleware/
│   │   └── auth.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── announcements.js
│   │   ├── voice.js
│   │   └── schedules.js
│   └── uploads/             ← Created automatically
│       ├── images/
│       └── audio/
│
├── frontend/
│   ├── admin/
│   │   └── dash.html        ← Admin dashboard
│   └── display/
│       └── display.html     ← TV notice board
│
└── raspberry-pi/
    ├── client.py            ← Runs on Raspberry Pi
    └── autostart.sh         ← Sets client.py to auto-start
```

---

## ✅ Step 1 — Install Node.js on your PC

Download from https://nodejs.org (choose LTS)

Verify:
```
node --version
npm  --version
```

---

## ✅ Step 2 — Edit your settings

Open `backend/.env` and change:

```
JWT_SECRET=make_this_long_and_random_abc123xyz
ADMIN_USERNAME=admin
ADMIN_PASSWORD=your_password_here
```

---

## ✅ Step 3 — Install dependencies

```bash
cd eduboard-core/backend
npm install
```

---

## ✅ Step 4 — Start the server

```bash
node server.js
```

You'll see:
```
╔════════════════════════════════════════════════╗
║       📢  EduBoard Server is Running           ║
╠════════════════════════════════════════════════╣
║  Dashboard :  http://localhost:3000/admin/dash.html
║  Display   :  http://localhost:3000/display/display.html
╚════════════════════════════════════════════════╝
```

Keep this terminal open.

---

## ✅ Step 5 — Find your PC's IP address

All other devices connect using this IP.

**Windows** → Open Command Prompt → type `ipconfig`
Look for **IPv4 Address** → e.g. `192.168.1.100`

**Mac/Linux** → type `ifconfig` or `ip addr show`

---

## ✅ Step 6 — Open the pages

| Page | URL |
|------|-----|
| **Dashboard (Admin)** | `http://192.168.1.100:3000/admin/dash.html` |
| **TV Display** | `http://192.168.1.100:3000/display/display.html` |

Replace `192.168.1.100` with your actual IP.

**Default login:**
- Username: `admin`
- Password: `admin123` (or whatever you set in `.env`)

---

## ✅ Step 7 — Set up the TV

1. Connect laptop/PC to TV via HDMI
2. Open Chrome on the TV-connected device
3. Go to `http://192.168.1.100:3000/display/display.html`
4. Press **F11** for fullscreen

---

## ✅ Step 8 — Set up Raspberry Pi

### Connect speaker
- 3.5mm speaker → plug into the Pi's audio jack
- USB speaker → plug in, no config needed

### Install on Pi
```bash
sudo apt update
sudo apt install -y python3 python3-pip mpg123

pip3 install websockets
```

### Copy client.py to the Pi
From your PC terminal:
```bash
scp raspberry-pi/client.py pi@192.168.1.xxx:~/
```
Or open it on the Pi and paste the contents.

### Edit the server IP inside client.py
```bash
nano ~/client.py
```
Find this line and change it:
```python
SERVER_IP = "192.168.1.100"   # ← your PC's IP
```

### Test manually
```bash
python3 ~/client.py
```
You should see:
```
✅  Server online  (clients: 1)
✅  WebSocket connected!
```

### Auto-start on boot
```bash
bash autostart.sh
```
Now the Pi will run client.py every time it powers on.

---

## 🔄 How it all connects

```
[Teacher opens dash.html]
  → Logs in → Posts announcement / uploads voice clip
         ↓
  [Node.js Server]  ←── WebSocket ──→  [TV display.html]
         ↓                                  Shows notice
  [SQLite Database]                         immediately
         ↓
  [Raspberry Pi client.py]
    Downloads audio → plays on speaker
```

---

## ❓ Troubleshooting

**Server won't start**
→ Make sure you ran `npm install` first
→ Check port 3000 is not blocked by firewall

**Display shows "Loading…" and nothing appears**
→ Check the green dot (top-right) — if red, the display can't reach the server
→ Check the IP address in the URL

**Raspberry Pi can't connect**
→ Confirm Pi and server are on the same WiFi
→ Double-check SERVER_IP in client.py
→ Test with: `ping 192.168.1.100` from the Pi

**No audio from Pi**
```bash
amixer sset Master 90%
speaker-test -t sine -f 1000 -l 1
mpg123 /path/to/test.mp3
```
