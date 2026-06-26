# SQL Schema Comparison & Reference

## Quick Reference: Before vs After

### Database Statistics

| Metric | Before (v1.0) | After (v2.0) | Change |
|--------|--------------|--------------|--------|
| Tables | 4 | 13 | +9 |
| Indexes | ~4 | ~25 | +21 |
| Views | 0 | 3 | +3 |
| Total Columns | ~40 | ~150 | +110 |
| Foreign Keys | 4 | 20+ | +16 |

---

## Table Modifications

### Before v1.0

```
admins (8 columns)
├── id, username, password, full_name, avatar, role
├── last_login, created_at

announcements (14 columns)
├── id, title, content, category, priority
├── image_path, video_path, images_json, videos_json
├── is_active, is_pinned, view_count
├── expires_at, scheduled_at, created_by
├── created_at, updated_at

voice_clips (8 columns)
├── id, title, audio_path, file_size
├── play_count, is_played, created_by
├── created_at, last_played

schedules (8 columns)
├── id, title, message, alert_time
├── repeat_days, color, is_active, created_by
├── created_at
```

### After v2.0 (Existing Modified)

```
admins (8 columns) ✓ UNCHANGED
├── id, username, password, full_name, avatar, role
├── last_login, created_at

announcements (16 columns) ⬆ +2
├── id, title, content, category, priority
├── image_path, video_path, images_json, videos_json
├── ai_category (NEW), is_emergency (NEW)
├── is_active, is_pinned, view_count
├── expires_at, scheduled_at, created_by
├── created_at, updated_at

voice_clips (9 columns) ⬆ +1
├── id, title, audio_path, file_size
├── is_tts (NEW)
├── play_count, is_played, created_by
├── created_at, last_played

schedules (8 columns) ✓ UNCHANGED
├── id, title, message, alert_time
├── repeat_days, color, is_active, created_by
├── created_at
```

---

## New Tables Created in v2.0

### 1. announcement_summaries (AI Summarization)
**Purpose:** Store AI-generated summaries in multiple languages

```sql
CREATE TABLE announcement_summaries (
  id                    INTEGER PRIMARY KEY,
  announcement_id       INTEGER FK REFERENCES announcements(id) CASCADE,
  language_code         TEXT (default: 'en'),
  summary_text          TEXT,
  generated_by_model    TEXT,
  tokens_used           INTEGER,
  cost_usd              REAL,
  created_by            INTEGER FK REFERENCES admins(id),
  created_at            DATETIME,
  updated_at            DATETIME,
  UNIQUE(announcement_id, language_code)
);
```

**Key Features:**
- One summary per announcement per language
- Tracks AI model and token usage
- Cost tracking for billing
- Created/updated timestamps

---

### 2. announcement_translations (AI Translations)
**Purpose:** Store AI-translated content in multiple languages

```sql
CREATE TABLE announcement_translations (
  id                    INTEGER PRIMARY KEY,
  announcement_id       INTEGER FK REFERENCES announcements(id) CASCADE,
  language_code         TEXT,
  translated_title      TEXT,
  translated_content    TEXT,
  generated_by_model    TEXT,
  tokens_used           INTEGER,
  cost_usd              REAL,
  created_by            INTEGER FK REFERENCES admins(id),
  created_at            DATETIME,
  updated_at            DATETIME,
  UNIQUE(announcement_id, language_code)
);
```

**Supported Languages:**
- 'en' (English)
- 'sw' (Swahili)
- 'fr' (French)
- 'es' (Spanish)
- 'ar' (Arabic)
- etc.

---

### 3. announcement_audio (TTS Audio Files)
**Purpose:** Store generated text-to-speech audio files

