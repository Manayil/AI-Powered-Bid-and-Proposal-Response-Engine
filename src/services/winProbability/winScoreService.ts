import { supabase } from '../../lib/supabase';
import {
  calculateWinProbability,
  getGoNoGoRecommendation,
  deriveStrengthsAndWeaknesses,
  type WinProbabilityInput,
} from './winProbabilityService';
import type { MatchResult } from '../../utils/capabilityMatcher';

export interface WinScoreRow {
  id?: string;
  project_id: string;
  final_score: number;
  recommendation: 'GO' | 'NO_GO' | 'CONDITIONAL';
  compliance_score: number;
  coverage_score: number;
  mandatory_compliance: number;
  gap_count: number;
  total_requirements: number;
  historical_win_rate: number;
  budget_alignment: number;
  factors: Record<string, number>;
  strengths: string[];
  weaknesses: string[];
  created_at?: string;
}

/**
 * Save win probability score to Supabase.
 * Deletes any prior score for this project before inserting.
 */
export async function saveWinScore(
  projectId: string,
  input: WinProbabilityInput,
  matchStats: { matched: number; partial: number; gap: number; mandatoryCompliance: number },
  matchResults: MatchResult[],
): Promise<number> {
  const finalScore = calculateWinProbability(input);
  const recommendation = getGoNoGoRecommendation(finalScore);
  const { strengths, weaknesses } = deriveStrengthsAndWeaknesses(matchStats, matchResults);

  const row: WinScoreRow = {
    project_id: projectId,
    final_score: finalScore,
    recommendation,
    compliance_score: input.complianceScore,
    coverage_score: input.coverageScore,
    mandatory_compliance: input.mandatoryCompliance,
    gap_count: input.gapCount,
    total_requirements: input.totalRequirements,
    historical_win_rate: input.historicalWinRate ?? 55,
    budget_alignment: input.budgetAlignment ?? 70,
    factors: {
      compliance: input.complianceScore,
      coverage: input.coverageScore,
      mandatory: input.mandatoryCompliance,
      historical: input.historicalWinRate ?? 55,
      budget: input.budgetAlignment ?? 70,
    },
    strengths,
    weaknesses,
  };

  // Remove old score for this project
  await supabase.from('win_probability_scores').delete().eq('project_id', projectId);

  const { error } = await supabase.from('win_probability_scores').insert([row]);
  if (error) {
    console.warn('[WinScore] Save failed:', error.message);
  }

  return finalScore;
}

/**
 * Fetch the latest win probability score for a project.
 */
export async function fetchWinScore(projectId: string): Promise<WinScoreRow | null> {
  if (!projectId) return null;

  const { data, error } = await supabase
    .from('win_probability_scores')
    .select('*')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.warn('[WinScore] Fetch failed:', error.message);
    return null;
  }
  return data as WinScoreRow | null;
}
