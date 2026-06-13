import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const envContent = fs.readFileSync('.env', 'utf-8');
const env = {};
envContent.split('\n').forEach((line) => {
  const match = line.match(/^\s*([^#=]+)\s*=\s*(.*)$/);
  if (match) env[match[1].trim()] = match[2].trim();
});

const url = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_ANON_KEY;
const sb = createClient(url, key);

const cols = [
  'id', 'title', 'client', 'deadline', 'budget_min', 'budget_max', 'status',
  'compliance_score', 'win_probability', 'created_at', 'updated_at', 'name',
  'file_path', 'extracted_text', 'ai_analysis', 'uploaded_at', 'currency',
];

console.log('=== projects columns ===');
for (const col of cols) {
  const { error } = await sb.from('projects').select(col).limit(0);
  console.log(col, error ? 'MISSING' : 'OK');
}

console.log('\n=== bid_history columns ===');
const bhCols = ['id', 'month', 'year', 'bid_count', 'win_count', 'win_rate', 'total_value', 'category'];
for (const col of bhCols) {
  const { error } = await sb.from('bid_history').select(col).limit(0);
  console.log(col, error ? 'MISSING' : 'OK');
}
