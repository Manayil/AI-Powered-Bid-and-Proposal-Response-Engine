import { useEffect, useState } from 'react';
import { AlertTriangle, ExternalLink, RefreshCw } from 'lucide-react';
import { checkSchemaHealth, type SchemaHealthReport } from '../lib/schemaHealth';
import { getSupabaseProjectUrl } from '../lib/supabase';
import Button from './ui/Button';

export default function SchemaRepairBanner() {
  const [report, setReport] = useState<SchemaHealthReport | null>(null);
  const [checking, setChecking] = useState(true);

  const runCheck = async () => {
    setChecking(true);
    try {
      setReport(await checkSchemaHealth());
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    runCheck();
  }, []);

  if (checking && !report) {
    return null;
  }

  if (!report || report.ok) {
    return null;
  }

  const projectRef = getSupabaseProjectUrl().replace(/\/$/, '').split('//')[1].split('.')[0];
  const sqlEditorUrl = `https://supabase.com/dashboard/project/${projectRef}/sql/new`;

  return (
    <div className="mb-6 rounded-xl border border-warning/40 bg-warning/10 p-4">
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-warning shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-foreground">Database schema needs repair</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Your Supabase project is missing columns and tables required for uploads and the full ProposalAI
            pipeline. Run the repair script once in the SQL Editor to fix schema cache errors (e.g.{' '}
            <code className="text-xs">budget_max</code>).
          </p>
          <ul className="text-xs text-muted-foreground mt-2 space-y-1 list-disc list-inside">
            {report.missingProjectColumns.length > 0 && (
              <li>Missing project columns: {report.missingProjectColumns.join(', ')}</li>
            )}
            {report.missingTables.length > 0 && (
              <li>Missing tables: {report.missingTables.join(', ')}</li>
            )}
            {!report.canInsertProject && (
              <li>Cannot insert projects: {report.insertError ?? 'RLS policy missing'}</li>
            )}
          </ul>
          <div className="flex flex-wrap gap-2 mt-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => window.open(sqlEditorUrl, '_blank', 'noopener,noreferrer')}
            >
              <ExternalLink className="w-4 h-4 mr-1" />
              Open Supabase SQL Editor
            </Button>
            <Button variant="ghost" size="sm" onClick={runCheck} disabled={checking}>
              <RefreshCw className={`w-4 h-4 mr-1 ${checking ? 'animate-spin' : ''}`} />
              Recheck
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Paste and run the full contents of <code>supabase/init_schema.sql</code> from this project, then click
            Recheck.
          </p>
        </div>
      </div>
    </div>
  );
}
