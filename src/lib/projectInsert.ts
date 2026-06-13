import type { DeepSeekResult } from '../types/deepseek';
import { safeInsert, safeUpdate } from './schemaSafeQuery';

function parseDeadline(deadlines: string[]): string {
  if (deadlines.length > 0) {
    const parsed = new Date(deadlines[0]);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().split('T')[0];
    }
  }
  const future = new Date();
  future.setDate(future.getDate() + 30);
  return future.toISOString().split('T')[0];
}

function deriveTitle(fileName: string, analysis: DeepSeekResult['analysis']): string {
  const baseName = fileName.replace(/\.[^.]+$/, '').replace(/[_-]/g, ' ');
  if (analysis.scope_of_work?.[0]) {
    return analysis.scope_of_work[0].slice(0, 120);
  }
  return baseName || 'Uploaded Tender';
}

export async function insertProjectSafely(
  file: File,
  storagePath: string | null,
  extractedText: string,
  aiResult: DeepSeekResult,
): Promise<string> {
  const budget = aiResult.analysis.budget;
  const title = deriveTitle(file.name, aiResult.analysis);
  const deadline = parseDeadline(aiResult.analysis.submission_deadlines);
  const budgetMin = budget?.min ?? 0;
  const budgetMax = budget?.max ?? budget?.min ?? 0;

  const variants = [
    {
      title,
      name: file.name,
      client: 'Extracted from tender document',
      deadline,
      budget_min: budgetMin,
      budget_max: budgetMax,
      status: 'analyzing',
      file_path: storagePath || null,
      file_size: file.size,
      file_type: file.type || file.name.split('.').pop(),
      extracted_text: extractedText,
      ai_analysis: aiResult.analysis,
      uploaded_at: new Date().toISOString(),
      currency: budget?.currency ?? 'USD',
    },
    {
      title,
      client: 'Extracted from tender document',
      deadline,
      budget_min: budgetMin,
      budget_max: budgetMax,
      status: 'analyzing',
    },
    {
      title,
      client: 'Extracted from tender document',
      deadline,
      budget_min: budgetMin,
      budget_max: budgetMax,
    },
    {
      title,
      deadline,
    },
  ];

  const { id, error } = await safeInsert('projects', variants);

  if (!id) {
    throw new Error(
      error?.message?.includes('row-level security')
        ? `Could not save project (permission denied). Run supabase/migrations/20260614_007_fix_projects_budget_schema.sql in Supabase SQL Editor.`
        : `Could not save project: ${error?.message ?? 'Unknown error'}. Run supabase/migrations/20260614_007_fix_projects_budget_schema.sql in Supabase SQL Editor to add budget_max and other columns.`,
    );
  }

  return id;
}

export async function updateProjectAfterPipeline(
  projectId: string,
  matchStats: { overallScore: number },
  winProbability: number,
  aiResult: DeepSeekResult,
): Promise<void> {
  await safeUpdate('projects', projectId, [
    {
      status: 'ready',
      compliance_score: matchStats.overallScore,
      win_probability: winProbability,
      ai_analysis: aiResult.analysis,
      updated_at: new Date().toISOString(),
    },
    {
      status: 'ready',
      compliance_score: matchStats.overallScore,
      win_probability: winProbability,
    },
    { status: 'ready' },
    { title: deriveTitle('', aiResult.analysis) },
  ]);
}
