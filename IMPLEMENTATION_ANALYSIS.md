# EduBoard Implementation Analysis & Plan

**Date:** 2026-06-01  
**Status:** Pre-Implementation (Analysis Only)

---

## 1. PROJECT ARCHITECTURE OVERVIEW

### 1.1 Frontend Architecture

**Stack:** HTML5, CSS3, Vanilla JavaScript (no framework)

**Pages:**
- `frontend/login/login.html` - Admin authentication
- `frontend/admin/dash.html` - Dashboard for managing notices, schedules, voice clips
- `frontend/display/display.html` - Real-time display screen for TV/projector
- `frontend/package.json` - Frontend dependencies (minimal, mostly static)

**Frontend Features:**
- Theme system (light/dark mode)
- WebSocket client for real-time updates
- Responsive grid layout
- Multiple sections: announcements, schedules, voice management
- Upload forms with multi-file support
- Real-time clock and date display

**Client-Side Architecture:**
- Single-page app style with navigation
- WebSocket listener for broadcast messages
- Polling for API updates
- Theme persistence

---

### 1.2 Backend Architecture

**Stack:** Node.js + Express.js + SQLite3 + WebSocket

**Server:** `backend/server.js`
- Express app with CORS enabled
- HTTP/WebSocket hybrid server
- Automatic local IP detection
- Static file serving for frontend
- Schedule engine (runs every 60 seconds)

**Database:** SQLite (single file: `backend/database/eduboard.db`)
- WAL mode enabled
- Foreign keys enforced
- Promise + callback hybrid interface

**Routes:**
- `/api/auth/*` - Authentication (login, profile, password)
- `/api/announcements/*` - Notice management
- `/api/voice/*` - Audio & TTS broadcasting
- `/api/schedules/*` - Schedule alerts

**Middleware:**
- `auth.js` - JWT verification for protected routes
- CORS - Allow all origins
- Body parsing - JSON + URL-encoded

**File Uploads:**
- Multer storage to disk
- Separate folders: `uploads/images/`, `uploads/videos/`, `uploads/audio/`
- Timestamp-based unique filenames

---

### 1.3 Database Schema

#### `admins` Table
```
id              INTEGER PRIMARY KEY
username        TEXT UNIQUE NOT NULL
password        TEXT NOT NULL (bcrypt hash)
full_name       TEXT
avatar          TEXT
role            TEXT (default: 'admin')
last_login      DATETIME
created_at      DATETIME DEFAULT CURRENT_TIMESTAMP
```

#### `announcements` Table
```
id              INTEGER PRIMARY KEY
title           TEXT NOT NULL
content         TEXT NOT NULL
category        TEXT (default: 'general')
priority        TEXT (default: 'normal')
image_path      TEXT (single, legacy)
video_path      TEXT (single, legacy)
images_json     TEXT (array of paths)
videos_json     TEXT (array of paths)
is_active       INTEGER (0/1, default: 1)
is_pinned       INTEGER (0/1, default: 0)
view_count      INTEGER (default: 0)
expires_at      DATETIME (optional)
scheduled_at    DATETIME (optional)
created_by      INTEGER FK(admins.id)
created_at      DATETIME DEFAULT CURRENT_TIMESTAMP
updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP
```

#### `voice_clips` Table
```
id              INTEGER PRIMARY KEY
title           TEXT NOT NULL
audio_path      TEXT NOT NULL
file_size       INTEGER
play_count      INTEGER (default: 0)
is_played       INTEGER (0/1, default: 0)
created_by      INTEGER FK(admins.id)
created_at      DATETIME DEFAULT CURRENT_TIMESTAMP
last_played     DATETIME
```

#### `schedules` Table
```
id              INTEGER PRIMARY KEY
title           TEXT NOT NULL
message         TEXT
alert_time      TEXT (HH:MM format)
repeat_days     TEXT ('Everyday', 'Weekdays', 'Weekends', 'Today Only')
color           TEXT (hex color)
is_active       INTEGER (0/1, default: 1)
created_by      INTEGER FK(admins.id)
created_at      DATETIME DEFAULT CURRENT_TIMESTAMP
```

---

### 1.4 Authentication System

**Flow:**
1. User enters credentials at login page
2. POST /api/auth/login
3. Server verifies username/password vs bcrypt hash
4. JWT token generated (8h expiration)
5. Token stored in localStorage on client
6. Sent in Authorization header for protected routes

**JWT Structure:**
```
{
  id: admin_id,
  username: username,
  iat: timestamp,
  exp: timestamp + 8 hours
}
```

**Protected Routes:**
- All POST/PUT/DELETE operations require valid JWT
- `requireAuth` middleware verifies token and loads req.admin

