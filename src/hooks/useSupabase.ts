import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import {
  runFullMatching,
  calculateOverallMatchStats,
} from '../utils/capabilityMatcher';
import type {
  CapabilityItem,
  TenderRequirement,
  MatchResult,
} from '../utils/capabilityMatcher';
import type { DeepSeekAnalysis } from '../types/deepseek';
import {
  safeSelect,
  PROJECT_SELECT_SETS,
  PROJECT_METRICS_SELECT_SETS,
} from '../lib/schemaSafeQuery';
import type { ComplianceMatrixRow } from '../services/compliance/complianceMatrixService';
import type { WinScoreRow } from '../services/winProbability/winScoreService';
import { getPipelineCache, getLatestPipelineCache } from '../lib/pipelineCache';

interface BidHistoryItem {
  id: string;
  project_id: string | null;
  month: string;
  year: number;
  bid_count: number;
  win_count: number;
  win_rate: number;
  total_value: number;
  category: string | null;
  created_at: string;
}

export interface ProjectRow {
  id: string;
  title: string;
  name?: string | null;
  client: string;
  deadline: string;
  budget_min: number;
  budget_max: number;
  status: string;
  compliance_score?: number | null;
  win_probability?: number | null;
  extracted_text?: string | null;
  ai_analysis?: DeepSeekAnalysis | null;
  file_path?: string | null;
  uploaded_at?: string | null;
  created_at?: string;
  reference?: string | null;
  currency?: string | null;
}

export interface ProposalRow {
  id: string;
  project_id: string;
  title: string;
  content: string;
  word_count: number;
  status: string;
  executive_summary?: string | null;
  technical_response?: string | null;
  project_methodology?: string | null;
  relevant_experience?: string | null;
  compliance_statement?: string | null;
  risk_management_plan?: string | null;
  implementation_strategy?: string | null;
  project_timeline?: string | null;
  conclusion?: string | null;
  ai_insights?: DeepSeekAnalysis | null;
  capability_match_stats?: Record<string, number> | null;
  last_edited?: string | null;
}

interface DashboardMetrics {
  totalBids: number;
  wonBids: number;
  activeBids: number;
  winRate: number;
  complianceRate: number;
  totalValue: number;
  avgWinProbability: number;
  totalCapabilities: number;
  strongCapabilities: number;
  partialCapabilities: number;
  gapCapabilities: number;
}

interface UseSupabaseResult<T> {
  data: T[] | null;
  loading: boolean;
  error: Error | null;
  refetch: () => void;
}

function mapRequirementRow(row: Record<string, unknown>, idx: number): TenderRequirement {
  const get = (k: string) => row[k];
  const idVal = get('id') ?? `r${idx + 1}`;
  const textVal =
    get('requirement_text') ?? get('description') ?? get('text') ?? get('title') ?? '';

  const keywordsVal = get('keywords');
  return {
    id: String(idVal),
    requirement_text: typeof textVal === 'string' ? textVal : String(textVal ?? ''),
    category: typeof get('category') === 'string' ? (get('category') as string) : null,
    domain: typeof get('domain') === 'string' ? (get('domain') as string) : null,
    client_type: typeof get('client_type') === 'string' ? (get('client_type') as string) : null,
    certification_required:
      typeof get('certification_required') === 'string'
        ? (get('certification_required') as string)
        : null,
    mandatory:
      typeof get('mandatory') === 'boolean'
        ? (get('mandatory') as boolean)
        : Boolean(get('is_mandatory') || get('required')),
    weight: typeof get('weight') === 'number' ? (get('weight') as number) : Number(get('importance') ?? 1),
    keywords: Array.isArray(keywordsVal)
      ? (keywordsVal as string[])
      : typeof keywordsVal === 'string'
      ? (keywordsVal as string).split(/[,;]+/).map((k) => k.trim())
      : [],
  };
}

export function useCapabilityLibrary(): UseSupabaseResult<CapabilityItem> {
  const [data, setData] = useState<CapabilityItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const { data: result, error: supabaseError } = await safeSelect<CapabilityItem>(
        'capability_library',
        [
          'id, title, description, type, relevance_score, details, domain, client_type, certification_type, project_summary, keywords',
          'id, title, description, type, relevance_score, domain, keywords',
          '*',
        ],
        { order: [{ column: 'relevance_score', ascending: false }, { column: 'created_at', ascending: false }] },
      );

      if (supabaseError) throw supabaseError;
      setData(result ?? []);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unknown error'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { data, loading, error, refetch: fetchData };
}