```sql
CREATE TABLE announcement_audio (
  id                    INTEGER PRIMARY KEY,
  announcement_id       INTEGER FK REFERENCES announcements(id) CASCADE,
  language_code         TEXT (default: 'en'),
  audio_path            TEXT,
  duration_seconds      INTEGER,
  file_size             INTEGER,
  ai_service            TEXT,
  voice_id              TEXT,
  generated_by_model    TEXT,
  tokens_used           INTEGER,
  cost_usd              REAL,
  generation_status     TEXT (default: 'completed'),
  error_message         TEXT,
  created_by            INTEGER FK REFERENCES admins(id),
  created_at            DATETIME,
  updated_at            DATETIME,
  UNIQUE(announcement_id, language_code)
);
```

**Generation Status:**
- 'pending'
- 'processing'
- 'completed'
- 'failed'

**Supported Services:**
- elevenlabs
- google_tts
- azure_speech
- claude_tts

---

### 4. category_suggestions (AI Categorization)
**Purpose:** Store AI-suggested categories with acceptance tracking

```sql
CREATE TABLE category_suggestions (
  id                    INTEGER PRIMARY KEY,
  announcement_id       INTEGER FK REFERENCES announcements(id) CASCADE,
  suggested_category    TEXT,
  confidence_score      REAL (0.0-1.0),
  is_accepted           INTEGER (0/1),
  accepted_by           INTEGER FK REFERENCES admins(id),
  accepted_at           DATETIME,
  generated_by_model    TEXT,
  tokens_used           INTEGER,
  cost_usd              REAL,
  alternative_categories_json TEXT,
  created_by            INTEGER FK REFERENCES admins(id),
  created_at            DATETIME
);
```

**Alternative Categories Format (JSON):**
```json
[
  {"category": "academic", "score": 0.92},
  {"category": "event", "score": 0.78},
  {"category": "sports", "score": 0.45}
]
```

---

### 5. qr_codes (QR Code Metadata)
**Purpose:** Store QR code metadata and encoded data

```sql
CREATE TABLE qr_codes (
  id                    INTEGER PRIMARY KEY,
  announcement_id       INTEGER UNIQUE FK REFERENCES announcements(id) CASCADE,
  qr_code_path          TEXT,
  qr_data               TEXT,
  qr_version            INTEGER,
  size_px               INTEGER (default: 300),
  error_correction_level TEXT (default: 'M'),
  created_by            INTEGER FK REFERENCES admins(id),
  created_at            DATETIME,
  expires_at            DATETIME
);
```

**Error Correction Levels:**
- 'L' - ~7% recovery
- 'M' - ~15% recovery (recommended)
- 'Q' - ~25% recovery
- 'H' - ~30% recovery

---

### 6. emergency_alerts (Emergency System)
**Purpose:** Store emergency alerts with acknowledgement tracking

```sql
CREATE TABLE emergency_alerts (
  id                    INTEGER PRIMARY KEY,
  title                 TEXT,
  message               TEXT,
  category              TEXT (default: 'emergency'),
  severity              TEXT (default: 'critical'),
  audio_alert_path      TEXT,
  triggered_by          INTEGER FK REFERENCES admins(id),
  triggered_at          DATETIME,
  is_acknowledged       INTEGER (0/1),
  acknowledged_by       INTEGER FK REFERENCES admins(id),
  acknowledged_at       DATETIME,
  acknowledgement_count INTEGER,
  expires_at            DATETIME,
  dismissed_by          INTEGER FK REFERENCES admins(id),
  dismissed_at          DATETIME,
  created_at            DATETIME,
  updated_at            DATETIME
);
```

**Severity Levels:**
- 'critical' - Red, loud alarm, persistent
- 'warning' - Orange, medium alert
- 'info' - Blue, informational only

---

### 7. display_screens (Display Monitoring)
**Purpose:** Track connected display devices and their status

```sql
CREATE TABLE display_screens (
  id                    INTEGER PRIMARY KEY,
  device_name           TEXT,
  device_key            TEXT UNIQUE,
  device_ip             TEXT,
  location              TEXT,
  is_active             INTEGER (0/1),
  last_seen             DATETIME,
  client_count          INTEGER,
  total_views           INTEGER,
  error_count           INTEGER,
  last_error            TEXT,
  connection_status     TEXT (default: 'disconnected'),
  uptime_seconds        INTEGER,
  created_at            DATETIME,
  updated_at            DATETIME
);
```

