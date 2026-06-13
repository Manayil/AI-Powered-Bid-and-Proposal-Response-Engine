export interface DeepSeekAnalysis {
  mandatory_requirements: Array<{ id: string; text: string }>;
  technical_requirements: Array<{ id: string; text: string }>;
  evaluation_criteria: Array<{ criterion: string; weight?: number; notes?: string }>;
  budget: { min?: number; max?: number; currency?: string } | null;
  submission_deadlines: string[];
  compliance_clauses: string[];
  risk_factors: string[];
  scope_of_work: string[];
  insights?: Record<string, unknown>;
}

export interface DeepSeekProposal {
  executive_summary: string;
  technical_response: string;
  project_methodology: string;
  relevant_experience: string;
  compliance_statement: string;
  risk_management_plan: string;
  implementation_strategy: string;
  project_timeline: string;
  conclusion: string;
}

export interface DeepSeekResult {
  analysis: DeepSeekAnalysis;
  proposal: DeepSeekProposal;
}
