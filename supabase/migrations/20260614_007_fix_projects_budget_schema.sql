-- Fix schema mismatch: add missing projects/bid_history/capability columns
-- Run in Supabase SQL Editor, then schema cache reloads automatically

-- ── PROJECTS: core columns (safe if table already exists with partial schema) ──
ALTER TABLE projects
  ADD COLUMN IF NOT EXISTS client TEXT DEFAULT 'Unknown Client',
  ADD COLUMN IF NOT EXISTS budget_min DECIMAL(15,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS budget_max DECIMAL(15,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS compliance_score DECIMAL(5,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS win_probability DECIMAL(5,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS name TEXT,
  ADD COLUMN IF NOT EXISTS file_path TEXT,
  ADD COLUMN IF NOT EXISTS file_size BIGINT,
  ADD COLUMN IF NOT EXISTS file_type TEXT,
  ADD COLUMN IF NOT EXISTS extracted_text TEXT,
  ADD COLUMN IF NOT EXISTS ai_analysis JSONB DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS uploaded_at TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS reference TEXT,
  ADD COLUMN IF NOT EXISTS issue_date DATE,
  ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'USD';

-- Backfill NOT NULL constraints safely
UPDATE projects SET client = COALESCE(client, 'Unknown Client') WHERE client IS NULL;
UPDATE projects SET budget_min = COALESCE(budget_min, 0) WHERE budget_min IS NULL;
UPDATE projects SET budget_max = COALESCE(budget_max, 0) WHERE budget_max IS NULL;
UPDATE projects SET status = COALESCE(status, 'draft') WHERE status IS NULL;

ALTER TABLE projects DROP CONSTRAINT IF EXISTS projects_status_check;
ALTER TABLE projects ADD CONSTRAINT projects_status_check
  CHECK (status IN ('draft','analyzing','ready','submitted','won','lost','processing','complete'));

-- ── BID_HISTORY: add standard columns if table exists with empty/wrong schema ──
ALTER TABLE bid_history
  ADD COLUMN IF NOT EXISTS id UUID DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS project_id UUID,
  ADD COLUMN IF NOT EXISTS month TEXT DEFAULT 'Jan',
  ADD COLUMN IF NOT EXISTS year INTEGER DEFAULT 2026,
  ADD COLUMN IF NOT EXISTS bid_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS win_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS win_rate DECIMAL(5,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_value DECIMAL(15,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS category TEXT,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();

-- ── CAPABILITY_LIBRARY ──
ALTER TABLE capability_library
  ADD COLUMN IF NOT EXISTS id UUID DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS requirement_id UUID,
  ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'project',
  ADD COLUMN IF NOT EXISTS title TEXT DEFAULT 'Untitled Capability',
  ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS relevance_score DECIMAL(5,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS details JSONB DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS domain TEXT,
  ADD COLUMN IF NOT EXISTS client_type TEXT,
  ADD COLUMN IF NOT EXISTS certification_type TEXT,
  ADD COLUMN IF NOT EXISTS project_summary TEXT,
  ADD COLUMN IF NOT EXISTS keywords TEXT[],
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- ── REQUIREMENTS ──
ALTER TABLE requirements
  ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'General',
  ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS mandatory BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS evidence TEXT,
  ADD COLUMN IF NOT EXISTS notes TEXT;

-- ── Anon write policies (upload without login) ──
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'projects' AND policyname = 'anon_insert_projects') THEN
    CREATE POLICY "anon_insert_projects" ON projects FOR INSERT TO anon, authenticated WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'projects' AND policyname = 'anon_update_projects') THEN
    CREATE POLICY "anon_update_projects" ON projects FOR UPDATE TO anon, authenticated USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'projects' AND policyname = 'anon_select_projects') THEN
    CREATE POLICY "anon_select_projects" ON projects FOR SELECT TO anon, authenticated USING (true);
  END IF;
END $$;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';

SELECT 'Migration 007 applied — budget_max and dashboard columns added' AS result;
