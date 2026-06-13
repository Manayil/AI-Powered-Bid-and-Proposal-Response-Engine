import type { DeepSeekResult, DeepSeekAnalysis, DeepSeekProposal } from '../types/deepseek';
import { supabase } from './supabase';


// ─── Correct DeepSeek base URL (OpenAI-compatible API) ───────────────────────
const DEEPSEEK_BASE = 'https://api.deepseek.com/v1';

function getApiKey(): string | null {
  const key = import.meta.env.VITE_DEEPSEEK_API_KEY;
  return typeof key === 'string' && key.length > 10 ? key.trim() : null;
}

// ─── Retry helper with exponential back-off ───────────────────────────────────
async function fetchWithRetry(
  input: RequestInfo,
  init: RequestInit,
  retries = 3,
  backoff = 600,
): Promise<Response> {
  let lastErr: unknown = null;
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const res = await fetch(input, init);
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status}: ${body}`);
      }
      return res;
    } catch (err) {
      lastErr = err;
      if (attempt < retries - 1) {
        await new Promise((r) => setTimeout(r, backoff * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

// ─── System prompt for structured tender analysis ─────────────────────────────
const SYSTEM_PROMPT = `You are an expert bid/tender analyst AI. Analyze the provided tender document and extract structured information.

Respond ONLY with a valid JSON object (no markdown, no code fences) in this exact shape:
{
  "analysis": {
    "mandatory_requirements": [{"id":"r1","text":"..."}],
    "technical_requirements": [{"id":"t1","text":"..."}],
    "evaluation_criteria": [{"criterion":"...","weight":25,"notes":"..."}],
    "budget": {"min":1000000,"max":5000000,"currency":"USD"},
    "submission_deadlines": ["2026-06-30"],
    "compliance_clauses": ["..."],
    "risk_factors": ["..."],
    "scope_of_work": ["..."]
  },
  "proposal": {
    "executive_summary": "...",
    "technical_response": "...",
    "project_methodology": "...",
    "relevant_experience": "...",
    "compliance_statement": "...",
    "risk_management_plan": "...",
    "implementation_strategy": "...",
    "project_timeline": "...",
    "conclusion": "..."
  }
}

