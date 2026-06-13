import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const envContent = fs.readFileSync('.env', 'utf-8');
const env = {};
envContent.split('\n').forEach((line) => {
  const match = line.match(/^\s*([^#=]+)\s*=\s*(.*)$/);
  if (match) env[match[1].trim()] = match[2].trim();
});

const sb = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY);

const tables = [
  'projects',
  'requirements',
  'capability_library',
  'proposals',
  'bid_history',
  'compliance_matrix',
  'tender_requirements',
  'win_probability_scores',
];

for (const t of tables) {
  const { data, error } = await sb.from(t).select('*').limit(1);
  if (error) {
    console.log(`TABLE ${t}: ERROR - ${error.message}`);
  } else {
    console.log(`TABLE ${t}: OK, sample keys:`, data?.[0] ? Object.keys(data[0]) : 'empty');
  }
}

// Test insert minimal project
const { data: ins, error: insErr } = await sb
  .from('projects')
  .insert([{ title: 'Schema Test', deadline: '2026-12-31' }])
  .select('id')
  .single();

if (insErr) {
  console.log('INSERT minimal project:', insErr.message);
} else {
  console.log('INSERT minimal project: OK', ins.id);
  await sb.from('projects').delete().eq('id', ins.id);
}
