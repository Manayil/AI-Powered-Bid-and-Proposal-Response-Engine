-- ============================================================
-- Migration 006: Full Automation Schema
-- ProposalAI – compliance_matrix, win_probability_scores,
-- anon policies, storage bucket safety
-- Run this entire script in Supabase SQL Editor
-- ============================================================

-- 1. compliance_matrix table
CREATE TABLE IF NOT EXISTS compliance_matrix (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  requirement_id TEXT,
  requirement_text TEXT NOT NULL,
  category TEXT,
  mandatory BOOLEAN DEFAULT false,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pass', 'partial', 'fail', 'pending')),
  evidence TEXT,
  gap_analysis TEXT,
  match_percentage DECIMAL(5,2) DEFAULT 0,
  confidence_score DECIMAL(5,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE compliance_matrix ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'compliance_matrix' AND policyname = 'public_select_compliance_matrix'
  ) THEN
    CREATE POLICY "public_select_compliance_matrix" ON compliance_matrix
      FOR SELECT TO anon, authenticated USING (true);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'compliance_matrix' AND policyname = 'anon_insert_compliance_matrix'
  ) THEN
    CREATE POLICY "anon_insert_compliance_matrix" ON compliance_matrix
      FOR INSERT TO anon, authenticated WITH CHECK (true);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'compliance_matrix' AND policyname = 'anon_update_compliance_matrix'
  ) THEN
    CREATE POLICY "anon_update_compliance_matrix" ON compliance_matrix
      FOR UPDATE TO anon, authenticated USING (true);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'compliance_matrix' AND policyname = 'anon_delete_compliance_matrix'
  ) THEN
    CREATE POLICY "anon_delete_compliance_matrix" ON compliance_matrix
      FOR DELETE TO anon, authenticated USING (true);
  END IF;
END $$;

-- 2. win_probability_scores table
CREATE TABLE IF NOT EXISTS win_probability_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  final_score DECIMAL(5,2) NOT NULL DEFAULT 0,
  recommendation TEXT NOT NULL DEFAULT 'CONDITIONAL'
    CHECK (recommendation IN ('GO', 'NO_GO', 'CONDITIONAL')),
  compliance_score DECIMAL(5,2) DEFAULT 0,
  coverage_score DECIMAL(5,2) DEFAULT 0,
  mandatory_compliance DECIMAL(5,2) DEFAULT 0,
  gap_count INTEGER DEFAULT 0,
  total_requirements INTEGER DEFAULT 0,
  historical_win_rate DECIMAL(5,2) DEFAULT 50,
  budget_alignment DECIMAL(5,2) DEFAULT 50,
  factors JSONB DEFAULT '{}',
  strengths JSONB DEFAULT '[]',
  weaknesses JSONB DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE win_probability_scores ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'win_probability_scores' AND policyname = 'public_select_win_scores'
  ) THEN
    CREATE POLICY "public_select_win_scores" ON win_probability_scores
      FOR SELECT TO anon, authenticated USING (true);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'win_probability_scores' AND policyname = 'anon_insert_win_scores'
  ) THEN
    CREATE POLICY "anon_insert_win_scores" ON win_probability_scores
      FOR INSERT TO anon, authenticated WITH CHECK (true);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'win_probability_scores' AND policyname = 'anon_update_win_scores'
  ) THEN
    CREATE POLICY "anon_update_win_scores" ON win_probability_scores
      FOR UPDATE TO anon, authenticated USING (true);
  END IF;
END $$;

-- 3. Ensure projects extended columns exist (idempotent)
ALTER TABLE projects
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

-- 4. Ensure proposals extended columns exist (idempotent)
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

-- 5. Widen projects status check to include all pipeline states
ALTER TABLE projects DROP CONSTRAINT IF EXISTS projects_status_check;
ALTER TABLE projects ADD CONSTRAINT projects_status_check
  CHECK (status IN ('draft','analyzing','ready','submitted','won','lost','processing','complete'));