**Credentials:**
- Default: `admin` / `admin123` (from .env or hardcoded)
- Changed on each server restart (reset to default)

---

### 1.5 Current Notice Management Workflow

**Admin Creates Notice:**
1. Admin logs in → Token stored
2. Dashboard shows form: title, content, category, priority
3. Optional: Upload images (max 10) + videos (max 5)
4. Optional: Set expiration date, scheduling, pinning
5. Click Create → POST /api/announcements
6. Server stores metadata + returns created record
7. WebSocket broadcasts `NEW_ANNOUNCEMENT` to displays
8. Display receives and re-renders

**Admin Edits Notice:**
1. Click edit button on notice
2. Can update: title, content, category, priority, dates
3. Can add/remove media files
4. Form sends kept/removed file paths
5. PUT /api/announcements/:id
6. Server deletes old files from disk if removed
7. WebSocket broadcasts `UPDATE_ANNOUNCEMENT`

**Admin Toggles Notice Status:**
1. Click pin/unpin or activate/deactivate
2. JSON PUT (no multipart)
3. Quick toggle without file handling

**Display Shows Notices:**
1. On page load: GET /api/announcements (active, not expired, scheduled)
2. On notice view: POST /api/announcements/:id/view (increments counter)
3. Real-time updates via WebSocket: `NEW_ANNOUNCEMENT`, `UPDATE_ANNOUNCEMENT`, `DELETE_ANNOUNCEMENT`
4. Pinned notices appear first, then by creation date

---

### 1.6 Current Display Screen Workflow

**Display Initialization:**
1. Connect to WebSocket server
2. GET /api/announcements (public, respects scheduling)
3. GET /api/schedules (public, active only)
4. Render: announcements grid + schedule list + clock + school info

**Real-Time Updates:**
1. WebSocket listens for: NEW_ANNOUNCEMENT, UPDATE_ANNOUNCEMENT, DELETE_ANNOUNCEMENT
2. Also listens for: schedule_alert (from schedule engine)
3. Also listens for: TTS_ANNOUNCE (voice broadcast)
4. Also listens for: EMERGENCY_ALERT, EMERGENCY_DISMISS

**Schedule Engine:**
1. Server runs every 60 seconds
2. Checks current time against alert_time
3. Respects repeat_days (Everyday, Weekdays, Weekends, Today Only)
4. Broadcasts schedule_alert via WebSocket

**Display Features:**
- Real-time clock (updates every second)
- Date display
- Connected client counter
- Announcement carousel/grid
- Schedule list with color coding
- TTS audio playback (browser Web Speech API)
- Emergency alert modal

---

## 2. FILES REQUIRING MODIFICATION

### 2.1 For AI Summarization Feature

**Backend:**
- `database/db.js` - Add `summary` column to announcements table
- `routes/announcements.js` - 
  - Add POST /api/announcements/:id/summarize endpoint
  - Call Claude API for summarization
  - Store result in DB
  - Broadcast update
- `server.js` - Add Claude API client initialization
- `.env` - Add ANTHROPIC_API_KEY, CLAUDE_MODEL

**Frontend:**
- `frontend/admin/dash.html` - Add "Generate Summary" button in edit form
- `frontend/display/display.html` - Display summary alongside announcement

**New Files:**
- `backend/services/ai.js` - AI service wrapper (summarization, translation, etc.)

---

### 2.2 For AI Translation Feature

**Backend:**
- `database/db.js` - Add `translations` JSON column to announcements
- `routes/announcements.js` - Add POST /api/announcements/:id/translate endpoint
- `backend/services/ai.js` - Add translation function

**Frontend:**
- `frontend/admin/dash.html` - Add language selector dropdown
- `frontend/display/display.html` - Add language switcher in header/sidebar

---

### 2.3 For AI Text-to-Speech Feature

**Backend:**
- `database/db.js` - Add `tts_status`, `tts_audio_path` to announcements
- `routes/announcements.js` - Add POST /api/announcements/:id/tts endpoint
- `backend/services/ai.js` - Add TTS function
- `routes/voice.js` - Already has TTS_ANNOUNCE broadcast, extend for announcements

**Frontend:**
- `frontend/admin/dash.html` - Add "Generate Audio" button
- `frontend/display/display.html` - Add audio player for TTS

**Considerations:**
- Store generated audio files in `uploads/tts/`
- Broadcast TTS_ANNOUNCE with audio path
- Display shows audio player for TTS announcements

---

### 2.4 For AI Categorization Feature

**Backend:**
- `database/db.js` - Add `ai_category` column (for AI-suggested categories)
- `routes/announcements.js` - 
  - Modify POST to auto-categorize if enabled
  - Add POST /api/announcements/:id/categorize endpoint
