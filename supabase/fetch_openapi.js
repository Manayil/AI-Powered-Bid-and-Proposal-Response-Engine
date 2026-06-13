import fs from 'fs';

const envContent = fs.readFileSync('.env', 'utf-8');
const env = {};
envContent.split('\n').forEach((line) => {
  const match = line.match(/^\s*([^#=]+)\s*=\s*(.*)$/);
  if (match) env[match[1].trim()] = match[2].trim();
});

const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/`, {
  headers: {
    apikey: env.VITE_SUPABASE_ANON_KEY,
    Authorization: `Bearer ${env.VITE_SUPABASE_ANON_KEY}`,
    Accept: 'application/openapi+json',
  },
});

const json = await res.json();
const defs = json.definitions ?? {};
for (const table of ['projects', 'bid_history', 'capability_library', 'requirements', 'proposals']) {
  const props = defs[table]?.properties;
  if (props) {
    console.log(`\n${table}:`, Object.keys(props).sort().join(', '));
  } else {
    console.log(`\n${table}: NOT IN OPENAPI`);
  }
}