export function useBidHistory(): UseSupabaseResult<BidHistoryItem> {
  const [data, setData] = useState<BidHistoryItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const { data: result, error: supabaseError } = await safeSelect<BidHistoryItem>(
        'bid_history',
        [
          'id, project_id, month, year, bid_count, win_count, win_rate, total_value, category, created_at',
          'id, month, year, bid_count, win_count, win_rate, total_value, category',
          '*',
        ],
        { order: [{ column: 'year', ascending: true }, { column: 'month', ascending: true }] },
      );

      if (supabaseError) {
        // Non-fatal: dashboard works without bid_history
        setData([]);
        return;
      }
      setData(result ?? []);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unknown error'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { data, loading, error, refetch: fetchData };
}

export function useTenderRequirements(projectId?: string | null): UseSupabaseResult<TenderRequirement> {
  const [data, setData] = useState<TenderRequirement[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      let query = supabase.from('tender_requirements').select('*').order('created_at', { ascending: true });

      if (projectId) {
        query = query.eq('project_id', projectId);
      }

      const { data: tenderResult, error: tenderError } = await query;

      if (!tenderError && tenderResult && tenderResult.length > 0) {
        setData(tenderResult.map(mapRequirementRow));
        return;
      }

      let reqQuery = supabase.from('requirements').select('*');
      if (projectId) {
        reqQuery = reqQuery.eq('project_id', projectId);
      }

      const { data: result, error: supabaseError } = await reqQuery;

      if (!supabaseError && result && result.length > 0) {
        setData(result.map(mapRequirementRow));
        return;
      }

      const cached = projectId ? getPipelineCache(projectId) : null;
      if (cached?.aiResult) {
        const fromAi = [
          ...cached.aiResult.analysis.mandatory_requirements.map((r) => ({
            text: r.text,
            mandatory: true,
            category: 'Mandatory',
          })),
          ...cached.aiResult.analysis.technical_requirements.map((r) => ({
            text: r.text,
            mandatory: false,
            category: 'Technical',
          })),
        ].filter((r) => r.text?.trim());

        if (fromAi.length > 0) {
          setData(
            fromAi.map((req, idx) =>
              mapRequirementRow(
                {
                  id: `cache-${idx}`,
                  requirement_text: req.text,
                  category: req.category,
                  mandatory: req.mandatory,
                },
                idx,
              ),
            ),
          );
          return;
        }
      }

      if (supabaseError) throw supabaseError;
      setData([]);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unknown error'));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { data, loading, error, refetch: fetchData };
}

export function useProjects(limit = 10) {
  const [data, setData] = useState<ProjectRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const { data: result, error: supabaseError } = await safeSelect<ProjectRow>(
        'projects',
        PROJECT_SELECT_SETS,
        { order: [{ column: 'created_at', ascending: false }], limit },
      );

      if (supabaseError) throw supabaseError;
      setData((result as ProjectRow[]) ?? []);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unknown error'));
    } finally {
      setLoading(false);
    }
  }, [limit]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { data, loading, error, refetch: fetchData };
}

export function useLatestProject() {
  const [project, setProject] = useState<ProjectRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchLatest = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const selectedId = localStorage.getItem('selected_project_id');
      if (selectedId && selectedId !== 'undefined' && selectedId !== 'null') {
        const { data, error: selectError } = await safeSelect<ProjectRow>(
          'projects',
          PROJECT_SELECT_SETS,
          { eq: { column: 'id', value: selectedId }, maybeSingle: true },
        );

        if (!selectError && data?.[0]) {
          setProject(data[0]);
          return;
        }
      }

      const { data: byUpload, error: uploadError } = await safeSelect<ProjectRow>(
        'projects',
        PROJECT_SELECT_SETS,
        { order: [{ column: 'uploaded_at', ascending: false }], limit: 1, maybeSingle: true },
      );

      if (!uploadError && byUpload?.[0]) {
        setProject(byUpload[0]);
        localStorage.setItem('selected_project_id', byUpload[0].id);
        return;
      }

      const { data: fallback, error: fallbackError } = await safeSelect<ProjectRow>(
        'projects',
        PROJECT_SELECT_SETS,
        { order: [{ column: 'created_at', ascending: false }], limit: 1, maybeSingle: true },
      );

      if (fallbackError) throw fallbackError;
      const res = fallback?.[0] ?? null;
      if (res) {
        setProject(res);
        localStorage.setItem('selected_project_id', res.id);
        return;
      }

      const cached = getLatestPipelineCache();
      if (cached) {
        const budget = cached.aiResult.analysis.budget;
        setProject({
          id: cached.projectId,
          title:
            cached.aiResult.analysis.scope_of_work?.[0]?.slice(0, 120) ?? 'Uploaded Tender (local)',
          client: 'Extracted from tender document',
          deadline: new Date().toISOString().split('T')[0],
          budget_min: budget?.min ?? 0,
          budget_max: budget?.max ?? budget?.min ?? 0,
          status: 'ready',
          compliance_score: cached.matchStats.overallScore,
          win_probability: cached.winProbability,
          extracted_text: cached.extractedText ?? null,
          ai_analysis: cached.aiResult.analysis,
        });
        localStorage.setItem('selected_project_id', cached.projectId);
        return;
      }

      setProject(null);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unknown error'));
      setProject(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLatest();
  }, [fetchLatest]);

  // Subscribe to realtime project updates so dashboard refreshes automatically
  useEffect(() => {
    const channel = supabase
      .channel('projects-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'projects' }, () => {
        fetchLatest();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchLatest]);

  return { project, loading, error, refetch: fetchLatest };
}


