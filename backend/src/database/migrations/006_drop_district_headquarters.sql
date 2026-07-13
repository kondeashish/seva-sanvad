-- Remove headquarters column from districts table
ALTER TABLE districts DROP COLUMN IF EXISTS headquarters;