**Connection Status:**
- 'connected'
- 'disconnected'
- 'error'
- 'maintenance'

---

### 8. analytics_views (View Tracking)
**Purpose:** Track individual announcement views for analytics

```sql
CREATE TABLE analytics_views (
  id                    INTEGER PRIMARY KEY,
  announcement_id       INTEGER FK REFERENCES announcements(id) CASCADE,
  display_screen_id     INTEGER FK REFERENCES display_screens(id) SET NULL,
  viewed_at             DATETIME,
  duration_seconds      INTEGER,
  viewer_ip             TEXT,
  user_agent            TEXT,
  was_clicked           INTEGER (0/1),
  was_shared            INTEGER (0/1)
);
```

**Example Query:**
```sql
-- Get most viewed announcements in last 7 days
SELECT 
  a.id, a.title,
  COUNT(*) as view_count,
  AVG(av.duration_seconds) as avg_duration
FROM announcements a
JOIN analytics_views av ON a.id = av.announcement_id
WHERE av.viewed_at > datetime('now', '-7 days')
GROUP BY a.id
ORDER BY view_count DESC;
```

---

### 9. ai_usage_log (AI Cost Tracking)
**Purpose:** Track all AI API usage for cost tracking

```sql
CREATE TABLE ai_usage_log (
  id                    INTEGER PRIMARY KEY,
  admin_id              INTEGER FK REFERENCES admins(id),
  feature_type          TEXT,
  ai_model              TEXT,
  operation_type        TEXT,
  input_tokens          INTEGER,
  output_tokens         INTEGER,
  total_tokens          INTEGER,
  cost_usd              REAL,
  status                TEXT (default: 'success'),
  error_message         TEXT,
  created_at            DATETIME
);
```

**Feature Types:**
- 'summarization'
- 'translation'
- 'tts'
- 'categorization'

---

## Views for Analytics

### vw_announcement_stats
```sql
SELECT
  a.id, a.title, a.category, a.priority,
  a.view_count,
  COUNT(DISTINCT av.id) as analytics_views,
  COUNT(DISTINCT CASE WHEN av.was_clicked = 1 THEN av.id END) as click_count,
  AVG(av.duration_seconds) as avg_view_duration,
  a.created_by_name
FROM announcements a
LEFT JOIN analytics_views av ON a.id = av.announcement_id
GROUP BY a.id;
```

### vw_display_screen_stats
```sql
SELECT
  ds.id, ds.device_name, ds.location,
  ds.connection_status, ds.is_active,
  ds.last_seen, ds.client_count, ds.total_views,
  COUNT(DISTINCT av.id) as recent_views_24h,
  ds.error_count, ds.last_error
FROM display_screens ds
LEFT JOIN analytics_views av
  ON ds.id = av.display_screen_id
  AND av.viewed_at > datetime('now', '-1 day')
GROUP BY ds.id;
```

### vw_ai_usage_summary
```sql
SELECT
  DATE(created_at) as usage_date,
  feature_type,
  ai_model,
  COUNT(*) as operations_count,
  SUM(total_tokens) as total_tokens,
  SUM(cost_usd) as total_cost,
  COUNT(CASE WHEN status = 'success' THEN 1 END) as successful,
  COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed
FROM ai_usage_log
GROUP BY DATE(created_at), feature_type, ai_model;
```

---

## Indexes Created

