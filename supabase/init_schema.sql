-- ============================================================================
-- Unified Database Schema Initialization for ProposalAI
-- File: supabase/init_schema.sql
-- Run this entire script in your Supabase SQL Editor
-- ============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. CREATE CORE TABLES (Idempotent)

-- PROJECTS (Tenders)
CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  client TEXT NOT NULL,
  deadline DATE NOT NULL,
  budget_min DECIMAL(15,2) NOT NULL,
  budget_max DECIMAL(15,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  compliance_score DECIMAL(5,2) DEFAULT 0,
  win_probability DECIMAL(5,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- REQUIREMENTS
CREATE TABLE IF NOT EXISTS requirements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  mandatory BOOLEAN DEFAULT false,
  evidence TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('compliant', 'partial', 'gap', 'pending')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- CAPABILITY LIBRARY
CREATE TABLE IF NOT EXISTS capability_library (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requirement_id UUID REFERENCES requirements(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('project', 'certification', 'experience', 'resource')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  relevance_score DECIMAL(5,2) DEFAULT 0,
  details JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- PROPOSALS
CREATE TABLE IF NOT EXISTS proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  word_count INTEGER DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'review', 'approved')),
  last_edited TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- BID HISTORY
CREATE TABLE IF NOT EXISTS bid_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
  month TEXT NOT NULL,
  year INTEGER NOT NULL,
  bid_count INTEGER DEFAULT 0,
  win_count INTEGER DEFAULT 0,
  win_rate DECIMAL(5,2) DEFAULT 0,
  total_value DECIMAL(15,2) DEFAULT 0,
  category TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- COMPLIANCE MATRIX
CREATE TABLE IF NOT EXISTS compliance_matrix (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  requirement_id TEXT,
  requirement_text TEXT NOT NULL,
  category TEXT,
  mandatory BOOLEAN DEFAULT false,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pass', 'partial', 'fail', 'pending')),
  evidence TEXT,
  gap_analysis TEXT,
  match_percentage DECIMAL(5,2) DEFAULT 0,
  confidence_score DECIMAL(5,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- TENDER REQUIREMENTS (Structured requirement extraction)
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

-- CAPABILITY MATCH RESULTS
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

-- WIN PROBABILITY SCORES
CREATE TABLE IF NOT EXISTS win_probability_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  final_score DECIMAL(5,2) NOT NULL DEFAULT 0,
  recommendation TEXT NOT NULL DEFAULT 'CONDITIONAL' CHECK (recommendation IN ('GO', 'NO_GO', 'CONDITIONAL')),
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

-- ============================================================================
-- 3. ALTER CORES FOR AUTOMATION PIPELINES (Idempotent Column Additions)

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

-- ============================================================================
-- 4. ENABLE ROW LEVEL SECURITY & SETUP DEMO POLICIES (Idempotent)

ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE capability_library ENABLE ROW LEVEL SECURITY;
ALTER TABLE proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE bid_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance_matrix ENABLE ROW LEVEL SECURITY;
ALTER TABLE tender_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE capability_match_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE win_probability_scores ENABLE ROW LEVEL SECURITY;

-- Anonymous client writes are used by standard frontend without OAuth block.
DO $$ BEGIN
  -- Projects
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'projects' AND policyname = 'anon_select_projects') THEN
    CREATE POLICY "anon_select_projects" ON projects FOR SELECT TO anon, authenticated USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'projects' AND policyname = 'anon_insert_projects') THEN
    CREATE POLICY "anon_insert_projects" ON projects FOR INSERT TO anon, authenticated WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'projects' AND policyname = 'anon_update_projects') THEN
    CREATE POLICY "anon_update_projects" ON projects FOR UPDATE TO anon, authenticated USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'projects' AND policyname = 'anon_delete_projects') THEN
    CREATE POLICY "anon_delete_projects" ON projects FOR DELETE TO anon, authenticated USING (true);
  END IF;

  -- Requirements
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'requirements' AND policyname = 'anon_select_requirements') THEN
    CREATE POLICY "anon_select_requirements" ON requirements FOR SELECT TO anon, authenticated USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'requirements' AND policyname = 'anon_insert_requirements') THEN
    CREATE POLICY "anon_insert_requirements" ON requirements FOR INSERT TO anon, authenticated WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'requirements' AND policyname = 'anon_update_requirements') THEN
    CREATE POLICY "anon_update_requirements" ON requirements FOR UPDATE TO anon, authenticated USING (true);
  END IF;

  -- Capability Library
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'capability_library' AND policyname = 'anon_select_capabilities') THEN
    CREATE POLICY "anon_select_capabilities" ON capability_library FOR SELECT TO anon, authenticated USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'capability_library' AND policyname = 'anon_insert_capabilities') THEN
    CREATE POLICY "anon_insert_capabilities" ON capability_library FOR INSERT TO anon, authenticated WITH CHECK (true);
  END IF;

  -- Proposals
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'proposals' AND policyname = 'anon_select_proposals') THEN
    CREATE POLICY "anon_select_proposals" ON proposals FOR SELECT TO anon, authenticated USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'proposals' AND policyname = 'anon_insert_proposals') THEN
    CREATE POLICY "anon_insert_proposals" ON proposals FOR INSERT TO anon, authenticated WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'proposals' AND policyname = 'anon_update_proposals') THEN
    CREATE POLICY "anon_update_proposals" ON proposals FOR UPDATE TO anon, authenticated USING (true);
  END IF;

  -- Compliance Matrix
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'compliance_matrix' AND policyname = 'anon_select_compliance_matrix') THEN
    CREATE POLICY "anon_select_compliance_matrix" ON compliance_matrix FOR SELECT TO anon, authenticated USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'compliance_matrix' AND policyname = 'anon_insert_compliance_matrix') THEN
    CREATE POLICY "anon_insert_compliance_matrix" ON compliance_matrix FOR INSERT TO anon, authenticated WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'compliance_matrix' AND policyname = 'anon_update_compliance_matrix') THEN
    CREATE POLICY "anon_update_compliance_matrix" ON compliance_matrix FOR UPDATE TO anon, authenticated USING (true);
  END IF;

  -- Tender Requirements
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'tender_requirements' AND policyname = 'anon_select_tender_requirements') THEN
    CREATE POLICY "anon_select_tender_requirements" ON tender_requirements FOR SELECT TO anon, authenticated USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'tender_requirements' AND policyname = 'anon_insert_tender_requirements') THEN
    CREATE POLICY "anon_insert_tender_requirements" ON tender_requirements FOR INSERT TO anon, authenticated WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'tender_requirements' AND policyname = 'anon_update_tender_requirements') THEN
    CREATE POLICY "anon_update_tender_requirements" ON tender_requirements FOR UPDATE TO anon, authenticated USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'tender_requirements' AND policyname = 'anon_delete_tender_requirements') THEN
    CREATE POLICY "anon_delete_tender_requirements" ON tender_requirements FOR DELETE TO anon, authenticated USING (true);
  END IF;

  -- Capability Match Results
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'capability_match_results' AND policyname = 'anon_select_match_results') THEN
    CREATE POLICY "anon_select_match_results" ON capability_match_results FOR SELECT TO anon, authenticated USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'capability_match_results' AND policyname = 'anon_insert_match_results') THEN
    CREATE POLICY "anon_insert_match_results" ON capability_match_results FOR INSERT TO anon, authenticated WITH CHECK (true);
  END IF;

  -- Win Scores
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'win_probability_scores' AND policyname = 'anon_select_win_scores') THEN
    CREATE POLICY "anon_select_win_scores" ON win_probability_scores FOR SELECT TO anon, authenticated USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'win_probability_scores' AND policyname = 'anon_insert_win_scores') THEN
    CREATE POLICY "anon_insert_win_scores" ON win_probability_scores FOR INSERT TO anon, authenticated WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'win_probability_scores' AND policyname = 'anon_update_win_scores') THEN
    CREATE POLICY "anon_update_win_scores" ON win_probability_scores FOR UPDATE TO anon, authenticated USING (true);
  END IF;

  -- Bid History
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'bid_history' AND policyname = 'anon_select_bid_history') THEN
    CREATE POLICY "anon_select_bid_history" ON bid_history FOR SELECT TO anon, authenticated USING (true);
  END IF;