export function useLatestProposal(projectId?: string | null) {
  const [proposal, setProposal] = useState<ProposalRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchProposal = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      let query = supabase.from('proposals').select('*').order('created_at', { ascending: false }).limit(1);

      if (projectId) {
        query = supabase
          .from('proposals')
          .select('*')
          .eq('project_id', projectId)
          .order('created_at', { ascending: false })
          .limit(1);
      }

      const { data, error: supabaseError } = await query.maybeSingle();
      if (supabaseError) throw supabaseError;

      if (data && !data.executive_summary && data.content?.startsWith('{')) {
        try {
          const parsed = JSON.parse(data.content);
          setProposal({ ...data, ...parsed.proposal, ai_insights: parsed.analysis });
          return;
        } catch {
          // use raw row
        }
      }

      if (data) {
        setProposal(data as ProposalRow | null);
        return;
      }

      const cached = projectId ? getPipelineCache(projectId) : null;
      if (cached?.proposalContent) {
        setProposal({
          id: `cache-${cached.projectId}`,
          project_id: cached.projectId,
          title: `Proposal — ${cached.aiResult.analysis.scope_of_work?.[0]?.slice(0, 80) ?? 'Tender'}`,
          content: cached.proposalContent,
          word_count: cached.proposalContent.split(/\s+/).filter(Boolean).length,
          status: 'draft',
          executive_summary: cached.aiResult.proposal.executive_summary,
          technical_response: cached.aiResult.proposal.technical_response,
          project_methodology: cached.aiResult.proposal.project_methodology,
          relevant_experience: cached.aiResult.proposal.relevant_experience,
          compliance_statement: cached.aiResult.proposal.compliance_statement,
          risk_management_plan: cached.aiResult.proposal.risk_management_plan,
          implementation_strategy: cached.aiResult.proposal.implementation_strategy,
          project_timeline: cached.aiResult.proposal.project_timeline,
          conclusion: cached.aiResult.proposal.conclusion,
          ai_insights: cached.aiResult.analysis,
          capability_match_stats: cached.matchStats as Record<string, number>,
        });
        return;
      }

      setProposal(null);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unknown error'));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchProposal();
  }, [fetchProposal]);

  return { proposal, loading, error, refetch: fetchProposal };
}

