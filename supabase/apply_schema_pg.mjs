/**
 * Apply init_schema.sql to remote Supabase via direct Postgres connection.
 *
 * Usage (PowerShell):
 *   $env:SUPABASE_DB_URL="postgresql://postgres.[ref]:[PASSWORD]@aws-0-[region].pooler.supabase.com:6543/postgres"
 *   node supabase/apply_schema_pg.mjs
 *
 * Get connection string from Supabase Dashboard → Project Settings → Database → Connection string (URI).
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbUrl = process.env.SUPABASE_DB_URL || process.env.DATABASE_URL;

if (!dbUrl) {
  console.error(
    'Set SUPABASE_DB_URL to your Postgres connection string, then run again.\n' +
      'Alternatively, paste supabase/init_schema.sql into the Supabase SQL Editor manually.',
  );
  process.exit(1);
}

const sqlPath = path.join(__dirname, 'init_schema.sql');
const sql = fs.readFileSync(sqlPath, 'utf-8');

let pg;
try {
  pg = await import('pg');
} catch {
  console.error('Install pg first: npm install pg');
  process.exit(1);
}

const client = new pg.default.Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

try {
  await client.connect();
  console.log('Connected. Applying init_schema.sql…');
  await client.query(sql);
  await client.query("NOTIFY pgrst, 'reload schema';");
  console.log('Schema applied successfully. PostgREST schema cache reloaded.');
} catch (err) {
  console.error('Schema apply failed:', err.message);
  process.exit(1);
} finally {
  await client.end();
}
