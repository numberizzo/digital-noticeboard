# Database Migration Guide

## Overview

This guide explains how to migrate the EduBoard database from v1.0 to v2.0 with AI features support.

**Current Version:** v1.0 (4 tables)  
**Target Version:** v2.0 (13 tables + views)  
**Migration Type:** Non-breaking (data preserved)

---

## Pre-Migration Checklist

- [ ] Backup current database: `eduboard.db`
- [ ] Stop the server
- [ ] Verify all connections are closed
- [ ] Review the schema changes (in DATABASE_REDESIGN.md)
- [ ] Estimated downtime: 30 seconds - 2 minutes

---

## Migration Methods

### Method 1: Automatic Migration (Recommended)

**When:** First server start after code update

**How:**
1. Update `backend/database/db.js` to run migrations automatically
2. Start server: `npm start`
3. Server will:
   - Detect new schema version
   - Run migration scripts in order
   - Verify table creation
   - Log migration status

**Risk:** Low - Automatic rollback on failure

---

### Method 2: Manual Migration (CLI)

**Step 1: Stop the server**
```bash
# Kill running server
Ctrl+C
```

**Step 2: Backup database**
```bash
# Windows
copy "backend/database/eduboard.db" "backend/database/eduboard.db.backup.2026-06-01"

# Linux/Mac
cp backend/database/eduboard.db backend/database/eduboard.db.backup.2026-06-01
```

**Step 3: Run migration script**
```bash
# Using sqlite3 CLI (if installed)
sqlite3 backend/database/eduboard.db < backend/database/migrations/001_add_ai_features.sql

# Or using Node.js
node -e "
  const sqlite3 = require('sqlite3');
  const fs = require('fs');
  const db = new sqlite3.Database('./backend/database/eduboard.db');
  const sql = fs.readFileSync('./backend/database/migrations/001_add_ai_features.sql', 'utf8');
  db.exec(sql, (err) => {
    if (err) console.error('Migration failed:', err);
    else console.log('Migration successful!');
    db.close();
  });
"
```

**Step 4: Verify migration**
```bash
# Check new tables exist
sqlite3 backend/database/eduboard.db ".tables"

# Expected output should include:
# - announcement_summaries
# - announcement_translations
# - announcement_audio
# - category_suggestions
# - qr_codes
# - emergency_alerts
# - display_screens
# - analytics_views
# - ai_usage_log
```

**Step 5: Restart server**
```bash
npm start
```

---

### Method 3: Docker/Containerized

If running in Docker, mount the migration script:

```bash
docker exec eduboard-db sqlite3 /db/eduboard.db < migrations/001_add_ai_features.sql
```

---

## Verification After Migration

### 1. Check Database Integrity

```sql
-- Verify all tables created
SELECT name FROM sqlite_master WHERE type='table';

-- Should include all 13 tables (4 original + 9 new)
```

### 2. Verify Foreign Keys Work

```sql
-- Test foreign key constraints
PRAGMA foreign_keys = ON;
PRAGMA foreign_key_list(announcements);
```

### 3. Verify Data Preserved

```sql
-- Check original data intact
SELECT COUNT(*) FROM admins;
SELECT COUNT(*) FROM announcements;
SELECT COUNT(*) FROM voice_clips;
SELECT COUNT(*) FROM schedules;

-- Compare with pre-migration counts
```

### 4. Test New Columns

```sql
-- Check new columns exist in announcements
PRAGMA table_info(announcements);

-- Look for: ai_category, is_emergency
```

### 5. Verify Indexes Created

```sql
-- List all indexes
SELECT name FROM sqlite_master WHERE type='index';

-- Should include ~20+ new indexes
```

---

## Data Compatibility

### What's Preserved:
✅ All admin accounts  
✅ All announcements (with media)  
✅ All voice clips  
✅ All schedules  
✅ All user data and relationships  
✅ Created_at / updated_at timestamps  

