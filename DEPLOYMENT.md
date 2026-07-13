# EduBoard Deployment Guide

## Quick Start (Local)

```bash
cd backend
npm install
cp .env.example .env
# Edit .env — set a strong JWT_SECRET
npm start
```

Open http://127.0.0.1:3000 in your browser.
Default login: `admin` / `admin123` (change after first login).

---

## Deploy to a Cloud Server (e.g. Ubuntu VPS, DigitalOcean, AWS EC2)

### 1. Prerequisites

- Node.js 18+ installed
- Git installed
- Port 3000 open (and 3443 for HTTPS if needed)

### 2. Clone and Install

```bash
git clone https://github.com/numberizzo/digital-noticeboard.git
cd digital-noticeboard/backend
npm install --production
```

### 3. Configure Environment

```bash
cp .env.example .env
nano .env
```

Set these values:
```
PORT=3000
JWT_SECRET=<a-long-random-string>
ADMIN_USERNAME=admin
ADMIN_PASSWORD=<a-strong-password>
HOST_IP=<your-server-public-ip>
```

### 4. Start the Server

```bash
node server.js
```

### 5. Keep Running with PM2 (Recommended)

```bash
npm install -g pm2
pm2 start server.js --name eduboard
pm2 save
pm2 startup    # follow the instructions it prints
```

Useful PM2 commands:
```bash
pm2 logs eduboard       # view logs
pm2 restart eduboard    # restart
pm2 stop eduboard       # stop
pm2 delete eduboard     # remove
```

### 6. Set Up Reverse Proxy with Nginx (Optional)

For domain-based access and SSL:

```nginx
server {
    listen 80;
    server_name your-domain.com;

    client_max_body_size 50M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400;
    }
}
```

For SSL, use Certbot:
```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

---

## Deploy to Render.com (Free Tier)

1. Push your repo to GitHub
2. Go to https://render.com → New Web Service
3. Connect your GitHub repo
4. Settings:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `node server.js`
5. Add environment variables:
   - `PORT` = 3000
   - `JWT_SECRET` = (generate a random string)
   - `ADMIN_USERNAME` = admin
   - `ADMIN_PASSWORD` = (choose a strong password)
6. Deploy

> **Note:** Render's free tier spins down after inactivity. First request may take 30-60 seconds.

---

## Deploy to Railway.app

1. Go to https://railway.app → New Project → Deploy from GitHub
2. Select your repo
3. Railway auto-detects Node.js. Set:
   - **Root Directory:** `backend`
   - **Start Command:** `node server.js`
4. Add variables in the Variables tab:
   - `PORT` = 3000
   - `JWT_SECRET` = (random string)
5. Deploy

---

## Deploy to Fly.io

```bash
fly auth login
fly launch    # select your app name, pick a region
fly secrets set JWT_SECRET=<random-string> ADMIN_PASSWORD=<strong-password>
fly deploy
```

---

## Deploy to a Raspberry Pi (Local Network)

```bash
git clone https://github.com/numberizzo/digital-noticeboard.git
cd digital-noticeboard/backend
npm install
cp .env.example .env
# Edit .env — set HOST_IP to the Pi's IP address
node server.js
```

Display screens on the same network can access:
```
http://<pi-ip>:3000/display/display.html
```

---

## Architecture

```
Browser → Express (port 3000)
  ├── /login/login.html     → Login page
  ├── /admin/dash.html      → Admin dashboard
  ├── /display/display.html → TV display/signage
  ├── /uploads/*            → Uploaded media files
  ├── /api/*                → REST API endpoints
  └── WebSocket (same port) → Real-time updates
```

## Key Files

| File | Purpose |
|------|---------|
| `backend/server.js` | Entry point — Express, WebSocket, routes |
| `backend/database/db.js` | SQLite database + table creation + demo seeding |
| `backend/middleware/auth.js` | JWT authentication |
| `backend/routes/*.js` | API route handlers |
| `frontend/login/login.html` | Login page |
| `frontend/admin/dash.html` | Admin dashboard |
| `frontend/display/display.html` | TV display/signage |

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | No | 3000 | Server port |
| `JWT_SECRET` | Yes | — | Secret for signing JWT tokens |
| `JWT_EXPIRES_IN` | No | 8h | Token expiry duration |
| `ADMIN_USERNAME` | No | admin | Default admin username |
| `ADMIN_PASSWORD` | No | admin123 | Default admin password |
| `MAX_MB` | No | 20 | Max upload size in MB |
| `HOST_IP` | No | auto-detect | Public IP for display QR codes |

## First-Time Setup

1. Open the admin dashboard at `http://<your-server>/admin/dash.html`
2. Log in with admin credentials
3. Go to University Settings to customize branding (name, logo, colors)
4. Create announcements, schedules, and voice recordings
5. Open display screens at `http://<your-server>/display/display.html`

## Database

- SQLite database stored at `backend/database/eduboard.db`
- Tables are auto-created on first run
- Demo data (5 announcements + 5 schedules) is seeded automatically if database is empty
- Backup: simply copy the `eduboard.db` file

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Port already in use | Change PORT in `.env` or stop the other process |
| WebSocket not connecting | Ensure port is open and no firewall blocking |
| Uploads failing | Check disk space; ensure `uploads/` directory is writable |
| Display shows blank | Check server IP in `.env` (HOST_IP) matches your network |
| Login fails | Check `.env` credentials match what you're entering |
