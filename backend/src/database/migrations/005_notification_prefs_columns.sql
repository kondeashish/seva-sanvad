-- ============================================================================
-- Migration 005: add missing columns to notification_preferences
-- ----------------------------------------------------------------------------
-- The DB schema only had 5 type-preference columns but the UI exposes
-- reminders and assignments toggles. Add those two. Idempotent.
-- ============================================================================

ALTER TABLE notification_preferences
  ADD COLUMN IF NOT EXISTS reminder_notifications    BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS assignment_notifications  BOOLEAN DEFAULT true;