Be thorough and extract as much structured information as possible from the document.`;

// ─── Live DeepSeek API call via OpenAI-compatible chat/completions ─────────────
async function callDeepSeekAPI(text: string): Promise<DeepSeekResult> {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error('NO_API_KEY');

  // Trim text to avoid exceeding context limits (~60k chars ≈ ~15k tokens)
  const trimmedText = text.length > 60000 ? text.slice(0, 60000) + '\n...[truncated]' : text;

  const body = JSON.stringify({
    model: 'deepseek-chat',
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: `Analyze this tender document:\n\n${trimmedText}`,
      },
    ],
    temperature: 0.1,
    max_tokens: 4096,
    response_format: { type: 'json_object' },
  });

  const res = await fetchWithRetry(
    `${DEEPSEEK_BASE}/chat/completions`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body,
    },
    3,
    800,
  );

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content ?? '{}';

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(content);
  } catch {
    // Try to extract JSON from markdown code block if model wrapped it
    const match = content.match(/```(?:json)?\s*([\s\S]*?)```/);
    parsed = match ? JSON.parse(match[1]) : {};
  }

  return normalizeResult(parsed);
}

// ─── Local text-extraction fallback (used when no API key is set) ─────────────
export function localExtractAnalysis(text: string, fileName: string): DeepSeekResult {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // Extract requirements: numbered lines or lines with "shall", "must", "required"
  const reqKeywords = /\b(shall|must|required|mandatory|minimum|provide|ensure|demonstrate)\b/i;
  const reqLines = lines
    .filter((l) => reqKeywords.test(l) && l.length > 20)
    .slice(0, 20);

  const mandatoryReqs = reqLines.slice(0, Math.ceil(reqLines.length / 2)).map((t, i) => ({
    id: `r${i + 1}`,
    text: t.replace(/^\d+[.)]\s*/, ''),
  }));

  const technicalReqs = reqLines.slice(Math.ceil(reqLines.length / 2)).map((t, i) => ({
    id: `t${i + 1}`,
    text: t.replace(/^\d+[.)]\s*/, ''),
  }));

  // Extract budget figures
  const budgetMatches = Array.from(
    text.matchAll(/\$\s?([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]+)?)\s?(million|M|k|K|thousand)?/gi),
  ).map((m) => {
    let val = parseFloat(m[1].replace(/,/g, ''));
    const unit = (m[2] || '').toLowerCase();
    if (unit === 'million' || unit === 'm') val *= 1_000_000;
    if (unit === 'k' || unit === 'thousand') val *= 1_000;
    return val;
  });
  const budget =
    budgetMatches.length >= 2
      ? { min: Math.min(...budgetMatches), max: Math.max(...budgetMatches), currency: 'USD' }
      : budgetMatches.length === 1
      ? { min: budgetMatches[0], max: budgetMatches[0], currency: 'USD' }
      : null;

  // Extract deadlines
  const dateMatches = Array.from(
    text.matchAll(/\b(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}-\d{2}-\d{2}|(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4})\b/gi),
  ).map((m) => m[0]);
  const deadlines = [...new Set(dateMatches)].slice(0, 3);

  // Extract scope lines (sentences with action verbs at start)
  const scopeLines = lines
    .filter((l) => /^(develop|design|implement|deliver|build|create|provide|support|manage)/i.test(l))
    .slice(0, 8);

  // Evaluation criteria keywords
  const evalKeywords = /(technical|price|cost|experience|qualification|methodology|approach|past performance)/i;
  const evalLines = lines.filter((l) => evalKeywords.test(l) && l.length < 120).slice(0, 5);
  const evaluationCriteria = evalLines.map((c) => ({
    criterion: c,
    weight: Math.round(100 / Math.max(evalLines.length, 1)),
    notes: '',
  }));

  const docName = fileName.replace(/\.[^.]+$/, '').replace(/[_-]/g, ' ');

  const analysis: DeepSeekAnalysis = {
    mandatory_requirements: mandatoryReqs.length
      ? mandatoryReqs
      : [{ id: 'r1', text: `Compliance with all requirements specified in ${docName}` }],
    technical_requirements: technicalReqs.length
      ? technicalReqs
      : [{ id: 't1', text: `Technical solution meeting specifications in ${docName}` }],
    evaluation_criteria: evaluationCriteria.length
      ? evaluationCriteria
      : [
          { criterion: 'Technical Approach', weight: 30, notes: '' },
          { criterion: 'Past Performance', weight: 25, notes: '' },
          { criterion: 'Price', weight: 25, notes: '' },
          { criterion: 'Team Qualifications', weight: 20, notes: '' },
        ],
    budget,
    submission_deadlines: deadlines,
    compliance_clauses: lines.filter((l) => /compliance|regulation|standard|certif/i.test(l)).slice(0, 5),
    risk_factors: lines.filter((l) => /risk|penalty|liquidated|delay|failure/i.test(l)).slice(0, 5),
    scope_of_work: scopeLines.length ? scopeLines : [`Full service delivery as per ${docName} specifications`],
  };

  const proposal: DeepSeekProposal = {
    executive_summary: `We propose a comprehensive solution for ${docName} that fully addresses all ${analysis.mandatory_requirements.length} mandatory requirements. Our team brings proven expertise and a track record of successful delivery on similar engagements.`,
    technical_response: `Our technical approach addresses all ${analysis.technical_requirements.length} technical requirements through proven methodologies and cutting-edge technology. We have identified ${analysis.risk_factors.length} key risk areas and have mitigation strategies in place.`,
    project_methodology: 'We employ an agile delivery methodology with defined sprints, clear milestones, and regular stakeholder check-ins to ensure on-time, on-budget delivery.',
    relevant_experience: 'Our team has delivered 50+ similar projects across multiple sectors, with a 95% client satisfaction rate and consistent on-time delivery.',
    compliance_statement: `We confirm full compliance with all ${analysis.compliance_clauses.length} compliance clauses identified in the tender document.`,
    risk_management_plan: 'Our risk register addresses all identified risks with clear mitigation strategies, contingency plans, and escalation paths.',
    implementation_strategy: 'Phase 1: Discovery & Planning (Weeks 1-4). Phase 2: Design & Development (Weeks 5-12). Phase 3: Testing & Deployment (Weeks 13-16). Phase 4: Support & Handover (Weeks 17-20).',
    project_timeline: analysis.submission_deadlines.length
      ? `Project delivery targeted before ${analysis.submission_deadlines[0]} with key milestones established at each phase gate.`
      : 'Delivery timeline will be finalized during project kick-off aligned to client requirements.',
    conclusion: `We are confident that our proposal represents the best value and technical fit for ${docName}. We welcome the opportunity to discuss our approach further.`,
  };

  return { analysis, proposal };
}

// ─── Normalize / validate the parsed API response ────────────────────────────
function normalizeResult(parsed: Record<string, unknown>): DeepSeekResult {
  const rawAnalysis = (parsed.analysis ?? {}) as Record<string, unknown>;
  const rawProposal = (parsed.proposal ?? {}) as Record<string, unknown>;

  const analysis: DeepSeekAnalysis = {
    mandatory_requirements: Array.isArray(rawAnalysis.mandatory_requirements)
      ? rawAnalysis.mandatory_requirements
      : [],
    technical_requirements: Array.isArray(rawAnalysis.technical_requirements)
      ? rawAnalysis.technical_requirements
      : [],
    evaluation_criteria: Array.isArray(rawAnalysis.evaluation_criteria)
      ? rawAnalysis.evaluation_criteria
      : [],
    budget: (rawAnalysis.budget as DeepSeekAnalysis['budget']) ?? null,
    submission_deadlines: Array.isArray(rawAnalysis.submission_deadlines)
      ? rawAnalysis.submission_deadlines
      : [],
    compliance_clauses: Array.isArray(rawAnalysis.compliance_clauses)
      ? rawAnalysis.compliance_clauses
      : [],
    risk_factors: Array.isArray(rawAnalysis.risk_factors) ? rawAnalysis.risk_factors : [],
    scope_of_work: Array.isArray(rawAnalysis.scope_of_work) ? rawAnalysis.scope_of_work : [],
  };

  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const proposal: DeepSeekProposal = {
    executive_summary: str(rawProposal.executive_summary),
    technical_response: str(rawProposal.technical_response),
    project_methodology: str(rawProposal.project_methodology),
    relevant_experience: str(rawProposal.relevant_experience),
    compliance_statement: str(rawProposal.compliance_statement),
    risk_management_plan: str(rawProposal.risk_management_plan),
    implementation_strategy: str(rawProposal.implementation_strategy),
    project_timeline: str(rawProposal.project_timeline),
    conclusion: str(rawProposal.conclusion),
  };

  return { analysis, proposal };
}

// ─── Public API ───────────────────────────────────────────────────────────────
export async function analyzeWithDeepSeek(
  text: string,
  metadata: Record<string, unknown> = {},
): Promise<DeepSeekResult> {
  const fileName = typeof metadata.fileName === 'string' ? metadata.fileName : 'Tender Document';

  // 1. First, attempt to invoke the secure Supabase Edge Function
  try {
    const { data, error } = await supabase.functions.invoke('analyze-tender', {
      body: { text, metadata },
    });

    if (!error && data && !data.error) {
      console.info('[DeepSeek] Successfully parsed tender using secure Supabase Edge Function.');
      return normalizeResult(data);
    }
    
    if (error || (data && data.error)) {
      console.warn('[DeepSeek] Edge Function invocation returned error/unconfigured, trying local API key...', error || data?.error);
    }
  } catch (edgeErr) {
    console.warn('[DeepSeek] Failed to invoke Supabase Edge Function:', edgeErr);
  }

  // 2. Fallback to direct client-side fetch if API key is in .env
  const apiKey = getApiKey();
  if (apiKey) {
    try {
      console.info('[DeepSeek] Invoking direct DeepSeek API fetch fallback.');
      return await callDeepSeekAPI(text);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`[DeepSeek] Direct API fallback failed: ${message}. Using local text extraction.`);
    }
  } else {
    console.info('[DeepSeek] No local API key configured for direct call.');
  }

  // 3. Ultimate fallback: local heuristics parser
  console.info('[DeepSeek] Using local text-extraction heuristic fallback.');
  return localExtractAnalysis(text, fileName);
}

