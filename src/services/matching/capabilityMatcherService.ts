import { supabase } from '../../lib/supabase';
import { runFullMatching, calculateOverallMatchStats } from '../../utils/capabilityMatcher';
import type { TenderRequirement, CapabilityItem } from '../../utils/capabilityMatcher';

export async function matchCapabilities(requirements: string[]) {
  try {
    const { data: capabilities, error } = await supabase.from('capability_library').select('*');
    if (error) throw error;

    // Convert simple requirement strings into TenderRequirement shapes expected by matcher
    const shapedReqs: TenderRequirement[] = (requirements || []).map((text, i) => ({
      id: `r${i + 1}`,
      requirement_text: text,
      category: null,
      domain: null,
      client_type: null,
      certification_required: null,
      mandatory: false,
      weight: 1,
      keywords: [],
    }));

    const results = runFullMatching(shapedReqs, (capabilities as CapabilityItem[]) || []);
    const stats = calculateOverallMatchStats(results);

    return { results, stats };
  } catch (err) {
    console.error('Capability matching failed', err);
    return { results: [], stats: null };
  }
}
