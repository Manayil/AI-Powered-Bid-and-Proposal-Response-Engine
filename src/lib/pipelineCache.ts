import type { DeepSeekResult } from '../types/deepseek';
import type { MatchResult } from '../utils/capabilityMatcher';
import type { ComplianceMatrixRow } from '../services/compliance/complianceMatrixService';
import type { WinScoreRow } from '../services/winProbability/winScoreService';

const CACHE_KEY = 'proposalai_pipeline_cache_v1';

export interface PipelineCacheEntry {
  projectId: string;
  savedAt: number;
  extractedText?: string;
  aiResult: DeepSeekResult;
  matchResults: MatchResult[];
  matchStats: {
    matched: number;
    partial: number;
    gap: number;
    overallScore: number;
    mandatoryCompliance: number;
  };
  winProbability: number;
  complianceMatrix?: ComplianceMatrixRow[];
  winScore?: WinScoreRow;
  proposalContent?: string;
}

function readAll(): Record<string, PipelineCacheEntry> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, PipelineCacheEntry>;
  } catch {
    return {};
  }
}

export function savePipelineCache(entry: PipelineCacheEntry): void {
  const all = readAll();
  all[entry.projectId] = { ...entry, savedAt: Date.now() };
  localStorage.setItem(CACHE_KEY, JSON.stringify(all));
  localStorage.setItem('selected_project_id', entry.projectId);
}

export function getPipelineCache(projectId: string): PipelineCacheEntry | null {
  return readAll()[projectId] ?? null;
}

export function getLatestPipelineCache(): PipelineCacheEntry | null {
  const all = readAll();
  const entries = Object.values(all);
  if (entries.length === 0) return null;
  return entries.sort((a, b) => b.savedAt - a.savedAt)[0];
}
