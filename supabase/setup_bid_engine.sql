-- Run this in Supabase SQL Editor if upload/storage fails
-- File: supabase/setup_bid_engine.sql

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

ALTER TABLE projects DROP CONSTRAINT IF EXISTS projects_status_check;
ALTER TABLE projects ADD CONSTRAINT projects_status_check
  CHECK (status IN ('draft', 'analyzing', 'ready', 'submitted', 'won', 'lost', 'processing', 'complete'));

ALTER TABLE proposals
  ADD COLUMN IF NOT EXISTS executive_summary TEXT,
  ADD COLUMN IF NOT EXISTS technical_response TEXT,
  ADD COLUMN IF NOT EXISTS project_methodology TEXT,
  ADD COLUMN IF NOT EXISTS relevant_experience TEXT,
  ADD COLUMN IF NOT EXISTS compliance_statement TEXT,
  ADD COLUMN IF NOT EXISTS risk_management_plan TEXT,
  ADD COLUMN IF NOT EXISTS implementation_strategy TEXT,
  ADD COLUMN IF NOT EXISTS project_timeline TEXT,
  ADD COLUMN IF NOT EXISTS conclusion TEXT,
  ADD COLUMN IF NOT EXISTS ai_insights JSONB DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS capability_match_stats JSONB DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS capability_match_results JSONB DEFAULT '[]';

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('tenders', 'tenders', false, 52428800,
  ARRAY['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword'])
ON CONFLICT (id) DO NOTHING;

DO $$ BEGIN
  CREATE POLICY "anon_upload_tenders" ON storage.objects FOR INSERT TO anon, authenticated WITH CHECK (bucket_id = 'tenders');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "anon_read_tenders" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'tenders');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN CREATE POLICY "anon_insert_projects" ON projects FOR INSERT TO anon WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "anon_update_projects" ON projects FOR UPDATE TO anon USING (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "anon_insert_requirements" ON requirements FOR INSERT TO anon WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "anon_insert_tender_requirements" ON tender_requirements FOR INSERT TO anon WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "anon_insert_proposals" ON proposals FOR INSERT TO anon WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "anon_update_proposals" ON proposals FOR UPDATE TO anon USING (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
