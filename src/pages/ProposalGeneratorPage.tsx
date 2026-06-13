import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Check,
  Clock,
  Edit3,
  Sparkles,
  Save,
  ChevronDown,
  ChevronUp,
  Wand2,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import PageLayout from '../components/layout/PageLayout';
import GlassCard from '../components/ui/GlassCard';
import Button from '../components/ui/Button';
import StatusBadge from '../components/ui/StatusBadge';
import { useLatestProject, useLatestProposal } from '../hooks/useSupabase';
import { supabase } from '../lib/supabase';
import {
  generateProposalFromAnalysis,
  enhanceProposalSection,
} from '../services/ai/deepseekService';
import type { DeepSeekAnalysis } from '../types/deepseek';

interface Section {
  id: string;
  title: string;
  field: keyof SectionFields;
  content: string;
  wordCount: number;
  status: 'draft' | 'review' | 'approved';
  lastEdited: string;
  isEditing?: boolean;
}

interface SectionFields {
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

const SECTION_DEFS: Array<{ id: string; title: string; field: keyof SectionFields }> = [
  { id: '1', title: 'Executive Summary', field: 'executive_summary' },
  { id: '2', title: 'Technical Response', field: 'technical_response' },
  { id: '3', title: 'Project Methodology', field: 'project_methodology' },
  { id: '4', title: 'Relevant Experience', field: 'relevant_experience' },
  { id: '5', title: 'Compliance Statement', field: 'compliance_statement' },
  { id: '6', title: 'Risk Management Plan', field: 'risk_management_plan' },
  { id: '7', title: 'Implementation Strategy', field: 'implementation_strategy' },
  { id: '8', title: 'Project Timeline', field: 'project_timeline' },
  { id: '9', title: 'Conclusion', field: 'conclusion' },
];

function buildSectionsFromProposal(proposal: Record<string, unknown> | null): Section[] {
  const now = new Date().toISOString();
  return SECTION_DEFS.map((def) => {
    const content = typeof proposal?.[def.field] === 'string' ? (proposal[def.field] as string) : '';
    return {
      id: def.id,
      title: def.title,
      field: def.field,
      content,
      wordCount: content.split(/\s+/).filter(Boolean).length,
      status: content ? 'draft' : 'draft',
      lastEdited: now,
    };
  });
}

export default function ProposalGeneratorPage() {
  const navigate = useNavigate();
  const { project, loading: projectLoading } = useLatestProject();
  const { proposal, loading: proposalLoading, refetch } = useLatestProposal(project?.id);
  const [sections, setSections] = useState<Section[]>([]);
  const [expandedSection, setExpandedSection] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [enhancingId, setEnhancingId] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [aiSuccess, setAiSuccess] = useState(false);

  useEffect(() => {
    if (proposal) {
      setSections(buildSectionsFromProposal(proposal as unknown as Record<string, unknown>));
    }
  }, [proposal]);

  const analysis = (project?.ai_analysis as DeepSeekAnalysis | null) ?? proposal?.ai_insights ?? null;

  const handleGenerateAll = useCallback(async () => {
    if (!analysis || !project) return;
    setGenerating(true);
    setAiSuccess(false);
    try {
      const generated = await generateProposalFromAnalysis(analysis, project.title);
      setSections((prev) =>
        prev.map((s) => {
          const content = generated[s.field] || s.content;
          return {
            ...s,
            content,
            wordCount: content.split(/\s+/).filter(Boolean).length,
            lastEdited: new Date().toISOString(),
          };
        }),
      );
      setAiSuccess(true);
      setTimeout(() => setAiSuccess(false), 3000);
    } finally {
      setGenerating(false);
    }
  }, [analysis, project]);

  const handleSaveAll = async () => {
    if (!proposal?.id) return;
    setSaving(true);
    setSaveSuccess(false);
    try {
      const updates: Record<string, string | number> = {
        last_edited: new Date().toISOString(),
        status: 'review',
      };
      let totalWords = 0;
      sections.forEach((s) => {
        updates[s.field] = s.content;
        totalWords += s.wordCount;
      });
      updates.word_count = totalWords;
      updates.content = sections.map((s) => s.content).join('\n\n');

      const { error } = await supabase.from('proposals').update(updates).eq('id', proposal.id);
      if (error) throw error;
      setSaveSuccess(true);
      refetch();
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Save failed:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (id: string) => {
    setSections((prev) => prev.map((s) => (s.id === id ? { ...s, isEditing: true } : s)));
  };

  const handleSaveSection = async (id: string) => {
    setSections((prev) =>
      prev.map((s) =>
        s.id === id
          ? { ...s, isEditing: false, status: 'review', lastEdited: new Date().toISOString() }
          : s,
      ),
    );
  };

  const handleContentChange = (id: string, content: string) => {
    setSections((prev) =>
      prev.map((s) =>
        s.id === id ? { ...s, content, wordCount: content.split(/\s+/).filter(Boolean).length } : s,
      ),
    );
  };

  const handleAIEnhance = async (id: string) => {
    const section = sections.find((s) => s.id === id);
    if (!section) return;
    setEnhancingId(id);
    try {
      const enhanced = await enhanceProposalSection(section.title, section.content, analysis ?? undefined);
      handleContentChange(id, enhanced);
    } finally {
      setEnhancingId(null);
    }
  };

  const totalWords = sections.reduce((acc, s) => acc + s.wordCount, 0);
  const approvedCount = sections.filter((s) => s.status === 'approved').length;
  const progressPercent = sections.length ? (approvedCount / sections.length) * 100 : 0;
  const loading = projectLoading || proposalLoading;

  if (loading) {
    return (
      <PageLayout title="Proposal Generator" subtitle="Create and edit your proposal sections">
        <div className="flex items-center justify-center py-24 gap-3 text-muted-foreground">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
          Loading proposal…
        </div>
      </PageLayout>
    );
  }

  if (!project || !proposal) {
    return (
      <PageLayout title="Proposal Generator" subtitle="Create and edit your proposal sections">
        <GlassCard>
          <div className="py-16 text-center">
            <FileText className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold text-foreground mb-2">No proposal available</h3>
            <p className="text-muted-foreground mb-6">Upload and analyze a tender first to generate a proposal draft.</p>
            <Button onClick={() => navigate('/upload')}>Upload Tender</Button>
          </div>
        </GlassCard>
      </PageLayout>
    );
  }

  return (
    <PageLayout title="Proposal Generator" subtitle="Create and edit your proposal sections">
      <div className="space-y-6">
        {(saveSuccess || aiSuccess) && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-2 p-3 rounded-lg bg-success/10 border border-success/20 text-success text-sm"
          >
            <CheckCircle2 className="w-4 h-4" />
            {saveSuccess ? 'Proposal saved successfully' : 'AI generation complete'}
          </motion.div>
        )}

        <GlassCard delay={0}>
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="text-lg font-semibold text-foreground">Proposal Progress</h3>
              <p className="text-sm text-muted-foreground">
                {approvedCount} of {sections.length} sections approved · {project.title}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-2xl font-bold text-foreground">{totalWords.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Total Words</p>
              </div>
              <Button variant="secondary" onClick={handleGenerateAll} loading={generating} className="gap-2">
                <Sparkles className="w-4 h-4" />
                Regenerate All
              </Button>
              <Button onClick={handleSaveAll} loading={saving} className="gap-2">
                <Save className="w-4 h-4" />
                Save All
              </Button>
            </div>
          </div>

          <div className="h-3 bg-muted/50 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 0.8 }}
              className="h-full gradient-primary rounded-full"
            />
          </div>
        </GlassCard>

        <div className="grid grid-cols-1 gap-4">
          {sections.map((section, index) => (
            <motion.div
              key={section.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + index * 0.05 }}
            >
              <GlassCard className="overflow-hidden">
                <div
                  className="flex items-center justify-between cursor-pointer"
                  onClick={() =>
                    setExpandedSection(expandedSection === section.id ? null : section.id)
                  }
                >
                  <div className="flex items-center gap-4">
                    <div
                      className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                        section.status === 'approved'
                          ? 'bg-success/15'
                          : section.status === 'review'
                          ? 'bg-warning/15'
                          : 'bg-muted/50'
                      }`}
                    >
                      {section.status === 'approved' ? (
                        <Check className="w-4 h-4 text-success" />
                      ) : section.status === 'review' ? (
                        <Clock className="w-4 h-4 text-warning" />
                      ) : (
                        <Edit3 className="w-4 h-4 text-muted-foreground" />
                      )}
                    </div>
                    <div>
                      <h4 className="font-semibold text-foreground">{section.title}</h4>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-xs text-muted-foreground">{section.wordCount} words</span>
                        <StatusBadge
                          status={
                            section.status === 'approved'
                              ? 'success'
                              : section.status === 'review'
                              ? 'warning'
                              : 'neutral'
                          }
                          size="sm"
                        >
                          {section.status}
                        </StatusBadge>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {expandedSection === section.id ? (
                      <ChevronUp className="w-5 h-5 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-muted-foreground" />
                    )}
                  </div>
                </div>

                <AnimatePresence>
                  {expandedSection === section.id && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="mt-4 pt-4 border-t border-border/30"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <label className="text-sm font-medium text-foreground">Content</label>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="gap-1.5"
                            onClick={() => handleAIEnhance(section.id)}
                            loading={enhancingId === section.id}
                          >
                            <Wand2 className="w-3.5 h-3.5" />
                            Enhance with AI
                          </Button>
                          {section.isEditing && (
                            <Button size="sm" className="gap-1.5" onClick={() => handleSaveSection(section.id)}>
                              <Save className="w-3.5 h-3.5" />
                              Done
                            </Button>
                          )}
                        </div>
                      </div>

                      {section.isEditing ? (
                        <textarea
                          value={section.content}
                          onChange={(e) => handleContentChange(section.id, e.target.value)}
                          className="w-full h-64 p-4 rounded-lg bg-muted/30 border border-border/50 text-foreground text-sm font-mono resize-none focus:outline-none focus:ring-2 focus:ring-primary/50"
                        />
                      ) : (
                        <div
                          className="p-4 rounded-lg bg-muted/20 border border-border/30 min-h-32 cursor-text"
                          onClick={() => handleEdit(section.id)}
                        >
                          <p className="text-sm text-foreground whitespace-pre-wrap">
                            {section.content || 'Click to add content…'}
                          </p>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </GlassCard>
            </motion.div>
          ))}
        </div>
      </div>
    </PageLayout>
  );
}
