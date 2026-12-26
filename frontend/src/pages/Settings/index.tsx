import { CheckCircle2, Database, FileCode2, ShieldCheck, XCircle } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { Badge, Card } from '@/components/common/ui'
import { isSupabaseConfigured } from '@/services/supabase/client'

const MIGRATIONS = [
  {
    file: 'migration/schema_and_seed.sql',
    desc: 'Single complete, idempotent SQL script: creates all 10 tables, constraints, B-Tree indexes, Row Level Security (RLS) policies, and predefined demo seed data.',
  },
]

export function SettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="System Settings"
        description="Supabase connection status, manual migration order, and database architecture overview."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Database className="h-4 w-4 text-emerald-700" />
              PostgreSQL + Express API Configuration
            </h2>
            {isSupabaseConfigured ? (
              <Badge tone="green">
                <CheckCircle2 className="mr-1 h-3 w-3" /> Connected
              </Badge>
            ) : (
              <Badge tone="amber">
                <XCircle className="mr-1 h-3 w-3" /> Not Configured
              </Badge>
            )}
          </div>
          <p className="text-xs text-slate-600">
            All data is queried from PostgreSQL through the local Express + <code>pg</code> backend API
            (<code>/api/*</code>) using the <code>DATABASE_URL</code> configured in{' '}
            <code>backend/.env</code>. Database credentials stay on the server and are never exposed to the browser.
          </p>
          <div className="rounded-md bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
            <p>
              <strong>API Base:</strong>{' '}
              <code>{import.meta.env.VITE_API_URL || '/api (proxied to http://localhost:4000)'}</code>
            </p>
            <p>
              <strong>Database Driver:</strong>{' '}
              <code>pg (PostgreSQL Pool via backend/.env)</code>
            </p>
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-700" />
            Query Optimization & Security
          </h2>
          <ul className="list-disc pl-5 text-xs text-slate-600 space-y-1.5">
            <li>Server-side PostgreSQL offset pagination via <code>.range(from, to)</code> with exact counts.</li>
            <li>Dashboard KPIs use <code>head: true</code> count queries without transferring table rows.</li>
            <li>Row Level Security (RLS) is enabled across all 10 tables.</li>
            <li>All forms validate inputs client-side with Zod before hitting PostgreSQL CHECK constraints.</li>
          </ul>
        </Card>
      </div>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2 mb-3">
          <FileCode2 className="h-4 w-4 text-emerald-700" />
          Manual SQL Migration Execution Order (Supabase SQL Editor)
        </h2>
        <div className="divide-y divide-slate-100">
          {MIGRATIONS.map((m, idx) => (
            <div key={m.file} className="flex items-start gap-3 py-3 text-sm">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-xs font-semibold text-emerald-800 border border-emerald-200">
                {idx + 1}
              </span>
              <div>
                <code className="text-xs font-semibold text-slate-900">{m.file}</code>
                <p className="mt-0.5 text-xs text-slate-600">{m.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
