// backend/server.js — AI-upgraded
require('dotenv').config();
const express    = require('express');
const cors       = require('cors');
const path       = require('path');
const http       = require('http');
const https      = require('https');
const fs         = require('fs');
const { WebSocketServer } = require('ws');
const os         = require('os');
const { exec }   = require('child_process');
const { initDatabase, get, all } = require('./database/db');
const { execSync } = require('child_process');

const app    = express();
const server = http.createServer(app);

// ── WebSocket broadcast ───────────────────────────────────────────────────────
const clients = new Set();
const wss    = new WebSocketServer({ server });
wss.on('connection', (ws) => {
  clients.add(ws);
  console.log(`📺  Display connected [total: ${clients.size}]`);
  ws.on('close', () => { clients.delete(ws); });
  ws.on('error', () => { clients.delete(ws); });
});

function broadcast(message) {
  const payload = JSON.stringify(message);
  clients.forEach(ws => { try { ws.send(payload); } catch (e) { clients.delete(ws); } });
}
app.set('broadcast', broadcast);

// ── HTTPS support (for mic on network IPs like 192.168.x.x) ─────────────────
const certPath = path.join(__dirname, 'certs', 'server.pfx');
let httpsServer = null;
if (fs.existsSync(certPath)) {
  try {
    const httpsOptions = {
      pfx: fs.readFileSync(certPath),
      passphrase: 'opencode'
    };
    httpsServer = https.createServer(httpsOptions, app);
    const wssHttps = new WebSocketServer({ server: httpsServer });
    wssHttps.on('connection', (ws) => {
      clients.add(ws);
      console.log(`📺  Display connected (HTTPS) [total: ${clients.size}]`);
      ws.on('close', () => clients.delete(ws));
      ws.on('error', () => clients.delete(ws));
    });
  } catch (e) {
    console.error('Failed to load HTTPS certificate:', e.message);
  }
}

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Trust proxy (needed for rate limiting / secure cookies behind reverse proxies)
app.set('trust proxy', 1);

// ── Static files ──────────────────────────────────────────────────────────────
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/login',   express.static(path.join(__dirname, '../frontend/login')));
app.use('/admin',   express.static(path.join(__dirname, '../frontend/admin'), { maxAge: 0, etag: false, lastModified: false }));
app.get('/display/display.html', (req, res) => {
  const filePath = path.join(__dirname, '../frontend/display/display.html');
  fs.readFile(filePath, 'utf8', (err, html) => {
    if (err) return res.status(500).send('Error loading display');
    const injected = `<script>window.__SERVER_IP = '${serverIP}';window.__SERVER_PORT = '${PORT}';</script>`;
    res.send(html.replace('</head>', injected + '</head>'));
  });
});
app.use('/display', express.static(path.join(__dirname, '../frontend/display'), { maxAge: 0, etag: false, lastModified: false }));
app.use('/mobile',  express.static(path.join(__dirname, '../frontend/mobile')));
app.get('/', (req, res) => res.redirect('/login/login.html'));

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/auth',          require('./routes/auth'));
app.use('/api/announcements', require('./routes/announcements'));
app.use('/api/voice',         require('./routes/voice'));
app.use('/api/schedules',     require('./routes/schedules'));
app.use('/api/ai',            require('./routes/ai'));
app.use('/api/users',         require('./routes/users'));
const universityRoutes = require('./routes/university');
universityRoutes.setBroadcast(broadcast);
app.use('/api/university',    universityRoutes);
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/search',        require('./routes/search'));
app.use('/api/displays',      require('./routes/displays'));
app.use('/api/activity',      require('./routes/activity').router);

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', clients: clients.size, time: new Date() }));

// Server info (for QR code, etc.)
let serverIP = '127.0.0.1';
app.get('/api/server/info', (req, res) => {
  res.json({ ip: serverIP, port: PORT, displayURL: `http://${serverIP}:${PORT}/display/display.html` });
});

// ── Server-side bell sound (plays through PC speaker) ────────────────────────
function playBellSound() {
  try {
    const sr = 22050;
    const partials = [
      { f: 1.0, g: 0.6, d: 2.5 },
      { f: 1.5, g: 0.3, d: 1.5 },
      { f: 2.0, g: 0.15, d: 1.0 },
      { f: 2.5, g: 0.08, d: 0.7 },
    ];
    const base = 260;
    const chimeCount = 5;
    const chimeGap = 1.2;
    const chimeLen = 2.5;
    const totalDur = chimeCount * chimeGap + chimeLen;
    const n = Math.floor(sr * totalDur);
    const buf = Buffer.alloc(44 + n * 2);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) buf.writeUInt8(s.charCodeAt(i), o + i); };
    w(0, 'RIFF'); buf.writeUInt32LE(36 + n * 2, 4); w(8, 'WAVE');
    w(12, 'fmt '); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20);
    buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sr, 24);
    buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
    w(36, 'data'); buf.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      let sample = 0;
      for (let c = 0; c < chimeCount; c++) {
        const rt = t - c * chimeGap;
        if (rt < 0 || rt > chimeLen) continue;
        const attack = Math.min(1, rt / 0.005);
        partials.forEach(p => {
          const env = Math.exp(-rt / p.d) * attack;
          sample += Math.sin(2 * Math.PI * base * p.f * rt) * p.g * env;
        });
      }
      buf.writeInt16LE(Math.max(-32767, Math.min(32767, sample * 32767)), 44 + i * 2);
    }
    const tmp = path.join(__dirname, '..', 'bell_temp.wav');
    require('fs').writeFileSync(tmp, buf);
    if (process.platform === 'win32') {
      exec(`powershell -c "(New-Object Media.SoundPlayer '${tmp.replace(/'/g,"''")}').PlaySync(); Remove-Item '${tmp.replace(/'/g,"''")}'"`, { timeout: 30000 });
    } else {
      // On Linux/Mac, try aplay or afplay; clean up after
      exec(`aplay "${tmp}" 2>/dev/null || afplay "${tmp}" 2>/dev/null; rm -f "${tmp}"`, { timeout: 30000 });
    }
  } catch(e) { /* silent */ }
}