export function useDashboardMetrics() {
  const [metrics, setMetrics] = useState<DashboardMetrics>({
    totalBids: 0,
    wonBids: 0,
    activeBids: 0,
    winRate: 0,
    complianceRate: 0,
    totalValue: 0,
    avgWinProbability: 0,
    totalCapabilities: 0,
    strongCapabilities: 0,
    partialCapabilities: 0,
    gapCapabilities: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const [
        { data: bidHistory },
        { data: capabilities },
        { data: projects, error: projError },
        { data: winScores, error: winError },
      ] = await Promise.all([
        safeSelect<BidHistoryItem>('bid_history', [
          'id, month, year, bid_count, win_count, win_rate, total_value, category',
          'id, month, year, bid_count, win_count',
          '*',
        ]),
        safeSelect<CapabilityItem>('capability_library', ['id, title, relevance_score', '*']),
        safeSelect<Record<string, unknown>>('projects', PROJECT_METRICS_SELECT_SETS),
        safeSelect<{ final_score: number }>('win_probability_scores', ['final_score', '*']),
      ]);

      if (projError) throw projError;

      const totalBids = bidHistory?.reduce((sum, b) => sum + b.bid_count, 0) || 0;
      const wonBids = bidHistory?.reduce((sum, b) => sum + b.win_count, 0) || 0;
      const totalValue = bidHistory?.reduce((sum, b) => sum + (b.total_value || 0), 0) || 0;
      const winRate = totalBids > 0 ? Math.round((wonBids / totalBids) * 1000) / 10 : 0;

      const totalCapabilities = capabilities?.length || 0;
      const strongCapabilities =
        capabilities?.filter((c) => Number(c.relevance_score ?? 0) >= 90).length || 0;
      const partialCapabilities =
        capabilities?.filter((c) => {
          const s = Number(c.relevance_score ?? 0);
          return s >= 80 && s < 90;
        }).length || 0;
      const gapCapabilities =
        capabilities?.filter((c) => Number(c.relevance_score ?? 0) < 80).length || 0;

      const projectList = (projects ?? []) as Array<{
        status?: string;
        compliance_score?: number;
        win_probability?: number;
      }>;
      const activeBids = projectList.filter((p) =>
        ['analyzing', 'ready', 'draft', 'processing'].includes(p.status ?? ''),
      ).length;

      const avgCompliance =
        projectList.length > 0
          ? projectList.reduce((s, p) => s + Number(p.compliance_score || 0), 0) / projectList.length
          : totalCapabilities > 0
          ? Math.round((strongCapabilities / totalCapabilities) * 1000) / 10
          : 0;

      // Prefer win_probability_scores table, fallback to projects.win_probability
      let avgWinProb = 0;
      if (!winError && winScores && winScores.length > 0) {
        avgWinProb = Math.round(
          winScores.reduce((s, w) => s + Number(w.final_score || 0), 0) / winScores.length,
        );
      } else if (projectList.length > 0) {
        avgWinProb = Math.round(
          projectList.reduce((s, p) => s + Number(p.win_probability || 0), 0) / projectList.length,
        );
      } else if (bidHistory && bidHistory.length > 0) {
        avgWinProb = Math.round(
          bidHistory.reduce((sum, b) => sum + Number(b.win_rate), 0) / bidHistory.length,
        );
      }

      setMetrics({
        totalBids: totalBids + projectList.length,
        wonBids,
        activeBids: activeBids || Math.max(1, Math.round(totalBids * 0.15)),
        winRate,
        complianceRate: Math.round(avgCompliance * 10) / 10,
        totalValue,
        avgWinProbability: avgWinProb,
        totalCapabilities,
        strongCapabilities,
        partialCapabilities,
        gapCapabilities,
      });
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unknown error'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { metrics, loading, error, refetch: fetchData };
}

export function useCapabilityMatching(requirements: TenderRequirement[] | null) {
  const [matchResults, setMatchResults] = useState<MatchResult[]>([]);
  const [matchStats, setMatchStats] = useState({
    matched: 0,
    partial: 0,
    gap: 0,
    overallScore: 0,
    mandatoryCompliance: 0,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    async function performMatching() {
      if (!requirements || requirements.length === 0) {
        setMatchResults([]);
        setMatchStats({ matched: 0, partial: 0, gap: 0, overallScore: 0, mandatoryCompliance: 0 });
        return;
      }

      try {
        setLoading(true);
        setError(null);

        const { data: capabilities } = await safeSelect<CapabilityItem>(
          'capability_library',
          [
            'id, title, description, type, relevance_score, details, domain, client_type, certification_type, project_summary, keywords',
            'id, title, description, type, relevance_score, domain, keywords',
            '*',
          ],
        );

        const results = runFullMatching(requirements, (capabilities ?? []) as CapabilityItem[]);
        const stats = calculateOverallMatchStats(results);

        setMatchResults(results);
        setMatchStats(stats);
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Unknown error'));
      } finally {
        setLoading(false);
      }
    }

    performMatching();
  }, [requirements]);

  return { matchResults, matchStats, loading, error };
}

/** Fetch the compliance matrix rows persisted to Supabase for a project */
export function useComplianceMatrix(projectId?: string | null) {
  const [data, setData] = useState<ComplianceMatrixRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchData = useCallback(async () => {
    if (!projectId) {
      setData(null);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const { data: result, error: supabaseError } = await supabase
        .from('compliance_matrix')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: true });

      if (!supabaseError && result && result.length > 0) {
        setData(result as ComplianceMatrixRow[]);
        return;
      }

      const cached = projectId ? getPipelineCache(projectId) : null;
      if (cached?.complianceMatrix?.length) {
        setData(cached.complianceMatrix);
        return;
      }

      if (supabaseError) throw supabaseError;
      setData([]);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unknown error'));
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { data, loading, error, refetch: fetchData };
}

/** Fetch the win probability score persisted to Supabase for a project */
export function useWinScore(projectId?: string | null) {
  const [score, setScore] = useState<WinScoreRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchScore = useCallback(async () => {
    if (!projectId) {
      setScore(null);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const { data, error: supabaseError } = await supabase
        .from('win_probability_scores')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!supabaseError && data) {
        setScore(data as WinScoreRow);
        return;
      }

      const cached = projectId ? getPipelineCache(projectId) : null;
      if (cached?.winScore) {
        setScore(cached.winScore);
        return;
      }

      if (supabaseError) throw supabaseError;
      setScore(null);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unknown error'));
      setScore(null);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchScore();
  }, [fetchScore]);

  return { score, loading, error, refetch: fetchScore };
}

export type {
  CapabilityItem,
  TenderRequirement,
  BidHistoryItem,
  DashboardMetrics,
  MatchResult,
  ComplianceMatrixRow,
  WinScoreRow,
};