END $$;

-- ============================================================================
-- 5. STORAGE BUCKET FOR TENDER DOCUMENTS (Idempotent Safe Creation)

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

-- Storage policies (check and create safely)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'objects' AND schemaname = 'storage' AND policyname = 'anon_upload_tenders'
  ) THEN
    CREATE POLICY "anon_upload_tenders" ON storage.objects
      FOR INSERT TO anon, authenticated WITH CHECK (bucket_id = 'tenders');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'objects' AND schemaname = 'storage' AND policyname = 'anon_read_tenders'
  ) THEN
    CREATE POLICY "anon_read_tenders" ON storage.objects
      FOR SELECT TO anon, authenticated USING (bucket_id = 'tenders');
  END IF;
END $$;

-- ============================================================================
-- 6. POPULATE INITIAL DEMO SEED DATA (IF EMPTY)

-- Populate Bid History if empty
INSERT INTO bid_history (month, year, bid_count, win_count, win_rate, total_value, category)
SELECT 'Jan', 2026, 8, 4, 50.00, 2400000.00, 'Cloud Infrastructure' WHERE NOT EXISTS (SELECT 1 FROM bid_history);
INSERT INTO bid_history (month, year, bid_count, win_count, win_rate, total_value, category)
SELECT 'Feb', 2026, 10, 6, 60.00, 4800000.00, 'Cybersecurity' WHERE NOT EXISTS (SELECT 1 FROM bid_history WHERE month = 'Feb');
INSERT INTO bid_history (month, year, bid_count, win_count, win_rate, total_value, category)
SELECT 'Mar', 2026, 12, 5, 41.67, 3100000.00, 'Custom Development' WHERE NOT EXISTS (SELECT 1 FROM bid_history WHERE month = 'Mar');
INSERT INTO bid_history (month, year, bid_count, win_count, win_rate, total_value, category)
SELECT 'Apr', 2026, 9, 7, 77.78, 8500000.00, 'Cloud Infrastructure' WHERE NOT EXISTS (SELECT 1 FROM bid_history WHERE month = 'Apr');
INSERT INTO bid_history (month, year, bid_count, win_count, win_rate, total_value, category)
SELECT 'May', 2026, 15, 8, 53.33, 6200000.00, 'Cybersecurity' WHERE NOT EXISTS (SELECT 1 FROM bid_history WHERE month = 'May');

