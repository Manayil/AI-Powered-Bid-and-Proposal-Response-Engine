import { supabase } from '../../lib/supabase';
import type { MatchResult } from '../../utils/capabilityMatcher';

export interface ComplianceMatrixRow {
  id?: string;
  project_id: string;
  requirement_id: string;
  requirement_text: string;
  category: string | null;
  mandatory: boolean;
  status: 'pass' | 'partial' | 'fail' | 'pending';
  evidence: string;
  gap_analysis: string;
  match_percentage: number;
  confidence_score: number;
  created_at?: string;
}

function mapMatchStatusToCompliance(status: string): 'pass' | 'partial' | 'fail' {
  if (status === 'matched') return 'pass';
  if (status === 'partial') return 'partial';
  return 'fail';
}

function buildGapAnalysis(result: MatchResult): string {
  if (result.status === 'matched') {
    return 'Requirement fully met by existing capability.';
  }
  if (result.status === 'partial') {
    return `Partial coverage (${result.matchPercentage}%). Consider strengthening capability or acquiring additional resources.`;
  }
  return 'No matching capability found. Requires new capability development or strategic partnership.';
}

function buildEvidence(result: MatchResult): string {
  if (result.matchedCapabilities.length === 0) return 'No matching capability found';
  const cap = result.matchedCapabilities[0].capability;
  return `${cap.title} (${cap.type})`;
}

/**
 * Persist match results to the compliance_matrix table.
 * Deletes existing rows for the project before inserting fresh ones.
 */
export async function saveComplianceMatrix(
  projectId: string,
  matchResults: MatchResult[],
): Promise<void> {
  if (!projectId || matchResults.length === 0) return;

  // Clear existing rows for this project
  await supabase.from('compliance_matrix').delete().eq('project_id', projectId);

  const rows: ComplianceMatrixRow[] = matchResults.map((result) => ({
    project_id: projectId,
    requirement_id: result.requirementId,
    requirement_text: result.requirementText,
    category: result.category ?? null,
    mandatory: result.mandatory ?? false,
    status: mapMatchStatusToCompliance(result.status),
    evidence: buildEvidence(result),
    gap_analysis: buildGapAnalysis(result),
    match_percentage: result.matchPercentage,
    confidence_score: result.confidenceScore,
  }));

  const { error } = await supabase.from('compliance_matrix').insert(rows);
  if (error) {
    console.warn('[ComplianceMatrix] Save failed:', error.message);
  }
}

/**
 * Fetch compliance matrix rows for a project.
 */
export async function fetchComplianceMatrix(projectId: string): Promise<ComplianceMatrixRow[]> {
  if (!projectId) return [];

  const { data, error } = await supabase
    .from('compliance_matrix')
    .select('*')
    .eq('project_id', projectId)
    .order('created_at', { ascending: true });

  if (error) {
    console.warn('[ComplianceMatrix] Fetch failed:', error.message);
    return [];
  }
  return (data as ComplianceMatrixRow[]) ?? [];
}

/**
 * Calculate overall compliance percentage from matrix rows.
 * PASS = 100, PARTIAL = 50, FAIL = 0
 */
export function calculateOverallCompliance(rows: ComplianceMatrixRow[]): number {
  if (rows.length === 0) return 0;
  const total = rows.reduce((sum, r) => {
    if (r.status === 'pass') return sum + 100;
    if (r.status === 'partial') return sum + 50;
    return sum;
  }, 0);
  return Math.round(total / rows.length);
}
