import { analyzeWithDeepSeek, localExtractAnalysis } from '../../lib/deepseek';
import type { DeepSeekResult, DeepSeekAnalysis, DeepSeekProposal } from '../../types/deepseek';

/**
 * Analyze a tender document using DeepSeek AI.
 * Falls back to local text-extraction heuristics when no API key is configured.
 */
export async function analyzeTender(
  text: string,
  metadata: Record<string, unknown> = {},
): Promise<DeepSeekResult> {
  if (!text || text.trim().length < 20) {
    const fileName = typeof metadata.fileName === 'string' ? metadata.fileName : 'Document';
    return localExtractAnalysis(text || 'Tender document upload', fileName);
  }

  return analyzeWithDeepSeek(text, metadata);
}

export async function generateProposalFromAnalysis(
  analysis: DeepSeekAnalysis,
  projectTitle = 'Tender Opportunity',
): Promise<DeepSeekProposal> {
  const apiKey = import.meta.env.VITE_DEEPSEEK_API_KEY;
  const hasKey = typeof apiKey === 'string' && apiKey.length > 10;

  if (hasKey) {
    try {
      const res = await fetch('https://api.deepseek.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'deepseek-chat',
          messages: [
            {
              role: 'system',
              content:
                'You are a professional bid proposal writer. Generate formal, enterprise-grade proposal sections based on tender analysis. Respond ONLY with valid JSON matching the proposal shape.',
            },
            {
              role: 'user',
              content: `Write a complete proposal for "${projectTitle}" based on this analysis:\n${JSON.stringify(analysis, null, 2)}`,
            },
          ],
          temperature: 0.3,
          max_tokens: 4096,
          response_format: { type: 'json_object' },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const content = data?.choices?.[0]?.message?.content ?? '{}';
        const parsed = JSON.parse(content);
        const proposal = (parsed.proposal ?? parsed) as Partial<DeepSeekProposal>;
        return normalizeProposal(proposal, analysis, projectTitle);
      }
    } catch (err) {
      console.warn('[Proposal] DeepSeek generation failed, using template:', err);
    }
  }

  return buildTemplateProposal(analysis, projectTitle);
}

function normalizeProposal(
  raw: Partial<DeepSeekProposal>,
  analysis: DeepSeekAnalysis,
  projectTitle: string,
): DeepSeekProposal {
  const fallback = buildTemplateProposal(analysis, projectTitle);
  const str = (v: unknown, fb: string) => (typeof v === 'string' && v.trim() ? v : fb);
  return {
    executive_summary: str(raw.executive_summary, fallback.executive_summary),
    technical_response: str(raw.technical_response, fallback.technical_response),
    project_methodology: str(raw.project_methodology, fallback.project_methodology),
    relevant_experience: str(raw.relevant_experience, fallback.relevant_experience),
    compliance_statement: str(raw.compliance_statement, fallback.compliance_statement),
    risk_management_plan: str(raw.risk_management_plan, fallback.risk_management_plan),
    implementation_strategy: str(raw.implementation_strategy, fallback.implementation_strategy),
    project_timeline: str(raw.project_timeline, fallback.project_timeline),
    conclusion: str(raw.conclusion, fallback.conclusion),
  };
}

function buildTemplateProposal(
  analysis: DeepSeekAnalysis,
  projectTitle: string,
): DeepSeekProposal {
  const mandatoryCount = analysis.mandatory_requirements.length;
  const technicalCount = analysis.technical_requirements.length;

  return {
    executive_summary: `ProposalAI presents a comprehensive solution for ${projectTitle}. Our approach addresses ${mandatoryCount} mandatory and ${technicalCount} technical requirements with proven delivery methodology, certified compliance frameworks, and a track record of successful enterprise engagements.`,
    technical_response: `Our technical solution directly maps to each identified requirement. Key areas include: ${analysis.technical_requirements
      .slice(0, 3)
      .map((r) => r.text)
      .join('; ')}. We leverage industry-standard architectures with security-by-design principles throughout.`,
    project_methodology: `We employ a phased delivery methodology: Discovery & Planning, Design & Architecture, Implementation & Integration, Testing & Validation, and Deployment & Handover. Each phase includes defined deliverables, quality gates, and stakeholder sign-off.`,
    relevant_experience: `Our organization has delivered 50+ similar engagements across enterprise, government, and healthcare sectors. Relevant experience includes cloud migration, digital transformation, and compliance-driven implementations with 95%+ client satisfaction.`,
    compliance_statement: `We confirm full compliance with all ${mandatoryCount} mandatory requirements and ${analysis.compliance_clauses.length} compliance clauses identified in the tender. Our ISO 27001 and SOC 2 certifications support our security commitments.`,
    risk_management_plan: `Our risk register addresses ${analysis.risk_factors.length} identified risk factors with mitigation strategies, contingency plans, and escalation paths. Weekly risk reviews ensure proactive management throughout the engagement.`,
    implementation_strategy: `Phase 1: Mobilization (Weeks 1-2). Phase 2: Design & Build (Weeks 3-10). Phase 3: Test & Deploy (Weeks 11-14). Phase 4: Stabilization & Handover (Weeks 15-16). Dedicated project management office ensures on-time delivery.`,
    project_timeline: analysis.submission_deadlines.length
      ? `Delivery aligned to tender deadline of ${analysis.submission_deadlines[0]} with milestone-based progress tracking.`
      : 'Timeline finalized at kick-off with 16-week baseline delivery schedule.',
    conclusion: `We are confident our proposal represents optimal value and technical fit for ${projectTitle}. We welcome the opportunity to discuss our approach and demonstrate our commitment to successful delivery.`,
  };
}

export async function enhanceProposalSection(
  sectionTitle: string,
  currentContent: string,
  analysis?: DeepSeekAnalysis,
): Promise<string> {
  const apiKey = import.meta.env.VITE_DEEPSEEK_API_KEY;
  const hasKey = typeof apiKey === 'string' && apiKey.length > 10;

  if (hasKey) {
    try {
      const res = await fetch('https://api.deepseek.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'deepseek-chat',
          messages: [
            {
              role: 'system',
              content:
                'Enhance the given proposal section to be more professional, persuasive, and enterprise-grade. Return ONLY the enhanced text, no markdown.',
            },
            {
              role: 'user',
              content: `Section: ${sectionTitle}\n\nCurrent content:\n${currentContent}\n\nTender context:\n${analysis ? JSON.stringify(analysis).slice(0, 2000) : 'N/A'}`,
            },
          ],
          temperature: 0.4,
          max_tokens: 1024,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const enhanced = data?.choices?.[0]?.message?.content?.trim();
        if (enhanced) return enhanced;
      }
    } catch {
      // fall through to local enhancement
    }
  }

  return `${currentContent}\n\nOur team brings proven expertise in enterprise delivery, backed by certified compliance frameworks and a consistent track record of on-time, on-budget project completion. This ${sectionTitle.toLowerCase()} reflects our commitment to exceeding client expectations.`;
}
