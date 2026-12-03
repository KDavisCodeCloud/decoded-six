-- 045: patch-sensitive articles + game patch log (Kelvin, Batch 2, 2026-12-02)
--
-- Glitch guides (first: the stash bag money glitch) go stale the moment a
-- title update ships. Articles flagged patch_sensitive are watched by
-- src/agents/content/patch_watch.py: when a GTA 6 patch version not seen
-- before shows up in Rockstar's notes or the discovery feeds, each flagged
-- article gets an update-agent revision (run_update_agent), which drops a
-- published article to needs_revision so it re-enters HITL. Nothing
-- publishes without approval.
--
--   articles.patch_sensitive        watch this article for game patches
--   articles.patch_checked_version  newest patch version already queued for it
--   articles.patch_checked_at       when that revision was queued
--   game_patches                    one row per patch version seen

ALTER TABLE articles ADD COLUMN IF NOT EXISTS patch_sensitive boolean NOT NULL DEFAULT false;
ALTER TABLE articles ADD COLUMN IF NOT EXISTS patch_checked_version text;
ALTER TABLE articles ADD COLUMN IF NOT EXISTS patch_checked_at timestamptz;
CREATE INDEX IF NOT EXISTS articles_patch_sensitive_idx ON articles (patch_sensitive) WHERE patch_sensitive;
ALTER TABLE articles ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS game_patches (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id     text NOT NULL DEFAULT 'gta-hub',
  version        text NOT NULL,              -- canonical, e.g. '1.3' for 01.003.000 / 1.003
  raw_versions   jsonb NOT NULL DEFAULT '[]', -- spellings seen ('01.003.000', '1.0.3.0')
  source_urls    jsonb NOT NULL DEFAULT '[]',
  first_seen_at  timestamptz NOT NULL DEFAULT now(),
  articles_queued jsonb NOT NULL DEFAULT '[]',
  UNIQUE (product_id, version)
);
ALTER TABLE game_patches ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS game_patches_service_role ON game_patches;
CREATE POLICY game_patches_service_role ON game_patches FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Patches already out when this shipped (news headlines 2026-11-23 and
-- 2026-11-30): seeded so the first run doesn't treat them as new.
INSERT INTO game_patches (version, raw_versions) VALUES
  ('1.2.2', '["01.002.002"]'), ('1.3', '["01.003.000", "1.0.3.0"]')
ON CONFLICT (product_id, version) DO NOTHING;
