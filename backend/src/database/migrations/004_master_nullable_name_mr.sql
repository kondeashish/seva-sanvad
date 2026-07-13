-- Migration 004: Relax name_mr on master tables
-- Marathi names for districts/talukas/villages are now derived at runtime via the
-- EN->MR UI toggle instead of being stored, so the admin Master Data forms collect
-- English names only. Drop the NOT NULL constraint so English-only inserts succeed.
-- Idempotent: DROP NOT NULL is a no-op if already nullable.

ALTER TABLE districts ALTER COLUMN name_mr DROP NOT NULL;
ALTER TABLE talukas   ALTER COLUMN name_mr DROP NOT NULL;
ALTER TABLE villages  ALTER COLUMN name_mr DROP NOT NULL;
