# EduBoard Database Redesign
## Entity Relationship Diagram (ERD) & Schema

**Note:** Current project uses SQLite (not MySQL). Queries are SQLite-compatible.

---

## 1. ENTITY RELATIONSHIP DIAGRAM (Text Format)

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                                    DATABASE SCHEMA                              │
└─────────────────────────────────────────────────────────────────────────────────┘

                                    ┌──────────────────┐
                                    │     admins       │
                                    ├──────────────────┤
                                    │ id (PK)          │
                                    │ username (UQ)    │
                                    │ password         │
                                    │ full_name        │
                                    │ avatar           │
                                    │ role             │
                                    │ last_login       │
                                    │ created_at       │
                                    └──────────────────┘
                                            ▲
                    ┌───────────────────────┼───────────────────────┐
                    │                       │                       │
                    │ 1:N                   │ 1:N                   │ 1:N
                    │                       │                       │
        ┌─────────────────────────┐  ┌──────────────────┐  ┌──────────────────┐
        │   announcements         │  │  voice_clips     │  │   schedules      │
        ├─────────────────────────┤  ├──────────────────┤  ├──────────────────┤
        │ id (PK)                 │  │ id (PK)          │  │ id (PK)          │
        │ title                   │  │ title            │  │ title            │
        │ content                 │  │ audio_path       │  │ message          │
        │ category                │  │ file_size        │  │ alert_time       │
        │ priority                │  │ is_tts (NEW)     │  │ repeat_days      │
        │ image_path              │  │ play_count       │  │ color            │
        │ video_path              │  │ is_played        │  │ is_active        │
        │ images_json             │  │ created_by (FK)  │  │ created_by (FK)  │
        │ videos_json             │  │ created_at       │  │ created_at       │
        │ ai_category (NEW)       │  │ last_played      │  └──────────────────┘
        │ is_emergency (NEW)      │  └──────────────────┘
        │ is_active               │           ▲
        │ is_pinned               │           │
        │ view_count              │           │
        │ expires_at              │    ┌──────────────────────────────┐
        │ scheduled_at            │    │   announcement_audio (NEW)   │
        │ created_by (FK)         │    ├──────────────────────────────┤
        │ created_at              │    │ id (PK)                      │
        │ updated_at              │    │ announcement_id (FK)         │
        └─────────────────────────┘    │ language_code                │
                    ▲                  │ audio_path                   │
                    │                  │ duration_seconds             │
        ┌───────────┼──────────────┬───┤ file_size                    │
        │ 1:N       │              │   │ ai_service (elevenlabs/etc)  │
        │           │              │   │ created_at                   │
        │    ┌──────────────────────────┤ updated_at                   │
        │    │      announcement_       │ created_by (FK)              │
        │    │    summaries (NEW)       │ generated_by_model           │
        │    ├──────────────────────────┤ tokens_used                  │
        │    │ id (PK)                  │ cost                         │
        │    │ announcement_id (FK)     └──────────────────────────────┘
        │    │ language_code            
        │    │ summary_text             ┌──────────────────────────────┐
        │    │ generated_by_model       │  announcement_translations   │
        │    │ tokens_used              │       (NEW)                  │
        │    │ cost                     ├──────────────────────────────┤
        │    │ created_at               │ id (PK)                      │
        │    │ created_by (FK)          │ announcement_id (FK)         │
        │    └──────────────────────────┤ language_code                │
        │                               │ translated_title             │
        └──────────────────────────┬────┤ translated_content           │
                                   │    │ generated_by_model           │
        ┌──────────────────────────────┤ tokens_used                   │
        │  category_suggestions (NEW)  │ cost                         │
        ├──────────────────────────────┤ created_at                   │
        │ id (PK)                      │ created_by (FK)              │
        │ announcement_id (FK)         └──────────────────────────────┘
        │ suggested_category           
        │ confidence_score (0-1)       ┌──────────────────────────────┐
        │ is_accepted                  │    qr_codes (NEW)            │
        │ accepted_by (FK, nullable)   ├──────────────────────────────┤
        │ accepted_at                  │ id (PK)                      │
        │ generated_by_model           │ announcement_id (FK)         │
        │ created_at                   │ qr_code_path                 │
        │ created_by (FK)              │ qr_data (encoded URL)        │
        └──────────────────────────────┤ created_at                   │
                                       │ created_by (FK)              │
        ┌──────────────────────────────┤ expires_at                   │
        │  emergency_alerts (NEW)      └──────────────────────────────┘
        ├──────────────────────────────┐
        │ id (PK)                      │  ┌──────────────────────────────┐
        │ title                        │  │  analytics_views (NEW)       │
        │ message                      │  ├──────────────────────────────┤
        │ severity (critical/warning)  │  │ id (PK)                      │
        │ category                     │  │ announcement_id (FK)         │
        │ audio_alert_path             │  │ display_screen_id (FK, new) │
        │ triggered_by (FK)            │  │ viewed_at                    │
        │ triggered_at                 │  │ duration_seconds             │
        │ dismissed_at                 │  │ viewer_ip (optional)         │
        │ is_acknowledged              │  │ created_at                   │
        │ acknowledged_by (FK)         │  └──────────────────────────────┘
        │ acknowledged_at              │
        │ created_at                   │  ┌──────────────────────────────┐
        └──────────────────────────────┤  │  display_screens (NEW)       │
                                       │  ├──────────────────────────────┤
        ┌──────────────────────────────┘  │ id (PK)                      │
        │                                 │ device_name                  │
        │  ┌──────────────────────────────┤ device_key (unique token)    │
        │  │   ai_usage_log (NEW)         │ device_ip                    │
        │  ├──────────────────────────────┤ location                     │
        │  │ id (PK)                      │ last_seen                    │
        │  │ admin_id (FK)                │ is_active                    │
        │  │ feature_type                 │ client_count (current)       │
        │  │ ai_model                     │ total_views                  │
        │  │ input_tokens                 │ created_at                   │
        │  │ output_tokens                │ updated_at                   │
        │  │ cost_usd                     │ last_error                   │
        │  │ status (success/failed)      │ error_count                  │
        │  │ created_at                   └──────────────────────────────┘
        │  └──────────────────────────────┘
        │
        └──────────────────────────────────────