### What's New:
✨ AI features (summaries, translations, TTS)  
✨ Emergency alerts system  
✨ Display screen monitoring  
✨ Analytics tracking  
✨ QR code support  

### What Changed:
⚠️ 2 new nullable columns in announcements table  
⚠️ 1 new nullable column in voice_clips table  
⚠️ No breaking changes to existing queries  

---

## Rollback Procedure

**ONLY if something goes wrong:**

### Option 1: Quick Restore

```bash
# Restore from backup (you made one, right?)
copy "backend/database/eduboard.db.backup.2026-06-01" "backend/database/eduboard.db"
```

### Option 2: Run Rollback Script

```bash
# Note: Rollback removes new tables but preserves old data
sqlite3 backend/database/eduboard.db < backend/database/migrations/999_rollback_ai_features.sql
```

### Option 3: Manual Rollback

If neither works:

1. Delete `eduboard.db`, `eduboard.db-shm`, `eduboard.db-wal`
2. Restore from backup
3. Restart server

---

## Troubleshooting

### Issue: "Disk I/O error"

**Cause:** Database locked by another process  
**Solution:**
1. Stop server
2. Close any SQLite clients
3. Wait 30 seconds
4. Try again

### Issue: "Foreign key constraint failed"

**Cause:** Data integrity issue  
**Solution:**
1. Verify backup
2. Run with `PRAGMA foreign_keys = OFF` (temporary)
3. Contact support

### Issue: "Table already exists"

**Cause:** Partial migration or previous run  
**Solution:**
1. Check backup
2. Rollback and try again
3. Check for leftover `.db-shm` or `.db-wal` files

### Issue: "Out of disk space"

**Cause:** Large database + migration overhead  
**Solution:**
1. Clean up old uploads
2. Ensure 500MB+ free space
3. Try migration on different drive

---

## Performance Impact

| Metric | Impact | Notes |
|--------|--------|-------|
| Database file size | +5-10MB | Depends on schema complexity |
| Startup time | +500ms-1s | One-time, creating indexes |
| Query performance | Neutral | New indexes actually improve some queries |
| Memory usage | +10-20MB | Additional table definitions |
| Backup size | +5-10MB | Same ratio as DB size increase |

---

## Migration Timeline

```
T-5min:  Backup database
T-0min:  Stop server
T+0min:  Run migration script (~30-60 seconds)
T+1min:  Verify migration
T+2min:  Restart server
T+2min:  Warmup period (1-2 minutes)
T+4min:  System ready
```

---

## Support & Recovery

### Before Migration:
- [ ] Backup made and verified
- [ ] Schema documentation reviewed
- [ ] Test environment updated first

### After Migration:
- [ ] All new tables visible
- [ ] Old data intact
- [ ] Server starts without errors
- [ ] Admin dashboard works

### Emergency Contact:
If migration fails:
1. Restore from backup
2. Check logs in `backend/database/db.js`
3. Report issue with migration script and logs

---

## Next Steps After Migration

1. **Enable AI Features** (Optional)
   - Add `ANTHROPIC_API_KEY` to `.env`
   - Restart server
   - Features now available in dashboard

2. **Test New Features**
   - Create announcement with AI summary
   - Test translation
   - Generate TTS audio
   - Check display monitoring

3. **Monitor Performance**
   - Check query performance
   - Monitor disk usage
   - Review analytics logs

---

## SQL Commands Reference

```bash
# Open database
sqlite3 backend/database/eduboard.db

# View schema
.schema

# List tables
.tables

# Count records
SELECT COUNT(*) FROM announcements;
SELECT COUNT(*) FROM announcement_summaries;

# View indexes
.indices

# Exit
.exit
```

---

## Additional Resources

- Schema diagrams: `DATABASE_REDESIGN.md`
- Implementation plan: `IMPLEMENTATION_ANALYSIS.md`
- API documentation: `backend/routes/` (to be updated)