- `backend/services/ai.js` - Add categorization function

**Frontend:**
- `frontend/admin/dash.html` - Add "Auto-Categorize" button, show suggestions

---

### 2.5 For Emergency Alerts Feature

**Backend:**
- `database/db.js` - Create `emergency_alerts` table
- `routes/announcements.js` - Add POST endpoint for emergency notice (high priority variant)
- `routes/voice.js` - Already has /emergency endpoints, enhance them

**Schema Addition:**
```
emergency_alerts table:
- id, title, message, severity, sent_by, sent_at
```

**Frontend:**
- `frontend/admin/dash.html` - Add "Send Emergency Alert" button
- `frontend/display/display.html` - Full-screen modal for emergency, audio alert sound

**Broadcasting:**
- Uses existing EMERGENCY_ALERT WebSocket message
- Already implemented in routes/voice.js

---

### 2.6 For QR Code Feature

**Backend:**
- `database/db.js` - Add `qr_code_path` column to announcements
- `routes/announcements.js` - 
  - Add POST /api/announcements/:id/generate-qr endpoint
  - QR code points to notice details URL
- New library: `qrcode` npm package

**Frontend:**
- `frontend/admin/dash.html` - Add "Generate QR Code" button
- `frontend/display/display.html` - Display QR code in corner of announcement

**QR Code Targets:**
- Either: announcement detail page
- Or: external link with announcement ID
- Generated as image and stored in `uploads/qrcodes/`

---

### 2.7 For Analytics Dashboard Feature

**Backend:**
- `database/db.js` - Add columns: view_count, view_duration, timestamp
- `routes/announcements.js` - Already tracks view_count
- New route file: `routes/analytics.js` - Stats endpoints
- New endpoints:
  - GET /api/analytics/overview (total views, announcements, etc.)
  - GET /api/analytics/announcements/:id (detailed stats)
  - GET /api/analytics/trends (views over time)

**Frontend:**
- New page: `frontend/admin/analytics.html` - Dashboard with charts
- Add navigation link in sidebar
- Charts: announcement views, category distribution, time-series

**Visualizations:**
- Line chart: views over time
- Bar chart: top announcements by views
- Pie chart: category distribution
- KPIs: total views, active announcements, engagement rate

**Libraries Needed:**
- `chart.js` or `plotly.js` for frontend visualizations

---

## 3. IMPLEMENTATION PRIORITY & DEPENDENCIES

### Phase 1: Foundation (AI Core Services)
1. **Backend AI Service Module** (`backend/services/ai.js`)
   - Initialize Claude API client
   - Error handling
   - Rate limiting awareness
   - Shared utilities

2. **Database Migrations**
   - Add columns to announcements table
   - Add emergency_alerts table
   - Add analytics tracking

### Phase 2: AI Features (Can be done in any order)
1. **AI Summarization** (Moderate complexity)
   - Claude API integration
   - Database updates
   - Frontend button + display

2. **AI Translation** (Moderate complexity)
   - Multi-language support
   - Store translations
   - Language switcher UI

3. **AI Text-to-Speech** (Moderate complexity)
   - Claude TTS vs browser Web Speech API decision
   - File storage
   - Audio player integration

4. **AI Categorization** (Low complexity)
   - Add suggestion system
   - Manual review before save

### Phase 3: Additional Features
1. **Emergency Alerts** (Low complexity)
   - Mostly implemented, enhance UI
   - Add database table
   - Full-screen modal + alarm sound

2. **QR Codes** (Low complexity)
   - Library integration
   - Generate + store
   - Display in notices

3. **Analytics Dashboard** (High complexity)
   - Requires new route file
   - New frontend page
   - Chart library integration
   - More complex UI

---

## 4. DETAILED FILE MODIFICATION CHECKLIST

### NEW FILES TO CREATE:
- [ ] `backend/services/ai.js` - AI service wrapper
- [ ] `backend/routes/analytics.js` - Analytics endpoints
- [ ] `frontend/admin/analytics.html` - Analytics UI

### MODIFY: `backend/database/db.js`
- [ ] Migration: Add `summary` to announcements
- [ ] Migration: Add `translations` JSON to announcements
- [ ] Migration: Add `tts_status`, `tts_audio_path` to announcements
- [ ] Migration: Add `ai_category` to announcements
- [ ] Migration: Add `qr_code_path` to announcements
- [ ] Migration: Add `view_duration` tracking
- [ ] New table: `emergency_alerts`
- [ ] New table: `view_analytics` (optional, for detailed tracking)

