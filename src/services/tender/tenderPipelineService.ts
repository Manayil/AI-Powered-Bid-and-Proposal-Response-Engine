import { supabase } from '../../lib/supabase';
import { analyzeTender } from '../ai/deepseekService';
import { matchCapabilities } from '../matching/capabilityMatcherService';
import { saveWinScore } from '../winProbability/winScoreService';
import { calculateWinProbability } from '../winProbability/winProbabilityService';

import { saveComplianceMatrix } from '../compliance/complianceMatrixService';
import { extractDocumentText } from './docExtractionService';
import { insertProjectSafely, updateProjectAfterPipeline } from '../../lib/projectInsert';
import { savePipelineCache } from '../../lib/pipelineCache';
import type { ComplianceMatrixRow } from '../compliance/complianceMatrixService';
import type { WinScoreRow } from '../winProbability/winScoreService';
import type { DeepSeekResult } from '../../types/deepseek';
import type { MatchResult } from '../../utils/capabilityMatcher';

export interface PipelineResult {
  projectId: string;
  storagePath: string | null;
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
}

export type PipelineStage =
  | 'extracting'
  | 'uploading'
  | 'analyzing'
  | 'matching'
  | 'saving'
  | 'complete';

export interface PipelineOptions {
  /** Called each time the pipeline advances to a new stage */
  onStageChange?: (stage: PipelineStage, progress: number) => void;
}

const STAGE_PROGRESS: Record<PipelineStage, number> = {
  extracting: 10,
  uploading: 25,
  analyzing: 50,
  matching: 70,
  saving: 88,
  complete: 100,
};

function notify(
  onStageChange: PipelineOptions['onStageChange'],
  stage: PipelineStage,
) {
  onStageChange?.(stage, STAGE_PROGRESS[stage]);
}


function deriveTitle(fileName: string, analysis: DeepSeekResult['analysis']): string {
  const baseName = fileName.replace(/\.[^.]+$/, '').replace(/[_-]/g, ' ');
  if (analysis.scope_of_work?.[0]) {
    return analysis.scope_of_work[0].slice(0, 120);
  }
  return baseName || 'Uploaded Tender';
}

