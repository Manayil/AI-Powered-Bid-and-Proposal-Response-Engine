import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';

// Read and parse .env manually
const envPath = path.resolve('.env');
const envContent = fs.readFileSync(envPath, 'utf-8');
const env = {};
envContent.split('\n').forEach(line => {
  const match = line.match(/^\s*([^#=]+)\s*=\s*(.*)$/);
  if (match) {
    env[match[1].trim()] = match[2].trim();
  }
});

const supabaseUrl = env.VITE_SUPABASE_URL;
const supabaseAnonKey = env.VITE_SUPABASE_ANON_KEY;

console.log('Supabase URL:', supabaseUrl);
if (!supabaseUrl || !supabaseAnonKey) {
  console.error('Error: missing env variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function testTables() {
  const tables = ['projects', 'requirements', 'capability_library', 'proposals', 'compliance_matrix', 'tender_requirements'];
  for (const t of tables) {
    const { data, error } = await supabase.from(t).select('*').limit(1);
    if (error) {
      console.log(`❌ Table "${t}" error:`, error.message);
    } else {
      console.log(`✅ Table "${t}" exists, returned ${data?.length ?? 0} rows.`);
    }
  }
}

testTables();