// ── Schedule alert checker ────────────────────────────────────────────────────
function startScheduleChecker() {
  const dayNames = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  let _lastSchedMin = '';
  async function tick() {
    try {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
      if (hhmm !== _lastSchedMin) {
        _lastSchedMin = hhmm;
        const today = dayNames[now.getDay()];
        const rows = await all('SELECT * FROM schedules WHERE is_active = 1 AND alert_time = ?', [hhmm]);
        for (const s of rows) {
          const match = s.repeat_days === 'Everyday' ||
            s.repeat_days === today ||
            (s.repeat_days === 'Weekdays' && ['Monday','Tuesday','Wednesday','Thursday','Friday'].includes(today)) ||
            (s.repeat_days === 'Weekends' && ['Saturday','Sunday'].includes(today));
          if (match) {
            broadcast({ type: 'schedule_alert', data: s });
            playBellSound();
          }
        }
      }
    } catch (e) { /* silent */ }
    const now = new Date();
    const ms = (60 - now.getSeconds()) * 1000 - now.getMilliseconds();
    setTimeout(tick, ms || 60000);
  }
  tick();
}

// ── Global error handlers ────────────────────────────────────
process.on('unhandledRejection', (err) => console.error('⚠️ Unhandled Rejection:', err.message));
process.on('uncaughtException', (err) => console.error('⚠️ Uncaught Exception:', err.message));

// ── Start ─────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
initDatabase().then(() => {
  server.listen(PORT, '0.0.0.0', () => {
    const ifaces = os.networkInterfaces();
    let wifiIP = process.env.HOST_IP || '192.168.x.x';
    if (!process.env.HOST_IP) {
      const candidates = [];
      for (const name of Object.keys(ifaces)) {
        for (const iface of ifaces[name]) {
          if (iface.family === 'IPv4' && !iface.internal) {
            candidates.push(iface);
          }
        }
      }
      candidates.sort((a, b) => {
        const aLinkLocal = a.address.startsWith('169.254.');
        const bLinkLocal = b.address.startsWith('169.254.');
        if (aLinkLocal && !bLinkLocal) return 1;
        if (!aLinkLocal && bLinkLocal) return -1;
        return 0;
      });
      if (candidates.length > 0) wifiIP = candidates[0].address;
    }
    serverIP = wifiIP;
    console.log('\n╔══════════════════════════════════════════════════════════════╗');
    console.log(`║          🎓  EduBoard AI Server is Running                    ║`);
    console.log('╠══════════════════════════════════════════════════════════════╣');
    console.log(`║  💻 Local    →  http://127.0.0.1:${PORT}                        ║`);
    console.log(`║  🌐 Network  →  http://${wifiIP}:${PORT}                       ║`);
    console.log('╠══════════════════════════════════════════════════════════════╣');
    console.log(`║  🔐 Login    →  http://${wifiIP}:${PORT}/login/login.html       ║`);
    console.log(`║  📊 Dashboard →  http://${wifiIP}:${PORT}/admin/dash.html        ║`);
    console.log(`║  🖥️ Display  →  http://${wifiIP}:${PORT}/display/display.html    ║`);
    console.log('╚══════════════════════════════════════════════════════════════╝\n');
    console.log(`👉 Open http://127.0.0.1:${PORT} in your browser`);
    if (process.platform === 'win32') {
      try { exec(`start http://127.0.0.1:${PORT}`); } catch(e) { /* ignore */ }
    } else if (process.platform === 'darwin') {
      try { exec(`open http://127.0.0.1:${PORT}`); } catch(e) { /* ignore */ }
    }

    // ── Schedule alert checker ──────────────────────────────────────────────
    startScheduleChecker();

    // Start HTTPS server if certificate is available
    if (httpsServer) {
      const HTTPS_PORT = process.env.HTTPS_PORT || 3443;
      httpsServer.listen(HTTPS_PORT, '0.0.0.0', () => {
        console.log(`║  🔒 HTTPS    →  https://${wifiIP}:${HTTPS_PORT}              ║`);
        console.log('╚══════════════════════════════════════════════════════════════╝\n');
      });
    }
  });
});
