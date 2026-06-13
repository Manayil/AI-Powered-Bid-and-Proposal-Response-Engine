-- Bid Engine extensions: upload fields, storage bucket, anon policies

-- Extend projects table for tender uploads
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

-- Allow extended status values used by upload pipeline
ALTER TABLE projects DROP CONSTRAINT IF EXISTS projects_status_check;
ALTER TABLE projects ADD CONSTRAINT projects_status_check
  CHECK (status IN ('draft', 'analyzing', 'ready', 'submitted', 'won', 'lost', 'processing', 'complete'));

-- Extend proposals for AI-generated content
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

-- Storage bucket for tender documents
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'tenders',
  'tenders',
  false,
  52428800,
  ARRAY['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword']
)
ON CONFLICT (id) DO NOTHING;

-- Storage policies
CREATE POLICY IF NOT EXISTS "anon_upload_tenders" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'tenders');

CREATE POLICY IF NOT EXISTS "anon_read_tenders" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'tenders');

-- Allow anon writes for demo/upload flow (no auth required)
CREATE POLICY IF NOT EXISTS "anon_insert_projects" ON projects
  FOR INSERT TO anon WITH CHECK (true);

CREATE POLICY IF NOT EXISTS "anon_update_projects" ON projects
  FOR UPDATE TO anon USING (true);

CREATE POLICY IF NOT EXISTS "anon_insert_requirements" ON requirements
  FOR INSERT TO anon WITH CHECK (true);

CREATE POLICY IF NOT EXISTS "anon_insert_tender_requirements" ON tender_requirements
  FOR INSERT TO anon WITH CHECK (true);

CREATE POLICY IF NOT EXISTS "anon_insert_proposals" ON proposals
  FOR INSERT TO anon WITH CHECK (true);

CREATE POLICY IF NOT EXISTS "anon_update_proposals" ON proposals
  FOR UPDATE TO anon USING (true);

CREATE POLICY IF NOT EXISTS "anon_insert_match_results" ON capability_match_results
  FOR INSERT TO anon WITH CHECK (true);