### MODIFY: `backend/routes/announcements.js`
- [ ] POST /api/announcements/:id/summarize
- [ ] POST /api/announcements/:id/translate
- [ ] POST /api/announcements/:id/tts
- [ ] POST /api/announcements/:id/categorize
- [ ] POST /api/announcements/:id/generate-qr
- [ ] Modify POST create to call auto-categorize (optional)
- [ ] Enhanced view tracking for analytics

### MODIFY: `backend/routes/voice.js`
- [ ] Extend /tts endpoint for announcements
- [ ] Enhance /emergency endpoints

### MODIFY: `backend/server.js`
- [ ] Initialize AI service
- [ ] Add analytics route registration
- [ ] No major logic changes needed

### MODIFY: `backend/.env`
- [ ] Add ANTHROPIC_API_KEY
- [ ] Add CLAUDE_MODEL
- [ ] Optional: Add AI_ENABLE flags for each feature

### MODIFY: `frontend/admin/dash.html`
- [ ] Add "Generate Summary" button to notice form
- [ ] Add language selector dropdown
- [ ] Add "Generate Audio" button
- [ ] Add "Auto-Categorize" button
- [ ] Add "Generate QR" button
- [ ] Add "Emergency Alert" button
- [ ] Add "Analytics" navigation link

### MODIFY: `frontend/display/display.html`
- [ ] Display summary below announcement content
- [ ] Add language switcher in header
- [ ] Add audio player for TTS announcements
- [ ] Display QR code in announcement card
- [ ] Full-screen emergency alert modal
- [ ] Emergency alarm sound trigger

### OPTIONAL: `frontend/admin/analytics.html`
- [ ] Create new analytics dashboard page
- [ ] View/engagement statistics
- [ ] Charts and visualizations

### OPTIONAL: Update `backend/package.json`
- [ ] Add: `@anthropic-ai/sdk`
- [ ] Add: `qrcode` (for QR generation)
- [ ] Add: `chart.js` (frontend, if using server-side rendering)

---

## 5. ARCHITECTURAL CONSIDERATIONS

### 5.1 API Rate Limiting
- Claude API has rate limits
- Need to queue TTS requests
- Consider caching summarization results
- Implement retry logic with backoff

### 5.2 File Storage Strategy
- Organize by feature: `/uploads/summaries/`, `/uploads/tts/`, `/uploads/qrcodes/`
- Consider cleanup jobs for old files
- Monitor disk usage

### 5.3 WebSocket Broadcasting
- New message types: SUMMARY_READY, TRANSLATION_READY, TTS_READY, QR_READY
- Keep broadcasts lightweight
- Consider message compression for large payloads

### 5.4 Frontend Performance
- Load chart library only on analytics page
- Lazy-load audio players
- Cache translations client-side

### 5.5 Error Handling
- AI API failures shouldn't crash system
- Graceful degradation
- User notifications for failures
- Logs for debugging

### 5.6 Security Considerations
- API keys in .env, never in frontend
- Validate file types strictly
- Rate limit AI API calls per user
- QR code URLs should be time-limited or user-specific

---

## 6. TESTING STRATEGY

### Backend Testing Points:
- [ ] Claude API integration (mock responses for testing)
- [ ] Database migrations successful
- [ ] File uploads and cleanup
- [ ] WebSocket broadcasts for new message types
- [ ] Analytics calculations accuracy
- [ ] Emergency alert triggering

### Frontend Testing Points:
- [ ] New buttons appear correctly
- [ ] Forms submit properly
- [ ] WebSocket messages received and rendered
- [ ] Audio player works
- [ ] Language switching updates display
- [ ] QR codes display and scan correctly
- [ ] Emergency modal appears full-screen
- [ ] Analytics charts load data

---

## 7. DEPLOYMENT CHECKLIST

- [ ] .env contains all new keys
- [ ] Database migrations run successfully
- [ ] New static files served correctly
- [ ] WebSocket broadcasts working
- [ ] Claude API connectivity verified
- [ ] File permissions correct for uploads
- [ ] No breaking changes to existing features
- [ ] All routes properly registered

---

## 8. SUMMARY OF CHANGES BY SCOPE

**Lines of Code Estimate:**
- Backend services (ai.js): ~300-500 LOC
- Database migrations: ~100 LOC
- Route modifications: ~400-600 LOC
- Analytics route: ~200-300 LOC
- Frontend dashboard updates: ~200-300 LOC
- Analytics page (new): ~500-700 LOC
- **Total: ~2,000-2,500 LOC**

**Time Estimate (per feature):**
- Summarization: 2-3 hours
- Translation: 2-3 hours
- TTS: 2-3 hours
- Categorization: 1-2 hours
- Emergency Alerts: 1 hour (mostly UI)
- QR Codes: 1-2 hours
- Analytics: 4-6 hours
- **Total: 13-20 hours**

---

**END OF ANALYSIS**
