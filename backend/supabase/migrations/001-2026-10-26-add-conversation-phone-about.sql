-- CHA-126 — Contact Info page
-- Add the two display-only contact fields the Contact Info screen reads.
-- Additive and reversible: both columns are nullable, existing rows and the
-- messages table are untouched. Mirrors the conversations create in schema.sql.

alter table conversations
  add column if not exists phone text,
  add column if not exists about text;

-- Rollback:
--   alter table conversations drop column if exists about;
--   alter table conversations drop column if exists phone;
