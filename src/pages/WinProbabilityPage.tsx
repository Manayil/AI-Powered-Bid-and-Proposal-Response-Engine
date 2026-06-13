import { motion } from 'framer-motion';
import {
  TrendingUp,
  Target,
  DollarSign,
  BarChart3,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import {
  RadialBarChart,
  RadialBar,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
} from 'recharts';
import PageLayout from '../components/layout/PageLayout';
import GlassCard from '../components/ui/GlassCard';
import Button from '../components/ui/Button';
import { GoNoGoBadge } from '../components/ui/StatusBadge';
import { useTenderRequirements, useCapabilityMatching, useBidHistory, useLatestProject } from '../hooks/useSupabase';
import type { BidHistoryItem } from '../hooks/useSupabase';
import {
  calculateWinProbability,
  getGoNoGoRecommendation,
  deriveStrengthsAndWeaknesses,
} from '../services/winProbability/winProbabilityService';

// Helpers to parse budget from extracted text
function parseBudget(text?: string) {
  if (!text) return null;
  const budgetRegex = /\$?\s?([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]+)?)/g;
  const matches = Array.from(text.matchAll(budgetRegex)).map(m => Number(m[1].replace(/,/g, '')));
  if (matches.length >= 2) return { min: Math.min(...matches), max: Math.max(...matches) };
  if (matches.length === 1) return { min: matches[0], max: matches[0] };
  return null;
}