-- Populate Capability Library if empty
INSERT INTO capability_library (type, title, description, relevance_score, details)
SELECT 'certification', 'ISO 27001 Certified', 'Full organizational security compliance with ISO 27001 info-security standards, audited annually.', 95.0, '{"certifier": "BSI", "valid_until": "2027-12-31"}'
WHERE NOT EXISTS (SELECT 1 FROM capability_library WHERE title = 'ISO 27001 Certified');

INSERT INTO capability_library (type, title, description, relevance_score, details)
SELECT 'certification', 'SOC 2 Type II Certified', 'SOC 2 Type II report auditing security, confidentiality, and availability controls over 12 months.', 92.0, '{"auditor": "EY", "report_date": "2026-03-15"}'
WHERE NOT EXISTS (SELECT 1 FROM capability_library WHERE title = 'SOC 2 Type II Certified');

INSERT INTO capability_library (type, title, description, relevance_score, details)
SELECT 'project', 'Enterprise Cloud Migration (AWS)', 'Migrated legacy on-premise infrastructure for a top-tier retail client to AWS, achieving 99.99% availability.', 88.0, '{"client": "RetailCorp", "duration_months": 8}'
WHERE NOT EXISTS (SELECT 1 FROM capability_library WHERE title = 'Enterprise Cloud Migration (AWS)');

INSERT INTO capability_library (type, title, description, relevance_score, details)
SELECT 'experience', '24/7 Security Operations Center', 'Established continuous security monitoring and incident response team (SOC) with under 15-minute SLA.', 90.0, '{"sla_minutes": 15, "certified_analysts": 12}'
WHERE NOT EXISTS (SELECT 1 FROM capability_library WHERE title = '24/7 Security Operations Center');

INSERT INTO capability_library (type, title, description, relevance_score, details)
SELECT 'resource', 'Senior Full-Stack Developers', 'Team of 15 senior engineers experienced in React, Node.js, TypeScript, and cloud-native databases.', 85.0, '{"average_experience_years": 8}'
WHERE NOT EXISTS (SELECT 1 FROM capability_library WHERE title = 'Senior Full-Stack Developers');

-- Reload PostgREST schema cache (fixes "column not found in schema cache" errors)
NOTIFY pgrst, 'reload schema';

SELECT 'ProposalAI schema initialized successfully!' AS result;
