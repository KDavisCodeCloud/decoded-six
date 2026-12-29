-- 046: Google standing fix (Kelvin, 2026-12-29)
--
-- GSC: 172 "Crawled, currently not indexed" vs 64 indexed, impressions near
-- zero since Dec 14. This migration carries the database half of the fix.
--
-- 1. Release queue. HITL approval no longer publishes on the spot. A NEW
--    article goes to status 'scheduled' with a scheduled_publish_at slot; the
--    release job (/api/release-queue/run, ticked by the Railway ops scheduler)
--    publishes at most 5 per day, spread across the day. Big same-day batches
--    (23 guides on Nov 23) look like what spam updates target.
--
-- 2. Dates. Root cause of the Dec 13 re-dating: the review route set
--    published_at = now() on EVERY approve, including the re-approval of an
--    already-live article (the stash bag guide, after patch watch's update
--    agent pulled it to needs_revision on Dec 8 -- it was offline Dec 8-13 and
--    came back as "published Dec 13"). first_published_at records the real
--    first go-live and never changes; published_at can't change once it is
--    set; real edits move date_modified only. A statement that changes
--    date_modified on more than 10 rows is logged for review.
--
-- 3. noindex. Per-article robots noindex (pre-launch archive pages, pages
--    under their word floor) without unpublishing them.
--
-- 4. article_revisions. Content changes to a LIVE article are staged here and
--    reviewed in HITL; the live page keeps serving until the revision is
--    approved (the update agent used to drop the article to needs_revision,
--    which 404'd it for the whole review window).

-- ── articles ────────────────────────────────────────────────────────────────
ALTER TABLE articles DROP CONSTRAINT IF EXISTS articles_status_check;
ALTER TABLE articles ADD CONSTRAINT articles_status_check CHECK (status = ANY (ARRAY[
  'draft', 'published', 'archived', 'pending_review', 'needs_revision', 'revision_in_progress', 'scheduled'
]));
ALTER TABLE articles ADD COLUMN IF NOT EXISTS scheduled_publish_at timestamptz;
ALTER TABLE articles ADD COLUMN IF NOT EXISTS first_published_at timestamptz;
ALTER TABLE articles ADD COLUMN IF NOT EXISTS noindex boolean NOT NULL DEFAULT false;
ALTER TABLE articles ADD COLUMN IF NOT EXISTS noindex_reason text;
CREATE INDEX IF NOT EXISTS articles_scheduled_idx ON articles (scheduled_publish_at) WHERE status = 'scheduled';
ALTER TABLE articles ENABLE ROW LEVEL SECURITY;

-- Date restoration: the stash bag guide first went live 2026-12-07 00:40:21
-- (audit_log article_approved); its Dec 13 approval was a re-approval of the
-- patch-watch update block, i.e. a real content edit.
UPDATE articles
   SET published_at = '2026-12-07T00:40:21+00:00',
       date_modified = '2026-12-13T03:39:37+00:00'
 WHERE slug = 'gta-6-stash-bag-money-glitch'
   AND published_at >= '2026-12-13' AND published_at < '2026-12-14';

-- Every live article's first go-live = its (now correct) published_at.
UPDATE articles SET first_published_at = published_at
 WHERE status = 'published' AND first_published_at IS NULL AND published_at IS NOT NULL;

-- ── date guards ─────────────────────────────────────────────────────────────
-- Escape hatch for a deliberate, reviewed correction:
--   SET LOCAL decodedsix.allow_redate = 'on';  (inside the same transaction)
CREATE OR REPLACE FUNCTION articles_guard_dates() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF coalesce(current_setting('decodedsix.allow_redate', true), '') = 'on' THEN
    RETURN NEW;
  END IF;
  IF OLD.first_published_at IS NOT NULL
     AND NEW.first_published_at IS DISTINCT FROM OLD.first_published_at THEN
    RAISE EXCEPTION 'first_published_at is immutable once set (article %)', OLD.slug;
  END IF;
  IF OLD.first_published_at IS NOT NULL
     AND NEW.published_at IS DISTINCT FROM OLD.published_at THEN
    RAISE EXCEPTION 'published_at cannot change after first publish (article %) -- real edits set date_modified', OLD.slug;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS articles_guard_dates ON articles;
CREATE TRIGGER articles_guard_dates BEFORE UPDATE ON articles
  FOR EACH ROW EXECUTE FUNCTION articles_guard_dates();

CREATE OR REPLACE FUNCTION articles_bulk_date_watch() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE n_pub int; n_mod int;
BEGIN
  SELECT count(*) INTO n_pub FROM new_rows n JOIN old_rows o ON o.id = n.id
   WHERE n.published_at IS DISTINCT FROM o.published_at AND o.published_at IS NOT NULL
     AND o.status IN ('published', 'scheduled');
  IF n_pub > 1 AND coalesce(current_setting('decodedsix.allow_redate', true), '') <> 'on' THEN
    RAISE EXCEPTION 'bulk published_at write blocked: % live rows in one statement', n_pub;
  END IF;
  SELECT count(*) INTO n_mod FROM new_rows n JOIN old_rows o ON o.id = n.id
   WHERE n.date_modified IS DISTINCT FROM o.date_modified;
  IF n_mod > 10 THEN
    INSERT INTO audit_log (agent_id, action, result, error)
    VALUES ('db-guard', 'bulk_date_modified_review', 'flagged',
            format('%s articles had date_modified changed in one statement -- check it was a real content edit', n_mod));
    INSERT INTO map_alerts (kind, severity, ref, title, detail)
    VALUES ('bulk_date_modified', 'warning', 'articles|' || now()::text,
            format('%s articles re-dated in one statement -- review', n_mod),
            jsonb_build_object('rows', n_mod, 'how_to_fix',
              'dateModified must move only on real content edits. If this was a mechanical fix, restore the previous date_modified values.'));
  END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS articles_bulk_date_watch ON articles;
CREATE TRIGGER articles_bulk_date_watch AFTER UPDATE ON articles
  REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION articles_bulk_date_watch();

-- ── article_revisions ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS article_revisions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id    text NOT NULL DEFAULT 'decodedsix',
  article_id    uuid NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  kind          text NOT NULL CHECK (kind IN ('rewrite', 'update', 'prelaunch_rewrite')),
  reason        text NOT NULL,
  title         text,
  excerpt       text,
  content       text NOT NULL,
  faq_pairs     jsonb,
  word_count    integer,
  lint_before   jsonb NOT NULL DEFAULT '{}',
  lint_after    jsonb NOT NULL DEFAULT '{}',
  status        text NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'approved', 'rejected', 'superseded')),
  created_by    text NOT NULL DEFAULT 'dsx-ca1',
  created_at    timestamptz NOT NULL DEFAULT now(),
  reviewed_at   timestamptz,
  reviewer      text,
  review_notes  text
);
ALTER TABLE article_revisions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS article_revisions_service_role ON article_revisions;
CREATE POLICY article_revisions_service_role ON article_revisions FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS article_revisions_authenticated_read ON article_revisions;
CREATE POLICY article_revisions_authenticated_read ON article_revisions FOR SELECT TO authenticated USING (true);
CREATE INDEX IF NOT EXISTS article_revisions_pending_idx ON article_revisions (article_id) WHERE status = 'pending';
CREATE UNIQUE INDEX IF NOT EXISTS article_revisions_one_pending ON article_revisions (article_id, kind) WHERE status = 'pending';
