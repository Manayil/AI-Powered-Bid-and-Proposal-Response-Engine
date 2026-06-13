import { supabase } from './supabase';

export interface SchemaHealthReport {
  ok: boolean;
  projectsColumns: string[];
  missingProjectColumns: string[];
  missingTables: string[];
  canInsertProject: boolean;
  insertError?: string;
  repairScript: string;
}

const REQUIRED_PROJECT_COLUMNS = [
  'client',
  'budget_min',
  'budget_max',
  'status',
  'compliance_score',
  'win_probability',
  'extracted_text',
  'ai_analysis',
];

const REQUIRED_TABLES = [
  'compliance_matrix',
  'tender_requirements',
  'win_probability_scores',
];

export async function checkSchemaHealth(): Promise<SchemaHealthReport> {
  const projectsColumns: string[] = [];
  const missingProjectColumns: string[] = [];

  for (const col of REQUIRED_PROJECT_COLUMNS) {
    const { error } = await supabase.from('projects').select(col).limit(0);
    if (error) {
      missingProjectColumns.push(col);
    } else {
      projectsColumns.push(col);
    }
  }

  const missingTables: string[] = [];
  for (const table of REQUIRED_TABLES) {
    const { error } = await supabase.from(table).select('id').limit(0);
    if (error) {
      missingTables.push(table);
    }
  }

  let canInsertProject = false;
  let insertError: string | undefined;
  const testTitle = `SchemaProbe ${Date.now()}`;
  const { data: inserted, error: insertErr } = await supabase
    .from('projects')
    .insert([{ title: testTitle, deadline: '2026-12-31' }])
    .select('id')
    .single();

  if (!insertErr && inserted?.id) {
    canInsertProject = true;
    await supabase.from('projects').delete().eq('id', inserted.id);
  } else {
    insertError = insertErr?.message;
  }

  const ok =
    missingProjectColumns.length === 0 &&
    missingTables.length === 0 &&
    canInsertProject;

  return {
    ok,
    projectsColumns,
    missingProjectColumns,
    missingTables,
    canInsertProject,
    insertError,
    repairScript: 'supabase/init_schema.sql',
  };
}
