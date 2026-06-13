import { motion } from 'framer-motion';
import {
  FileText,
  Calendar,
  DollarSign,
  CheckCircle2,
  Clock,
  AlertTriangle,
  MessageSquare,
  ChevronRight,
  Loader2,
} from 'lucide-react';
import PageLayout from '../components/layout/PageLayout';
import GlassCard from '../components/ui/GlassCard';
import StatusBadge from '../components/ui/StatusBadge';
import { useLatestProject, useTenderRequirements } from '../hooks/useSupabase';
import type { DeepSeekAnalysis } from '../types/deepseek';

function formatCurrency(value: number, currency = 'USD') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export default function TenderAnalysisPage() {
  const { project, loading: projectLoading } = useLatestProject();
  const { data: requirements, loading: reqLoading } = useTenderRequirements(project?.id);

  const analysis = (project?.ai_analysis as DeepSeekAnalysis | null) ?? null;

  const tender = project
    ? {
        title: project.title || project.name || 'Uploaded Tender',
        client: project.client || 'Unknown Client',
        referenceNumber: project.reference || project.id.slice(0, 8).toUpperCase(),
        issueDate: project.created_at?.split('T')[0] || new Date().toISOString().split('T')[0],
        submissionDeadline: project.deadline || analysis?.submission_deadlines?.[0] || new Date().toISOString().split('T')[0],
        budgetRange: {
          min: Number(project.budget_min) || analysis?.budget?.min || 0,
          max: Number(project.budget_max) || analysis?.budget?.max || 0,
        },
        currency: project.currency || analysis?.budget?.currency || 'USD',
      }
    : null;

  const extractedRequirements =
    requirements && requirements.length > 0
      ? requirements.map((r) => ({
          id: r.id,
          category: r.category || 'General',
          requirement: r.requirement_text,
          priority: r.mandatory ? 'Mandatory' : 'Technical',
          details: r.requirement_text,
        }))
      : analysis
      ? [
          ...analysis.mandatory_requirements.map((r) => ({
            id: r.id,
            category: 'Mandatory',
            requirement: r.text,
            priority: 'Mandatory',
            details: r.text,
          })),
          ...analysis.technical_requirements.map((r) => ({
            id: r.id,
            category: 'Technical',
            requirement: r.text,
            priority: 'Technical',
            details: r.text,
          })),
        ]
      : [];

  const evaluationCriteria =
    analysis?.evaluation_criteria?.map((c) => ({
      criterion: c.criterion,
      weight: c.weight ?? 20,
      score: null,
    })) ?? [];

  const scopeInsights = analysis?.scope_of_work ?? [];
  const riskFactors = analysis?.risk_factors ?? [];

  const daysUntilDeadline = () => {
    if (!tender) return 0;
    const deadline = new Date(tender.submissionDeadline);
    const today = new Date();
    return Math.ceil((deadline.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  };

  const loading = projectLoading || reqLoading;

  if (loading) {
    return (
      <PageLayout title="Tender Analysis" subtitle="AI-extracted requirements and evaluation insights">
        <div className="flex items-center justify-center py-24 gap-3 text-muted-foreground">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
          Loading analysis data…
        </div>
      </PageLayout>
    );
  }

  if (!project || !tender) {
    return (
      <PageLayout title="Tender Analysis" subtitle="AI-extracted requirements and evaluation insights">
        <GlassCard>
          <div className="py-16 text-center">
            <FileText className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold text-foreground mb-2">No tender analyzed yet</h3>
            <p className="text-muted-foreground">Upload a tender document to see AI-extracted requirements and insights.</p>
          </div>
        </GlassCard>
      </PageLayout>
    );
  }

  return (
    <PageLayout title="Tender Analysis" subtitle="AI-extracted requirements and evaluation insights">
      <div className="space-y-6">
        <GlassCard delay={0}>
          <div className="flex flex-col lg:flex-row gap-6">
            <div className="flex-1">
              <div className="flex items-start gap-4 mb-4">
                <div className="w-14 h-14 rounded-xl gradient-primary flex items-center justify-center shadow-glow">
                  <FileText className="w-7 h-7 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-foreground">{tender.title}</h2>
                  <p className="text-muted-foreground">
                    {tender.client} • Ref: {tender.referenceNumber}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
                <div className="p-4 rounded-lg bg-muted/30">
                  <div className="flex items-center gap-2 text-muted-foreground mb-1">
                    <Calendar className="w-4 h-4" />
                    <span className="text-xs">Issue Date</span>
                  </div>
                  <p className="font-medium text-foreground">
                    {new Date(tender.issueDate).toLocaleDateString()}
                  </p>
                </div>

                <div className="p-4 rounded-lg bg-muted/30">
                  <div className="flex items-center gap-2 text-error mb-1">
                    <Clock className="w-4 h-4" />
                    <span className="text-xs">Deadline</span>
                  </div>
                  <p className="font-medium text-foreground">
                    {new Date(tender.submissionDeadline).toLocaleDateString()}
                  </p>
                  <p className="text-xs text-error mt-1">{daysUntilDeadline()} days remaining</p>
                </div>

                <div className="p-4 rounded-lg bg-muted/30">
                  <div className="flex items-center gap-2 text-muted-foreground mb-1">
                    <DollarSign className="w-4 h-4" />
                    <span className="text-xs">Budget Range</span>
                  </div>
                  <p className="font-medium text-foreground">
                    {formatCurrency(tender.budgetRange.min, tender.currency)} -{' '}
                    {formatCurrency(tender.budgetRange.max, tender.currency)}
                  </p>
                </div>

                <div className="p-4 rounded-lg bg-muted/30">
                  <div className="flex items-center gap-2 text-muted-foreground mb-1">
                    <CheckCircle2 className="w-4 h-4" />
                    <span className="text-xs">Extraction Status</span>
                  </div>
                  <StatusBadge
                    status={
                      project.status === 'ready' || project.status === 'complete'
                        ? 'success'
                        : 'warning'
                    }
                  >
                    {project.status === 'ready' ? 'Complete' : project.status}
                  </StatusBadge>
                </div>
              </div>
            </div>
          </div>
        </GlassCard>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <GlassCard className="lg:col-span-2" delay={0.1}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-foreground">Extracted Requirements</h3>
              <span className="text-sm text-muted-foreground">
                {extractedRequirements.length} requirements identified
              </span>
            </div>

            <div className="space-y-3">
              {extractedRequirements.length === 0 ? (
                <p className="text-muted-foreground text-sm py-8 text-center">
                  No requirements extracted. Re-upload with a text-based document.
                </p>
              ) : (
                extractedRequirements.map((req, index) => (
                  <motion.div
                    key={req.id || index}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.2 + index * 0.05 }}
                    className="p-4 rounded-lg bg-muted/30 border border-border/30 hover:border-primary/30 transition-colors cursor-pointer group"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <StatusBadge
                            status={req.priority === 'Mandatory' ? 'error' : 'warning'}
                            size="sm"
                          >
                            {req.priority}
                          </StatusBadge>
                          <span className="text-xs text-muted-foreground">{req.category}</span>
                        </div>
                        <h4 className="font-medium text-foreground mb-1">{req.requirement}</h4>
                        <p className="text-sm text-muted-foreground line-clamp-2">{req.details}</p>
                      </div>
                      <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </GlassCard>

          <GlassCard delay={0.2}>
            <h3 className="text-lg font-semibold text-foreground mb-6">Evaluation Criteria</h3>

            <div className="space-y-4">
              {evaluationCriteria.length === 0 ? (
                <p className="text-sm text-muted-foreground">No evaluation criteria extracted.</p>
              ) : (
                evaluationCriteria.map((criteria, index) => (
                  <motion.div
                    key={criteria.criterion || index}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 + index * 0.1 }}
                    className="space-y-2"
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-foreground">{criteria.criterion}</span>
                      <span className="text-sm font-semibold text-primary">{criteria.weight}%</span>
                    </div>
                    <div className="h-2 bg-muted/50 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${criteria.weight}%` }}
                        transition={{ delay: 0.4 + index * 0.1, duration: 0.5 }}
                        className="h-full gradient-primary rounded-full"
                      />
                    </div>
                  </motion.div>
                ))
              )}
            </div>

            <div className="mt-6 p-4 rounded-lg bg-primary/10 border border-primary/20">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-foreground">Key Insight</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {evaluationCriteria[0]
                      ? `"${evaluationCriteria[0].criterion}" carries the highest weight. Focus your proposal on demonstrating strength in this area.`
                      : 'Upload a detailed tender document for AI-generated strategic insights.'}
                  </p>
                </div>
              </div>
            </div>
          </GlassCard>
        </div>

        <GlassCard delay={0.3}>
          <div className="flex items-center gap-2 mb-6">
            <MessageSquare className="w-5 h-5 text-accent" />
            <h3 className="text-lg font-semibold text-foreground">Scope & Risk Insights</h3>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {(scopeInsights.length > 0 ? scopeInsights : ['No scope items extracted']).slice(0, 4).map((item, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 + index * 0.1 }}
                className="p-4 rounded-lg bg-muted/30 border border-border/30"
              >
                <p className="text-sm font-medium text-foreground mb-2">Scope Item {index + 1}</p>
                <p className="text-sm text-muted-foreground">{item}</p>
              </motion.div>
            ))}
            {(riskFactors.length > 0 ? riskFactors : []).slice(0, 2).map((risk, index) => (
              <motion.div
                key={`risk-${index}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 rounded-lg bg-warning/10 border border-warning/20"
              >
                <p className="text-sm font-medium text-foreground mb-2">Risk Factor</p>
                <p className="text-sm text-muted-foreground">{risk}</p>
              </motion.div>
            ))}
          </div>
        </GlassCard>
      </div>
    </PageLayout>
  );
}