export default function WinProbabilityPage() {
  const { project } = useLatestProject();
  const { data: requirements, loading: reqLoading } = useTenderRequirements(project?.id);
  const { matchStats, matchResults, loading: matchLoading } = useCapabilityMatching(requirements);
  const { data: bidHistory } = useBidHistory();

  // Compliance Score from capability matching mandatory compliance
  const complianceScore = matchStats?.mandatoryCompliance ?? 0;

  // Similar Project Match - reuse overall match score as proxy
  const similarProjectScore = matchStats?.overallScore ?? 0;

  // Historical Success Rate - average win_rate from bidHistory
  const historicalSuccessRate = (() => {
    const items = (bidHistory || []) as BidHistoryItem[];
    if (items.length === 0) return 50;
    const sum = items.reduce((s, b) => s + Number(b.win_rate || 0), 0);
    return Math.round(sum / items.length);
  })();

  // Budget alignment - compare tender budget (from latest project extracted_text) to avg bid total_value
  const proj = project as Record<string, unknown> | null;
  const tenderBudget = parseBudget(typeof proj?.extracted_text === 'string' ? (proj.extracted_text as string) : undefined);
  const avgBidValue = (() => {
    const items = (bidHistory || []) as BidHistoryItem[];
    if (items.length === 0) return null;
    const sum = items.reduce((s, b) => s + Number(b.total_value || 0), 0);
    return sum / items.length;
  })();

  const budgetAlignment = (() => {
    if (!tenderBudget || !avgBidValue) return 50;
    const mid = (tenderBudget.min + tenderBudget.max) / 2;
    const ratio = mid / avgBidValue;
    // Perfect alignment if within 0.8-1.2 range
    if (ratio >= 0.8 && ratio <= 1.2) return 100;
    if (ratio >= 0.6 && ratio <= 1.5) return 75;
    if (ratio >= 0.4 && ratio <= 2.0) return 50;
    return 25;
  })();

  const chartData = [
    { name: 'Compliance', value: complianceScore, fill: '#10b981' },
    { name: 'Similar', value: similarProjectScore, fill: '#3b82f6' },
    { name: 'Historical', value: historicalSuccessRate, fill: '#0ea5e9' },
    { name: 'Budget', value: budgetAlignment, fill: '#f59e0b' },
  ];

  const finalScore = project?.win_probability
    ? Math.round(Number(project.win_probability))
    : calculateWinProbability({
        complianceScore: matchStats.mandatoryCompliance,
        coverageScore: matchStats.overallScore,
        mandatoryCompliance: matchStats.mandatoryCompliance,
        gapCount: matchStats.gap,
        totalRequirements: requirements?.length ?? 0,
        historicalWinRate: historicalSuccessRate,
        budgetAlignment,
      });

  const recommendation = getGoNoGoRecommendation(finalScore);
  const { strengths, weaknesses } = deriveStrengthsAndWeaknesses(matchStats, matchResults);
  const loading = reqLoading || matchLoading;

  const factors = [
    {
      id: 'compliance',
      label: 'Compliance Score',
      value: complianceScore,
      max: 100,
      icon: CheckCircle2,
      color: '#10b981',
      description: 'Based on mandatory requirements coverage',
    },
    {
      id: 'similar',
      label: 'Similar Project Score',
      value: similarProjectScore,
      max: 100,
      icon: Target,
      color: '#3b82f6',
      description: 'Match with past successful projects',
    },
    {
      id: 'budget',
      label: 'Budget Alignment',
      value: budgetAlignment,
      max: 100,
      icon: DollarSign,
      color: '#f59e0b',
      description: 'Competitive positioning within range',
    },
    {
      id: 'historical',
      label: 'Historical Success Rate',
      value: historicalSuccessRate,
      max: 100,
      icon: BarChart3,
      color: '#0ea5e9',
      description: 'Win rate for similar opportunities',
    },
  ];


  const getRecommendationColor = () => {
    switch (recommendation) {
      case 'GO':
        return 'from-emerald-500 to-teal-500';
      case 'NO_GO':
        return 'from-rose-500 to-red-500';
      default:
        return 'from-amber-500 to-orange-500';
    }
  };

  return (
    <PageLayout
      title="Win Probability Dashboard"
      subtitle="AI-powered prediction and GO/NO-GO recommendation"
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <GlassCard className="lg:col-span-1" delay={0}>
            <div className="text-center">
              <h3 className="text-lg font-semibold text-foreground mb-4">
                Overall Win Probability
              </h3>

              <div className="relative w-48 h-48 mx-auto mb-4">
                <ResponsiveContainer width="100%" height="100%">
                  <RadialBarChart
                    innerRadius="70%"
                    outerRadius="100%"
                    data={chartData}
                    startAngle={180}
                    endAngle={0}
                  >
                    <PolarAngleAxis
                      type="number"
                      domain={[0, 100]}
                      angleAxisId={0}
                      tick={false}
                    />
                    <PolarRadiusAxis tick={false} tickLine={false} axisLine={false}>
                      <RadialBar
                        angleAxisId={0}
                        background
                        dataKey="value"
                        cornerRadius={10}
                      />
                    </PolarRadiusAxis>
                  </RadialBarChart>
                </ResponsiveContainer>

                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-center">
                    <motion.p
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{
                        type: 'spring',
                        stiffness: 200,
                        delay: 0.3,
                      }}
                      className="text-4xl font-bold text-gradient"
                    >
                        {finalScore}%
                    </motion.p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center gap-3">
                {loading ? (
                  <span className="text-sm text-muted-foreground">Calculating…</span>
                ) : (
                  <div className="flex items-center gap-1.5 text-success">
                    <TrendingUp className="w-4 h-4" />
                    <span className="text-sm font-medium">
                      {finalScore >= historicalSuccessRate ? '+' : ''}
                      {finalScore - historicalSuccessRate}% vs historical avg
                    </span>
                  </div>
                )}
              </div>
            </div>
          </GlassCard>

          <GlassCard className="lg:col-span-2" delay={0.1}>
            <h3 className="text-lg font-semibold text-foreground mb-6">
              Probability Factors
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {factors.map((factor, index) => (
                <motion.div
                  key={factor.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 + index * 0.1 }}
                  className="p-4 rounded-xl bg-muted/30 border border-border/30 hover:border-border/50 transition-colors"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center"
                        style={{
                          background: `${factor.color}20`,
                          boxShadow: `0 0 20px ${factor.color}20`,
                        }}
                      >
                        <factor.icon
                          className="w-5 h-5"
                          style={{ color: factor.color }}
                        />
                      </div>
                      <div>
                        <p className="font-medium text-foreground">
                          {factor.label}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {factor.description}
                        </p>
                      </div>
                    </div>
                    <span
                      className="text-2xl font-bold"
                      style={{ color: factor.color }}
                    >
                      {factor.value}%
                    </span>
                  </div>

                  <div className="h-2 bg-muted/50 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${factor.value}%` }}
                      transition={{ delay: 0.3 + index * 0.1, duration: 0.6 }}
                      className="h-full rounded-full"
                      style={{ background: factor.color }}
                    />
                  </div>
                </motion.div>
              ))}
            </div>
          </GlassCard>
        </div>

        <GlassCard
          delay={0.5}
          className="overflow-hidden"
        >
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-6">
              <motion.div
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{
                  type: 'spring',
                  stiffness: 200,
                  delay: 0.6,
                }}
                className={`w-24 h-24 rounded-2xl bg-gradient-to-br ${getRecommendationColor()} flex items-center justify-center shadow-lg`}
                style={{
                  boxShadow: recommendation === 'GO'
                    ? '0 0 40px rgba(16, 185, 129, 0.3)'
                    : '0 0 40px rgba(239, 68, 68, 0.3)',
                }}
              >
                {recommendation === 'GO' ? (
                  <CheckCircle2 className="w-12 h-12 text-white" />
                ) : (
                  <AlertTriangle className="w-12 h-12 text-white" />
                )}
              </motion.div>

              <div>
                <p className="text-sm text-muted-foreground mb-1">
                  AI Recommendation
                </p>
                <div className="mb-2">
                  <GoNoGoBadge type={recommendation as 'GO' | 'NO_GO' | 'CONDITIONAL'} />
                </div>
                <p className="text-sm text-muted-foreground max-w-md">
                  {recommendation === 'GO'
                    ? 'Strong alignment with requirements and competitive positioning. Recommend proceeding with proposal submission.'
                    : recommendation === 'NO_GO'
                    ? 'Significant gaps identified that may impact win probability. Consider addressing gaps before proceeding.'
                    : 'Moderate probability with some areas requiring attention. Review gap analysis before final decision.'}
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <Button variant="secondary">View Analysis</Button>
              <Button className="gap-2">
                Proceed
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </GlassCard>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <GlassCard delay={0.6}>
            <h3 className="text-lg font-semibold text-foreground mb-4">
              Strengths
            </h3>
            <div className="space-y-3">
              {loading ? (
                <div className="animate-pulse p-4 rounded-lg bg-muted/30">Loading strengths…</div>
              ) : (
                strengths.map((item, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.7 + index * 0.1 }}
                    className="flex items-start gap-3 p-3 rounded-lg bg-success/10 border border-success/20"
                  >
                    <CheckCircle2 className="w-5 h-5 text-success flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-foreground">{item}</p>
                  </motion.div>
                ))
              )}
            </div>
          </GlassCard>

          <GlassCard delay={0.7}>
            <h3 className="text-lg font-semibold text-foreground mb-4">
              Areas for Improvement
            </h3>
            <div className="space-y-3">
              {loading ? (
                <div className="animate-pulse p-4 rounded-lg bg-muted/30">Loading gaps…</div>
              ) : (
                weaknesses.map((item, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.8 + index * 0.1 }}
                    className="flex items-start gap-3 p-3 rounded-lg bg-warning/10 border border-warning/20"
                  >
                    <AlertTriangle className="w-5 h-5 text-warning flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-foreground">{item}</p>
                  </motion.div>
                ))
              )}
            </div>
          </GlassCard>
        </div>
      </div>
    </PageLayout>
  );
}
