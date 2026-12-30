-- 047: staged revisions can carry a replacement Sources list (2026-12-29).
-- A rewritten page (where-to-buy guide, post-launch expansions) needs its
-- sources replaced with the ones the new body was written from; approving
-- the revision applies them with the content. NULL = keep the live sources.
ALTER TABLE article_revisions ADD COLUMN IF NOT EXISTS sources jsonb;
