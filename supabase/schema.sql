-- Quizlet Free MVP schema
-- Run in Supabase SQL Editor or via Supabase CLI

-- Enable UUID extension if not already
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Sets (imported study sets)
CREATE TABLE sets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_by TEXT NOT NULL,
  title TEXT,
  description TEXT,
  source_url TEXT,
  test_distractor_map JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Cards belonging to a set
CREATE TABLE cards (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  set_id UUID NOT NULL REFERENCES sets(id) ON DELETE CASCADE,
  term_html TEXT,
  definition_html TEXT,
  term_text TEXT,
  definition_text TEXT,
  image_urls JSONB DEFAULT '[]'::jsonb,
  card_index INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_cards_set_id_card_index ON cards(set_id, card_index);

-- User bookmarks (flat list)
CREATE TABLE bookmarks (
  user_id TEXT NOT NULL,
  set_id UUID NOT NULL REFERENCES sets(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, set_id)
);

CREATE INDEX idx_bookmarks_user_id ON bookmarks(user_id);

-- Per-user per-card progress for Learn mode
CREATE TABLE card_progress (
  user_id TEXT NOT NULL,
  card_id UUID NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  confidence REAL NOT NULL DEFAULT 0.2,
  times_seen INT NOT NULL DEFAULT 0,
  times_correct INT NOT NULL DEFAULT 0,
  times_wrong INT NOT NULL DEFAULT 0,
  last_reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, card_id)
);

CREATE INDEX idx_card_progress_user_id ON card_progress(user_id);

-- Trigger to keep updated_at in sync
CREATE OR REPLACE FUNCTION update_card_progress_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_card_progress_updated_at
  BEFORE UPDATE ON card_progress
  FOR EACH ROW
  EXECUTE FUNCTION update_card_progress_updated_at();

-- Optional: simple search (MVP uses ILIKE; this supports future tsvector)
-- CREATE INDEX idx_sets_title_trgm ON sets USING gin(title gin_trgm_ops);  -- requires pg_trgm
-- For MVP, application uses ILIKE on title/description and cards term_text/definition_text.

-- Row Level Security
ALTER TABLE sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE card_progress ENABLE ROW LEVEL SECURITY;

-- RLS: App uses service_role in API routes (bypasses RLS). These policies document intent
-- and protect if anon/authenticated key is used (e.g. with Clerk JWT custom integration).
-- sets/cards: readable by all; only creator can delete. bookmarks/card_progress: owner-only.
CREATE POLICY sets_select_policy ON sets FOR SELECT USING (true);
CREATE POLICY sets_insert_policy ON sets FOR INSERT WITH CHECK (true);
CREATE POLICY sets_delete_policy ON sets FOR DELETE USING (created_by = coalesce(auth.jwt() ->> 'sub', ''));

CREATE POLICY cards_select_policy ON cards FOR SELECT USING (true);
CREATE POLICY cards_insert_policy ON cards FOR INSERT WITH CHECK (true);
CREATE POLICY cards_delete_policy ON cards FOR DELETE USING (
  EXISTS (SELECT 1 FROM sets s WHERE s.id = cards.set_id AND s.created_by = coalesce(auth.jwt() ->> 'sub', ''))
);

CREATE POLICY bookmarks_all_policy ON bookmarks FOR ALL USING (user_id = coalesce(auth.jwt() ->> 'sub', ''))
  WITH CHECK (user_id = coalesce(auth.jwt() ->> 'sub', ''));

CREATE POLICY card_progress_all_policy ON card_progress FOR ALL USING (user_id = coalesce(auth.jwt() ->> 'sub', ''))
  WITH CHECK (user_id = coalesce(auth.jwt() ->> 'sub', ''));
