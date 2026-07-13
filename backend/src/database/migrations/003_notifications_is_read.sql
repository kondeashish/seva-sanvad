-- ============================================================================
-- Migration 003: add is_read to notifications
-- ----------------------------------------------------------------------------
-- The notification service and UI use a boolean is_read flag, but the table
-- only had status/read_at. Add the column and backfill. Idempotent.
-- ============================================================================

ALTER TABLE notifications ADD COLUMN IF NOT EXISTS is_read BOOLEAN DEFAULT false;

UPDATE notifications
SET is_read = true
WHERE is_read = false AND (status = 'read' OR read_at IS NOT NULL);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON notifications(user_id) WHERE is_read = false;