async function uploadToStorage(file: File): Promise<string> {
  const filePath = `tenders/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const { error } = await supabase.storage
    .from('tenders')
    .upload(filePath, file, { cacheControl: '3600', upsert: false });

  if (error) {
    // Non-fatal: continue without storage path
    console.warn('[Pipeline] Storage upload failed (continuing):', error.message);
    return '';
  }
  return filePath;
}

async function saveRequirements(
  projectId: string,
  aiResult: DeepSeekResult,
  matchResults: MatchResult[],
): Promise<void> {
  const matchByText = new Map(matchResults.map((r) => [r.requirementText, r]));

  const allReqs = [
    ...aiResult.analysis.mandatory_requirements.map((r) => ({
      text: r.text,
      mandatory: true,
      category: 'Mandatory',
    })),
    ...aiResult.analysis.technical_requirements.map((r) => ({
      text: r.text,
      mandatory: false,
      category: 'Technical',
    })),
  ].filter((r) => r.text?.trim());

  if (allReqs.length === 0) return;

  await supabase.from('tender_requirements').delete().eq('project_id', projectId);
  await supabase.from('requirements').delete().eq('project_id', projectId);

  const tenderRows = allReqs.map((req) => {
    const match = matchByText.get(req.text);
    const status =
      match?.status === 'matched'
        ? 'compliant'
        : match?.status === 'partial'
        ? 'partial'
        : match?.status === 'gap'
        ? 'gap'
        : 'pending';

    return {
      project_id: projectId,
      requirement_text: req.text,
      category: req.category,
      mandatory: req.mandatory,
      status,
      weight: req.mandatory ? 1.5 : 1,
      keywords: req.text
        .toLowerCase()
        .split(/\W+/)
        .filter((w) => w.length > 4)
        .slice(0, 8),
    };
  });

  const requirementRows = allReqs.map((req) => {
    const match = matchByText.get(req.text);
    return {
      project_id: projectId,
      category: req.category,
      description: req.text,
      mandatory: req.mandatory,
      status:
        match?.status === 'matched'
          ? 'compliant'
          : match?.status === 'partial'
          ? 'partial'
          : match?.status === 'gap'
          ? 'gap'
          : 'pending',
      evidence: match?.matchedCapabilities?.[0]?.capability?.title ?? null,
      notes: match
        ? `${match.matchPercentage}% match, ${match.confidenceScore}% confidence`
        : null,
    };
  });

  const [{ error: tenderErr }, { error: reqErr }] = await Promise.all([
    supabase.from('tender_requirements').insert(tenderRows),
    supabase.from('requirements').insert(requirementRows),
  ]);

  if (tenderErr) console.warn('[Pipeline] tender_requirements save:', tenderErr.message);
  if (reqErr) console.warn('[Pipeline] requirements save:', reqErr.message);
}

async function saveProposal(
  projectId: string,
  aiResult: DeepSeekResult,
  matchStats: PipelineResult['matchStats'],
  matchResults: MatchResult[],
): Promise<void> {
  const proposal = aiResult.proposal;
  const content = [
    proposal.executive_summary,
    proposal.technical_response,
    proposal.project_methodology,
    proposal.relevant_experience,
    proposal.compliance_statement,
    proposal.risk_management_plan,
    proposal.implementation_strategy,
    proposal.project_timeline,
    proposal.conclusion,
  ]
    .filter(Boolean)
    .join('\n\n');

  const wordCount = content.split(/\s+/).filter(Boolean).length;

  const extendedRow = {
    project_id: projectId,
    title: `Proposal — ${deriveTitle('', aiResult.analysis)}`,
    content,
    word_count: wordCount,
    status: 'draft',
    executive_summary: proposal.executive_summary,
    technical_response: proposal.technical_response,
    project_methodology: proposal.project_methodology,
    relevant_experience: proposal.relevant_experience,
    compliance_statement: proposal.compliance_statement,
    risk_management_plan: proposal.risk_management_plan,
    implementation_strategy: proposal.implementation_strategy,
    project_timeline: proposal.project_timeline,
    conclusion: proposal.conclusion,
    ai_insights: aiResult.analysis,
    capability_match_stats: matchStats,
    capability_match_results: matchResults,
  };

  const { error } = await supabase.from('proposals').insert([extendedRow]);

  if (!error) return;

  // Fallback to base schema
  const baseRow = {
    project_id: projectId,
    title: `Proposal — ${deriveTitle('', aiResult.analysis)}`,
    content: JSON.stringify({ proposal, analysis: aiResult.analysis, matchStats, matchResults }),
    word_count: wordCount,
    status: 'draft',
  };

  const { error: baseError } = await supabase.from('proposals').insert([baseRow]);
  if (baseError) {
    console.warn('[Pipeline] Proposal fallback save failed:', baseError.message);
  }
}

export async function runTenderPipeline(
  file: File,
  options: PipelineOptions = {},
): Promise<PipelineResult> {
  const { onStageChange } = options;

  // Stage 1: Extract text
  notify(onStageChange, 'extracting');
  const extractedText = await extractDocumentText(file);

  if (!extractedText || extractedText.trim().length < 10) {
    throw new Error(
      'Could not extract readable text from this document. Please use a text-based PDF or DOCX file.',
    );
  }

  // Stage 2: Upload to storage
  notify(onStageChange, 'uploading');
  const storagePath = await uploadToStorage(file);

  // Stage 3: AI Analysis
  notify(onStageChange, 'analyzing');
  const aiResult = await analyzeTender(extractedText, { fileName: file.name });

  let projectId: string;
  try {
    projectId = await insertProjectSafely(file, storagePath || null, extractedText, aiResult);
  } catch (insertError) {
    console.warn('[Pipeline] Project DB insert failed — continuing with local cache:', insertError);
    projectId = `local-${Date.now()}`;
  }

  // Stage 4: Capability Matching
  notify(onStageChange, 'matching');
  const reqs = [
    ...aiResult.analysis.mandatory_requirements.map((r) => r.text),
    ...aiResult.analysis.technical_requirements.map((r) => r.text),
  ].filter(Boolean);

  const { results: matchResults, stats: rawStats } = await matchCapabilities(reqs);
  const matchStats = rawStats ?? {
    matched: 0,
    partial: 0,
    gap: 0,
    overallScore: 0,
    mandatoryCompliance: 0,
  };

  // Stage 5: Save all results (skip DB writes for local-only projects)
  notify(onStageChange, 'saving');

  const isLocalProject = projectId.startsWith('local-');
  let winProbability: number;

  if (!isLocalProject) {
    await saveRequirements(projectId, aiResult, matchResults);
    await saveComplianceMatrix(projectId, matchResults);

    winProbability = await saveWinScore(
      projectId,
      {
        complianceScore: matchStats.mandatoryCompliance,
        coverageScore: matchStats.overallScore,
        mandatoryCompliance: matchStats.mandatoryCompliance,
        gapCount: matchStats.gap,
        totalRequirements: reqs.length,
      },
      matchStats,
      matchResults,
    );

    await saveProposal(projectId, aiResult, matchStats, matchResults);
    await updateProjectAfterPipeline(projectId, matchStats, winProbability, aiResult);
  } else {
    winProbability = calculateWinProbability({
      complianceScore: matchStats.mandatoryCompliance,
      coverageScore: matchStats.overallScore,
      mandatoryCompliance: matchStats.mandatoryCompliance,
      gapCount: matchStats.gap,
      totalRequirements: reqs.length,
    });
  }

  const complianceRows: ComplianceMatrixRow[] = matchResults.map((result) => ({
    project_id: projectId,
    requirement_id: result.requirementId,
    requirement_text: result.requirementText,
    category: result.category ?? null,
    mandatory: result.mandatory ?? false,
    status:
      result.status === 'matched'
        ? 'pass'
        : result.status === 'partial'
        ? 'partial'
        : 'fail',
    evidence: result.matchedCapabilities[0]?.capability?.title ?? 'No matching capability found',
    gap_analysis:
      result.status === 'matched'
        ? 'Requirement fully met by existing capability.'
        : result.status === 'partial'
        ? `Partial coverage (${result.matchPercentage}%).`
        : 'No matching capability found.',
    match_percentage: result.matchPercentage,
    confidence_score: result.confidenceScore,
  }));

  const winScoreRow: WinScoreRow = {
    project_id: projectId,
    final_score: winProbability,
    recommendation:
      winProbability >= 70 ? 'GO' : winProbability >= 50 ? 'CONDITIONAL' : 'NO_GO',
    compliance_score: matchStats.mandatoryCompliance,
    coverage_score: matchStats.overallScore,
    mandatory_compliance: matchStats.mandatoryCompliance,
    gap_count: matchStats.gap,
    total_requirements: reqs.length,
    historical_win_rate: 55,
    budget_alignment: 70,
    factors: {
      compliance: matchStats.mandatoryCompliance,
      coverage: matchStats.overallScore,
      mandatory: matchStats.mandatoryCompliance,
    },
    strengths: [],
    weaknesses: [],
  };

  const proposalContent = [
    aiResult.proposal.executive_summary,
    aiResult.proposal.technical_response,
    aiResult.proposal.project_methodology,
    aiResult.proposal.relevant_experience,
    aiResult.proposal.compliance_statement,
    aiResult.proposal.risk_management_plan,
    aiResult.proposal.implementation_strategy,
    aiResult.proposal.project_timeline,
    aiResult.proposal.conclusion,
  ]
    .filter(Boolean)
    .join('\n\n');

  savePipelineCache({
    projectId,
    savedAt: Date.now(),
    extractedText,
    aiResult,
    matchResults,
    matchStats,
    winProbability,
    complianceMatrix: complianceRows,
    winScore: winScoreRow,
    proposalContent,
  });

  notify(onStageChange, 'complete');

  return {
    projectId,
    storagePath: storagePath || null,
    aiResult,
    matchResults,
    matchStats,
    winProbability,
  };
}
