import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const DEEPSEEK_BASE = 'https://api.deepseek.com/v1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { text, metadata } = await req.json();

    if (!text || text.trim().length === 0) {
      return new Response(
        JSON.stringify({ error: 'No text provided for analysis.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const apiKey = Deno.env.get('DEEPSEEK_API_KEY');

    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: 'DEEPSEEK_API_KEY is not configured in Supabase Edge Function Secrets.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Trim text to avoid exceeding DeepSeek context limits (~60k chars ≈ ~15k tokens)
    const trimmedText = text.length > 60000 ? text.slice(0, 60000) + '\n...[truncated]' : text;

    const systemPrompt = `You are an expert bid/tender analyst AI. Analyze the provided tender document and extract structured information.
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
}`;

    const response = await fetch(`${DEEPSEEK_BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Analyze this tender document:\n\n${trimmedText}` },
        ],
        temperature: 0.1,
        max_tokens: 4096,
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return new Response(
        JSON.stringify({ error: `DeepSeek API returned HTTP ${response.status}: ${errText}` }),
        { status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content ?? '{}';

    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch {
      // Try to extract JSON from markdown code block if model wrapped it
      const match = content.match(/```(?:json)?\s*([\s\S]*?)```/);
      parsed = match ? JSON.parse(match[1]) : {};
    }

    return new Response(
      JSON.stringify(parsed),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err.message || String(err) }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
