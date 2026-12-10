-- Safe migration: backup, detect, deduplicate `users` rows, then add unique constraint on `id`
-- IMPORTANT: Review the outputs BEFORE running on production. Run on a staging copy first.

-- 0) Run these steps in psql or Supabase SQL editor as a single transaction.
BEGIN;

-- 1) Create a timestamped backup of `users` table
CREATE TABLE IF NOT EXISTS users_backup AS
  TABLE users;

-- 2) Preview duplicate ids (do NOT delete yet). Run this and review results.
--    This shows which user ids have >1 rows.
SELECT id, count(*) AS cnt
FROM users
GROUP BY id
HAVING count(*) > 1
ORDER BY cnt DESC;

-- 3) Optional: Inspect duplicate rows for a particular id (replace 'the-id' with actual id)
-- SELECT * FROM users WHERE id = 'the-id' ORDER BY updated_at DESC NULLS LAST;

-- 4) Deduplicate rows, keeping the most recently updated (prefer `updated_at`, fallback to `created_at`, then arbitrary)
--    This deletes duplicate rows and keeps the single newest row per id.
WITH ranked AS (
  SELECT ctid, id,
    row_number() OVER (
      PARTITION BY id
      ORDER BY coalesce(updated_at, created_at, now()) DESC
    ) AS rn
  FROM users
)
DELETE FROM users u
USING ranked r
WHERE u.ctid = r.ctid
  AND r.rn > 1;

-- 5) Verify duplicates cleaned
SELECT id, count(*) AS cnt FROM users GROUP BY id HAVING count(*) > 1;

-- 6) (Optional) If you use a separate auth table linking to `users.id`, ensure no FK issues.
--    If foreign keys reference deleted rows, you should resolve them before step 4.

-- 7) Add a unique constraint on `id` to prevent future duplicates.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'users'::regclass
      AND conname = 'users_id_unique'
  ) THEN
    ALTER TABLE users ADD CONSTRAINT users_id_unique UNIQUE (id);
  END IF;
END$$;

COMMIT;

-- Notes & rollback
-- If anything looks wrong after the DELETE step, you can restore from the backup created earlier:
-- TRUNCATE users;
-- INSERT INTO users SELECT * FROM users_backup;
-- Then drop the backup table if desired.

-- Recommended follow-ups
-- 1) Ensure `users.id` is the primary key in your auth system. If you expect `id` to be PK, consider making it the PRIMARY KEY instead of only UNIQUE:
-- ALTER TABLE users ADD PRIMARY KEY (id);
-- 2) Audit code to always use `maybeSingle()` or equivalent when reading user rows and write-upsert flows that enforce uniqueness.
-- 3) Run tests on staging and verify user logins, profile pages, and order flows.