```sql
-- announcement_summaries
idx_announcement_summaries_ann_lang
idx_announcement_summaries_language

-- announcement_translations
idx_announcement_translations_ann_lang
idx_announcement_translations_language

-- announcement_audio
idx_announcement_audio_ann_lang
idx_announcement_audio_status

-- category_suggestions
idx_category_suggestions_ann
idx_category_suggestions_accepted

-- qr_codes
idx_qr_codes_ann

-- emergency_alerts
idx_emergency_alerts_severity
idx_emergency_alerts_triggered_at
idx_emergency_alerts_acknowledged

-- display_screens
idx_display_screens_active
idx_display_screens_last_seen
idx_display_screens_device_key

-- analytics_views
idx_analytics_views_announcement
idx_analytics_views_display
idx_analytics_views_date

-- ai_usage_log
idx_ai_usage_log_admin
idx_ai_usage_log_feature
idx_ai_usage_log_date
```

---

## Unique Constraints

```sql
-- Ensure one summary per announcement per language
announcement_summaries(announcement_id, language_code)

-- Ensure one translation per announcement per language
announcement_translations(announcement_id, language_code)

-- Ensure one audio per announcement per language
announcement_audio(announcement_id, language_code)

-- Ensure one QR code per announcement
qr_codes(announcement_id)

-- Ensure unique device keys
display_screens(device_key)
```

---

## Foreign Key Relationships

```
admins (1) ──┬─→ (many) announcements
             ├─→ (many) voice_clips
             ├─→ (many) schedules
             ├─→ (many) emergency_alerts
             ├─→ (many) ai_usage_log
             ├─→ (many) announcement_summaries
             ├─→ (many) announcement_translations
             ├─→ (many) announcement_audio
             ├─→ (many) category_suggestions
             └─→ (many) qr_codes

announcements (1) ──┬─→ (0-1) announcement_summaries
                    ├─→ (0-1) announcement_translations
                    ├─→ (0-1) announcement_audio
                    ├─→ (many) category_suggestions
                    ├─→ (0-1) qr_codes
                    └─→ (many) analytics_views

display_screens (1) ──→ (many) analytics_views
```

---

## Query Examples

### Get Top 10 Most Viewed Announcements (Last 30 Days)
```sql
SELECT 
  a.title,
  COUNT(av.id) as view_count,
  AVG(av.duration_seconds) as avg_duration_sec,
  COUNT(DISTINCT av.display_screen_id) as display_count
FROM announcements a
LEFT JOIN analytics_views av 
  ON a.id = av.announcement_id 
  AND av.viewed_at > datetime('now', '-30 days')
GROUP BY a.id
ORDER BY view_count DESC
LIMIT 10;
```

### Get AI Feature Usage Cost By Feature (Current Month)
```sql
SELECT 
  feature_type,
  COUNT(*) as usage_count,
  SUM(total_tokens) as total_tokens,
  SUM(cost_usd) as total_cost,
  AVG(cost_usd) as avg_cost
FROM ai_usage_log
WHERE strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')
GROUP BY feature_type
ORDER BY total_cost DESC;
```

### Get All Untranslated Announcements
```sql
SELECT 
  a.id, a.title, a.created_at
FROM announcements a
WHERE a.id NOT IN (
  SELECT DISTINCT announcement_id 
  FROM announcement_translations 
  WHERE language_code = 'sw'
)
AND a.is_active = 1
ORDER BY a.created_at DESC;
```

### Get Display Screen Status Report
```sql
SELECT 
  ds.device_name,
  ds.location,
  ds.connection_status,
  ds.last_seen,
  ds.error_count,
  COUNT(DISTINCT av.id) as views_today
FROM display_screens ds
LEFT JOIN analytics_views av 
  ON ds.id = av.display_screen_id
  AND av.viewed_at > datetime('now', '-1 day')
GROUP BY ds.id;
```

---

## Migration Safety Checklist

- [x] All existing data preserved
- [x] New columns are nullable (no required changes)
- [x] New tables are empty (no data loss)
- [x] Foreign keys maintain referential integrity
- [x] Indexes created for performance
- [x] Views for analytics ready
- [x] Rollback script provided
- [x] Zero breaking changes to existing API

