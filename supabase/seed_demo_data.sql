-- Demo seed data for Bilal Bid System
-- Run this in Supabase SQL Editor (Project -> SQL Editor -> New query)

-- Insert one demo project
INSERT INTO projects (title, client, deadline, budget_min, budget_max, status, compliance_score, win_probability)
VALUES (
  'Demo Renewable Energy Tender',
  'Acme Energy Ltd',
  (CURRENT_DATE + INTERVAL '45 days')::date,
  500000.00,
  1200000.00,
  'analyzing',
  0,
  0
);

-- Requirements for the demo project
INSERT INTO requirements (project_id, category, description, mandatory, evidence, status, notes)
VALUES (
  (SELECT id FROM projects WHERE title = 'Demo Renewable Energy Tender' LIMIT 1),
  'Technical Capability',
  'Proven experience delivering 5MW+ solar PV projects within last 5 years',
  true,
  NULL,
  'pending',
  'Provide project references and client contact'
), (
  (SELECT id FROM projects WHERE title = 'Demo Renewable Energy Tender' LIMIT 1),
  'Certifications',
  'ISO 9001 and ISO 14001 or equivalent management systems',
  true,
  NULL,
  'pending',
  'Attach certificates'
), (
  (SELECT id FROM projects WHERE title = 'Demo Renewable Energy Tender' LIMIT 1),
  'Financial Capacity',
  'Minimum audited turnover of $2M in any of the last 3 years',
  false,
  NULL,
  'pending',
  'Upload audited statements'
);

-- Capability library entries
INSERT INTO capability_library (requirement_id, type, title, description, relevance_score, details)
VALUES (
  (SELECT id FROM requirements WHERE category = 'Technical Capability' AND project_id = (SELECT id FROM projects WHERE title = 'Demo Renewable Energy Tender') LIMIT 1),
  'project',
  '5MW Solar PV Farm - South Region',
  'Delivered 6MW grid-connected solar PV plant in 2021 for regional utility',
  85.0,
  jsonb_build_object('year', 2021, 'client', 'Regional Utility', 'value', 850000.00)
), (
  (SELECT id FROM requirements WHERE category = 'Certifications' AND project_id = (SELECT id FROM projects WHERE title = 'Demo Renewable Energy Tender') LIMIT 1),
  'certification',
  'ISO 9001:2015',
  'Quality Management System certified since 2018',
  90.0,
  jsonb_build_object('issued_by', 'LRQA', 'since', 2018)
), (
  (SELECT id FROM requirements WHERE category = 'Financial Capacity' AND project_id = (SELECT id FROM projects WHERE title = 'Demo Renewable Energy Tender') LIMIT 1),
  'experience',
  'Audited Financial Statements 2021-2023',
  'Audited statements showing consistent revenue and positive cashflow',
  70.0,
  jsonb_build_object('files', jsonb_build_array())
);

-- A starter proposal for the demo project
INSERT INTO proposals (project_id, title, content, word_count, status)
VALUES (
  (SELECT id FROM projects WHERE title = 'Demo Renewable Energy Tender' LIMIT 1),
  'Executive Summary - Demo Renewable Energy Tender',
  'This is a generated starter executive summary. Tailor before submission.',
  18,
  'draft'
);

-- Some historical bid history entries
INSERT INTO bid_history (project_id, month, year, bid_count, win_count, win_rate, total_value, category)
VALUES (
  NULL, 'January', 2024, 8, 3, 37.50, 3500000.00, 'Renewables'
), (
  NULL, 'February', 2024, 5, 2, 40.00, 2200000.00, 'Infrastructure'
);

-- Update project compliance and win probability to sample values
UPDATE projects SET compliance_score = 78.5, win_probability = 46.2 WHERE title = 'Demo Renewable Energy Tender';
