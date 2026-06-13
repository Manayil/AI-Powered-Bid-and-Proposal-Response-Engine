export interface WinProbabilityInput {
  complianceScore: number;
  coverageScore: number;
  mandatoryCompliance: number;
  gapCount: number;
  totalRequirements: number;
  historicalWinRate?: number;
  budgetAlignment?: number;
}

const WEIGHTS = {
  mandatory: 0.35,
  coverage: 0.3,
  gaps: 0.15,
  historical: 0.1,
  budget: 0.1,
} as const;

export function calculateWinProbability(input: WinProbabilityInput): number {
  const {
    complianceScore,
    coverageScore,
    mandatoryCompliance,
    gapCount,
    totalRequirements,
    historicalWinRate = 55,
    budgetAlignment = 70,
  } = input;

  const gapPenalty =
    totalRequirements > 0
      ? Math.max(0, 100 - (gapCount / totalRequirements) * 100)
      : 50;

  const score =
    mandatoryCompliance * WEIGHTS.mandatory +
    coverageScore * WEIGHTS.coverage +
    gapPenalty * WEIGHTS.gaps +
    historicalWinRate * WEIGHTS.historical +
    budgetAlignment * WEIGHTS.budget;

  const blended = Math.round(score * 0.7 + complianceScore * 0.3);
  return Math.min(99, Math.max(5, blended));
}

export function getGoNoGoRecommendation(score: number): 'GO' | 'NO_GO' | 'CONDITIONAL' {
  if (score >= 75) return 'GO';
  if (score >= 55) return 'CONDITIONAL';
  return 'NO_GO';
}

export function deriveStrengthsAndWeaknesses(
  matchStats: { matched: number; partial: number; gap: number; mandatoryCompliance: number },
  matchResults: Array<{ requirementText: string; status: string; matchPercentage: number }>,
): { strengths: string[]; weaknesses: string[] } {
  const strengths: string[] = [];
  const weaknesses: string[] = [];

  if (matchStats.mandatoryCompliance >= 80) {
    strengths.push(
      `Strong compliance with mandatory requirements (${matchStats.mandatoryCompliance}%)`,
    );
  } else {
    weaknesses.push(
      `Mandatory requirements need attention (${matchStats.mandatoryCompliance}% compliance)`,
    );
  }

  if (matchStats.matched > 0) {
    strengths.push(`${matchStats.matched} requirements fully matched by capability library`);
  }

  if (matchStats.partial > 0) {
    weaknesses.push(`${matchStats.partial} requirements have partial coverage only`);
  }

  if (matchStats.gap > 0) {
    weaknesses.push(`${matchStats.gap} requirements have no matching capability (gaps identified)`);
  }

  matchResults
    .filter((r) => r.status === 'gap')
    .slice(0, 2)
    .forEach((r) => {
      weaknesses.push(`Gap: ${r.requirementText.slice(0, 80)}…`);
    });

  matchResults
    .filter((r) => r.status === 'matched' && r.matchPercentage >= 85)
    .slice(0, 2)
    .forEach((r) => {
      strengths.push(`Strong match (${r.matchPercentage}%): ${r.requirementText.slice(0, 60)}…`);
    });

  if (strengths.length === 0) {
    strengths.push('Upload and analyze a tender to generate capability-based strengths');
  }
  if (weaknesses.length === 0) {
    weaknesses.push('No significant gaps identified in current compliance matrix');
  }

  return { strengths: strengths.slice(0, 5), weaknesses: weaknesses.slice(0, 5) };
}