LEGEND:
─────────
PK      = Primary Key
FK      = Foreign Key
UQ      = Unique Constraint
NEW     = New table/column
1:N     = One-to-Many relationship
```

---

## 2. EXISTING TABLES (KEEP UNCHANGED + SMALL ADDITIONS)

### Table: `admins`
```sql
CREATE TABLE IF NOT EXISTS admins (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  username   TEXT    NOT NULL UNIQUE,
  password   TEXT    NOT NULL,
  full_name  TEXT    DEFAULT '',
  avatar     TEXT    DEFAULT '',
  role       TEXT    DEFAULT 'admin',
  last_login DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### Table: `announcements` (MODIFIED - keep old, add new columns)
```sql
CREATE TABLE IF NOT EXISTS announcements (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  title                 TEXT    NOT NULL,
  content               TEXT    NOT NULL,
  category              TEXT    DEFAULT 'general',
  priority              TEXT    DEFAULT 'normal',
  
  -- Existing media fields (kept for backward compatibility)
  image_path            TEXT,
  video_path            TEXT,
  images_json           TEXT,
  videos_json           TEXT,
  
  -- NEW: AI Features
  ai_category           TEXT,                   -- AI-suggested category
  is_emergency          INTEGER DEFAULT 0,      -- Flag for emergency alerts
  
  -- Existing status fields
  is_active             INTEGER DEFAULT 1,
  is_pinned             INTEGER DEFAULT 0,
  view_count            INTEGER DEFAULT 0,
  
  -- Existing date fields
  expires_at            DATETIME,
  scheduled_at          DATETIME,
  
  -- Foreign keys
  created_by            INTEGER REFERENCES admins(id),
  
  -- Timestamps
  created_at            DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at            DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_announcements_active_created 
  ON announcements(is_active, created_at DESC);
CREATE INDEX idx_announcements_category 
  ON announcements(category);
CREATE INDEX idx_announcements_is_emergency 
  ON announcements(is_emergency);
```

### Table: `voice_clips` (MODIFIED - add TTS flag)
```sql
CREATE TABLE IF NOT EXISTS voice_clips (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT    NOT NULL,
  audio_path  TEXT    NOT NULL,
  file_size   INTEGER DEFAULT 0,
  
  -- NEW: Flag to indicate if generated by TTS
  is_tts      INTEGER DEFAULT 0,
  
  -- Existing fields
  play_count  INTEGER DEFAULT 0,
  is_played   INTEGER DEFAULT 0,
  created_by  INTEGER REFERENCES admins(id),
  
  -- Timestamps
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  last_played DATETIME
);

CREATE INDEX idx_voice_clips_is_tts 
  ON voice_clips(is_tts);
```

### Table: `schedules` (KEEP UNCHANGED)
```sql
CREATE TABLE IF NOT EXISTS schedules (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT    NOT NULL,
  message     TEXT    DEFAULT '',
  alert_time  TEXT    NOT NULL,
  repeat_days TEXT    DEFAULT 'Everyday',
  color       TEXT    DEFAULT '#3b82f6',
  is_active   INTEGER DEFAULT 1,
  created_by  INTEGER REFERENCES admins(id),
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

---

## 3. NEW TABLES FOR AI FEATURES

### Table: `announcement_summaries` (AI Summarization)
```sql
CREATE TABLE IF NOT EXISTS announcement_summaries (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  announcement_id       INTEGER NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  
  -- Localization
  language_code         TEXT DEFAULT 'en',  -- 'en', 'sw', 'fr', etc.
  summary_text          TEXT NOT NULL,
  
  -- AI Metadata
  generated_by_model    TEXT,               -- 'claude-3-sonnet', etc.
  tokens_used           INTEGER DEFAULT 0,
  cost_usd              REAL DEFAULT 0.0,
  
  -- Timestamps
  created_by            INTEGER REFERENCES admins(id),
  created_at            DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at            DATETIME DEFAULT CURRENT_TIMESTAMP,
  
  -- Unique constraint: one summary per announcement per language
  UNIQUE(announcement_id, language_code)
);

CREATE INDEX idx_announcement_summaries_ann_lang 
  ON announcement_summaries(announcement_id, language_code);
```

### Table: `announcement_translations` (AI Translation)
```sql
CREATE TABLE IF NOT EXISTS announcement_translations (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  announcement_id       INTEGER NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  
  -- Localization
  language_code         TEXT NOT NULL,     -- 'en', 'sw', 'fr', 'es', etc.
  translated_title      TEXT NOT NULL,
  translated_content    TEXT NOT NULL,
  
  -- AI Metadata
  generated_by_model    TEXT,
  tokens_used           INTEGER DEFAULT 0,
  cost_usd              REAL DEFAULT 0.0,
  
  -- Timestamps
  created_by            INTEGER REFERENCES admins(id),
  created_at            DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at            DATETIME DEFAULT CURRENT_TIMESTAMP,
  
  -- Unique constraint: one translation per announcement per language
  UNIQUE(announcement_id, language_code)
);

CREATE INDEX idx_announcement_translations_lang 
  ON announcement_translations(language_code);
```

### Table: `announcement_audio` (TTS Audio Files)
```sql
CREATE TABLE IF NOT EXISTS announcement_audio (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  announcement_id       INTEGER NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  
  -- Localization
  language_code         TEXT DEFAULT 'en',
  
  -- Audio file info
  audio_path            TEXT NOT NULL,
  duration_seconds      INTEGER DEFAULT 0,
  file_size             INTEGER DEFAULT 0,
  
  -- AI Metadata
  ai_service            TEXT,               -- 'elevenlabs', 'google', 'azure', 'claude'
  voice_id              TEXT,               -- Service-specific voice identifier
  generated_by_model    TEXT,
  tokens_used           INTEGER DEFAULT 0,
  cost_usd              REAL DEFAULT 0.0,
  
  -- Status
  generation_status     TEXT DEFAULT 'completed',  -- 'pending', 'processing', 'completed', 'failed'
  error_message         TEXT,
  
  -- Timestamps
  created_by            INTEGER REFERENCES admins(id),
  created_at            DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at            DATETIME DEFAULT CURRENT_TIMESTAMP,
  
  -- Unique constraint: one audio per announcement per language
  UNIQUE(announcement_id, language_code)
);

CREATE INDEX idx_announcement_audio_ann_lang 
  ON announcement_audio(announcement_id, language_code);
CREATE INDEX idx_announcement_audio_status 
  ON announcement_audio(generation_status);
```

### Table: `category_suggestions` (AI Categorization)
```sql
CREATE TABLE IF NOT EXISTS category_suggestions (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  announcement_id       INTEGER NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  
  -- Suggestion
  suggested_category    TEXT NOT NULL,
  confidence_score      REAL DEFAULT 0.0,  -- 0.0 to 1.0
  
  -- Admin decision
  is_accepted           INTEGER DEFAULT 0,
  accepted_by           INTEGER REFERENCES admins(id),
  accepted_at           DATETIME,
  
  -- AI Metadata
  generated_by_model    TEXT,
  tokens_used           INTEGER DEFAULT 0,
  cost_usd              REAL DEFAULT 0.0,
  
  -- Timestamps
  created_by            INTEGER REFERENCES admins(id),
  created_at            DATETIME DEFAULT CURRENT_TIMESTAMP,
  
  -- Alternative categories (for ranking)
  alternative_categories_json  TEXT         -- JSON array of alternatives with scores
);

CREATE INDEX idx_category_suggestions_ann 
  ON category_suggestions(announcement_id);
Create INDEX idx_category_suggestions_accepted 
  ON category_suggestions(is_accepted);
```

### Table: `qr_codes` (QR Code Metadata)
```sql
CREATE TABLE IF NOT EXISTS qr_codes (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  announcement_id       INTEGER NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  
  -- QR Code info
  qr_code_path          TEXT NOT NULL,      -- Path to PNG/SVG image
  qr_data               TEXT NOT NULL,      -- Encoded URL/data the QR points to
  qr_version            INTEGER,            -- QR code version (1-40)
  
  -- Metadata
  size_px               INTEGER DEFAULT 300,  -- Size in pixels
  error_correction_level TEXT DEFAULT 'M',    -- 'L', 'M', 'Q', 'H'
  
  -- Timestamps
  created_by            INTEGER REFERENCES admins(id),
  created_at            DATETIME DEFAULT CURRENT_TIMESTAMP,
  expires_at            DATETIME,           -- Optional expiration
  
  -- Unique constraint
  UNIQUE(announcement_id)
);

CREATE INDEX idx_qr_codes_ann 
  ON qr_codes(announcement_id);
```

### Table: `emergency_alerts` (Emergency System)
```sql
CREATE TABLE IF NOT EXISTS emergency_alerts (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  
  -- Alert content
  title                 TEXT NOT NULL,
  message               TEXT NOT NULL,
  category              TEXT DEFAULT 'emergency',
  
  -- Severity levels
  severity              TEXT DEFAULT 'critical',  -- 'critical', 'warning', 'info'
  
  -- Audio alert
  audio_alert_path      TEXT,               -- Path to alarm sound
  
  -- Trigger info
  triggered_by          INTEGER REFERENCES admins(id),
  triggered_at          DATETIME DEFAULT CURRENT_TIMESTAMP,
  
  -- Acknowledgement
  is_acknowledged       INTEGER DEFAULT 0,
  acknowledged_by       INTEGER REFERENCES admins(id),
  acknowledged_at       DATETIME,
  acknowledgement_count INTEGER DEFAULT 0,
  
  -- Duration
  expires_at            DATETIME,
  
  -- Dismissal
  dismissed_by          INTEGER REFERENCES admins(id),
  dismissed_at          DATETIME,
  
  -- Timestamps
  created_at            DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at            DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_emergency_alerts_severity 
  ON emergency_alerts(severity);
CREATE INDEX idx_emergency_alerts_triggered_at 
  ON emergency_alerts(triggered_at DESC);
Create INDEX idx_emergency_alerts_acknowledged 
  ON emergency_alerts(is_acknowledged);
```

### Table: `display_screens` (Display Monitoring)
```sql
CREATE TABLE IF NOT EXISTS display_screens (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  
  -- Device identification
  device_name           TEXT NOT NULL,      -- "Hallway Display", "Main Hall", etc.
  device_key            TEXT NOT NULL UNIQUE,  -- Unique token for device auth
  
  -- Network info
  device_ip             TEXT,
  location              TEXT,               -- "Main Hallway", "Cafeteria", etc.
  
  -- Status tracking
  is_active             INTEGER DEFAULT 1,
  last_seen             DATETIME,
  
  -- Metrics
  client_count          INTEGER DEFAULT 0,  -- Connected WebSocket clients
  total_views           INTEGER DEFAULT 0,
  error_count           INTEGER DEFAULT 0,
  last_error            TEXT,
  
  -- Connection info
  connection_status     TEXT DEFAULT 'disconnected',  -- 'connected', 'disconnected'
  uptime_seconds        INTEGER DEFAULT 0,
  
  -- Timestamps
  created_at            DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at            DATETIME DEFAULT CURRENT_TIMESTAMP,
  
  UNIQUE(device_key)
);

CREATE INDEX idx_display_screens_active 
  ON display_screens(is_active);
Create INDEX idx_display_screens_last_seen 
  ON display_screens(last_seen DESC);
```

### Table: `analytics_views` (View Tracking)
```sql
CREATE TABLE IF NOT EXISTS analytics_views (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  
  -- References
  announcement_id       INTEGER NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  display_screen_id     INTEGER REFERENCES display_screens(id) ON DELETE SET NULL,
  
  -- View metrics
  viewed_at             DATETIME DEFAULT CURRENT_TIMESTAMP,
  duration_seconds      INTEGER DEFAULT 0,
  
  -- Viewer info (optional)
  viewer_ip             TEXT,
  user_agent            TEXT,
  
  -- Engagement
  was_clicked           INTEGER DEFAULT 0,
  was_shared            INTEGER DEFAULT 0
);

CREATE INDEX idx_analytics_views_announcement 
  ON analytics_views(announcement_id);
CREATE INDEX idx_analytics_views_display 
  ON analytics_views(display_screen_id);
CREATE INDEX idx_analytics_views_date 
  ON analytics_views(viewed_at DESC);
```

### Table: `ai_usage_log` (AI Cost Tracking)
```sql
CREATE TABLE IF NOT EXISTS ai_usage_log (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  
  -- Reference
  admin_id              INTEGER NOT NULL REFERENCES admins(id),
  
  -- Operation details
  feature_type          TEXT NOT NULL,      -- 'summarization', 'translation', 'tts', 'categorization'
  ai_model              TEXT NOT NULL,      -- 'claude-3-sonnet', 'elevenlabs-v1', etc.
  operation_type        TEXT,               -- 'summarize', 'translate', 'generate_audio', 'categorize'
  
  -- Resource usage
  input_tokens          INTEGER DEFAULT 0,
  output_tokens         INTEGER DEFAULT 0,
  total_tokens          INTEGER DEFAULT 0,
  
  -- Cost
  cost_usd              REAL DEFAULT 0.0,
  
  -- Metadata
  status                TEXT DEFAULT 'success',  -- 'success', 'failed', 'partial'
  error_message         TEXT,
  
  -- Timestamps
  created_at            DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_ai_usage_log_admin 
  ON ai_usage_log(admin_id);
CREATE INDEX idx_ai_usage_log_feature 
  ON ai_usage_log(feature_type);
CREATE INDEX idx_ai_usage_log_date 
  ON ai_usage_log(created_at DESC);
```

---

## 4. COMPLETE SQL SCHEMA FILE

See: `backend/database/schema.sql` (generated in next step)

---

## 5. SUMMARY OF CHANGES

### Existing Tables - Changes:
| Table | Changes |
|-------|---------|
| `announcements` | +ai_category, +is_emergency |
| `voice_clips` | +is_tts |
| `admins` | No changes |
| `schedules` | No changes |

### New Tables Created:
| Table | Purpose | Records |
|-------|---------|---------|
| `announcement_summaries` | AI summaries per language | ✓ |
| `announcement_translations` | AI translations per language | ✓ |
| `announcement_audio` | TTS audio files per language | ✓ |
| `category_suggestions` | AI category suggestions | ✓ |
| `qr_codes` | QR code metadata | ✓ |
| `emergency_alerts` | Emergency announcements | ✓ |
| `display_screens` | Display device monitoring | ✓ |
| `analytics_views` | View tracking | ✓ |
| `ai_usage_log` | AI cost tracking | ✓ |

### Indexing Strategy:
- Foreign keys indexed for JOIN performance
- Status columns indexed (active, is_emergency, connection_status)
- Date columns indexed for time-range queries
- Unique constraints on combinations (announcement+language)

### Normalization Level: **3NF**
- No transitive dependencies
- All non-key attributes functionally dependent on primary key
- Separate tables for each AI feature (maintainable, scalable)