-- 6. Ensure tender_requirements table exists
CREATE TABLE IF NOT EXISTS tender_requirements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  requirement_text TEXT NOT NULL,
  category TEXT,
  domain TEXT,
  client_type TEXT,
  certification_required TEXT,
  mandatory BOOLEAN DEFAULT false,
  weight DECIMAL(3,2) DEFAULT 1.0,
  keywords TEXT[],
  status TEXT DEFAULT 'pending',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE tender_requirements ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'tender_requirements' AND policyname = 'public_select_tender_requirements'
  ) THEN
    CREATE POLICY "public_select_tender_requirements" ON tender_requirements
      FOR SELECT TO anon, authenticated USING (true);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'tender_requirements' AND policyname = 'anon_insert_tender_requirements'
  ) THEN
    CREATE POLICY "anon_insert_tender_requirements" ON tender_requirements
      FOR INSERT TO anon, authenticated WITH CHECK (true);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'tender_requirements' AND policyname = 'anon_update_tender_requirements'
  ) THEN
    CREATE POLICY "anon_update_tender_requirements" ON tender_requirements
      FOR UPDATE TO anon, authenticated USING (true);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'tender_requirements' AND policyname = 'anon_delete_tender_requirements'
  ) THEN
    CREATE POLICY "anon_delete_tender_requirements" ON tender_requirements
      FOR DELETE TO anon, authenticated USING (true);
  END IF;
END $$;

-- 7. capability_match_results table
CREATE TABLE IF NOT EXISTS capability_match_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requirement_id UUID REFERENCES tender_requirements(id) ON DELETE CASCADE,
  capability_id UUID REFERENCES capability_library(id) ON DELETE CASCADE,
  match_percentage DECIMAL(5,2),
  confidence_score DECIMAL(5,2),
  match_type TEXT,
  match_details JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE capability_match_results ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'capability_match_results' AND policyname = 'public_select_match_results'
  ) THEN
    CREATE POLICY "public_select_match_results" ON capability_match_results
      FOR SELECT TO anon, authenticated USING (true);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'capability_match_results' AND policyname = 'anon_insert_match_results'
  ) THEN
    CREATE POLICY "anon_insert_match_results" ON capability_match_results
      FOR INSERT TO anon, authenticated WITH CHECK (true);
  END IF;
END $$;

-- 8. Anon write policies for core tables (idempotent)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'projects' AND policyname = 'anon_insert_projects'
  ) THEN
    CREATE POLICY "anon_insert_projects" ON projects FOR INSERT TO anon WITH CHECK (true);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'projects' AND policyname = 'anon_update_projects'
  ) THEN
    CREATE POLICY "anon_update_projects" ON projects FOR UPDATE TO anon USING (true);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'requirements' AND policyname = 'anon_insert_requirements'
  ) THEN
    CREATE POLICY "anon_insert_requirements" ON requirements FOR INSERT TO anon WITH CHECK (true);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'proposals' AND policyname = 'anon_insert_proposals'
  ) THEN
    CREATE POLICY "anon_insert_proposals" ON proposals FOR INSERT TO anon WITH CHECK (true);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'proposals' AND policyname = 'anon_update_proposals'
  ) THEN
    CREATE POLICY "anon_update_proposals" ON proposals FOR UPDATE TO anon USING (true);
  END IF;
END $$;

-- 9. Storage bucket for tender documents (safe upsert)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'tenders',
  'tenders',
  false,
  52428800,
  ARRAY['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword','text/plain']
)
ON CONFLICT (id) DO UPDATE SET
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage policies (safe)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'objects' AND schemaname = 'storage' AND policyname = 'anon_upload_tenders'
  ) THEN
    CREATE POLICY "anon_upload_tenders" ON storage.objects
      FOR INSERT TO anon, authenticated WITH CHECK (bucket_id = 'tenders');
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'objects' AND schemaname = 'storage' AND policyname = 'anon_read_tenders'
  ) THEN
    CREATE POLICY "anon_read_tenders" ON storage.objects
      FOR SELECT TO anon, authenticated USING (bucket_id = 'tenders');
  END IF;
END $$;

-- Done!
SELECT 'Migration 006 applied successfully' AS result;
