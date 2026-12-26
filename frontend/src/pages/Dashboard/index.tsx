import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Compass,
  Plane,
  Users,
  Wrench,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Badge, Card, Skeleton, statusTone } from '@/components/common/ui'
import { dashboardService } from '@/services/supabase/dashboardService'
import { formatDateTime } from '@/utils/format'

const DRONE_COLORS: Record<string, string> = {
  available: '#15803d',
  in_flight: '#0f7c6e',
  maintenance: '#d97706',
  retired: '#64748b',
}

const MISSION_COLORS: Record<string, string> = {
  planned: '#5f776c',
  active: '#15803d',
  completed: '#0f7c6e',
  aborted: '#dc2626',
  cancelled: '#94a3b8',
}

export function DashboardPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: () => dashboardService.getStats(),
  })

  const kpis = [
    {
      label: 'Organisations',
      value: data?.totalOrganisations ?? 0,
      icon: Building2,
      to: '/organisations',
    },
    {
      label: 'Users & Pilots',
      value: data?.totalUsers ?? 0,
      icon: Users,
      to: '/users',
    },
    {
      label: 'Registered Drones',
      value: data?.totalDrones ?? 0,
      icon: Plane,
      to: '/drones',
    },
    {
      label: 'Active Missions',
      value: data?.activeMissions ?? 0,
      icon: Compass,
      to: '/missions',
    },
    {
      label: 'Completed Missions',
      value: data?.completedMissions ?? 0,
      icon: CheckCircle2,
      to: '/missions',
    },
    {
      label: 'In Maintenance',
      value: data?.dronesRequiringMaintenance ?? 0,
      icon: Wrench,
      to: '/maintenance',
    },
  ]

  return (
    <div className="space-y-6">
      {/* Cairn-inspired Atmospheric Window Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#0c0d0d] px-6 py-8 text-white shadow-sm sm:px-8">
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
          viewBox="0 0 1200 320"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0,220 C180,170 340,250 540,190 C740,130 920,210 1200,155 L1200,320 L0,320 Z"
            fill="#3c5148"
          />
          <path
            d="M0,255 C240,215 440,275 680,225 C880,185 1040,245 1200,210 L1200,320 L0,320 Z"
            fill="#1e2b26"
          />
        </svg>

        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-emerald-400">
              Live Fleet Telemetry &middot; Supabase PostgreSQL
            </p>
            <h1 className="mt-2 font-editorial text-3xl font-normal tracking-tight text-white sm:text-4xl">
              Fleet Operations Overview
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-slate-300">
              Real-time relational aggregates across organisations, UAV airframes, active missions, and safety audits.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/missions"
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-medium text-[#0c0d0d] hover:bg-emerald-50 transition-colors"
            >
              Manage Missions
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/drones"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-white hover:bg-white/15 transition-colors"
            >
              Register Drone
            </Link>
          </div>
        </div>
      </div>

      {error && (
        <Card className="border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Failed to load dashboard metrics: {(error as Error).message}
        </Card>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map((kpi) => {
          const Icon = kpi.icon
          return (
            <Link key={kpi.label} to={kpi.to} className="group block">
              <Card className="p-5 transition-all group-hover:border-emerald-700/30 group-hover:shadow-sm">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">
                      {kpi.label}
                    </p>
                    {isLoading ? (
                      <Skeleton className="mt-2.5 h-9 w-16" />
                    ) : (
                      <p className="mt-1 font-editorial text-4xl font-normal text-[#0c0d0d]">
                        {kpi.value}
                      </p>
                    )}
                  </div>
                  <div className="rounded-full border border-slate-200/80 bg-[#f7f7f5] p-2.5 text-emerald-800 group-hover:bg-emerald-50 transition-colors">
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
              </Card>
            </Link>
          )
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <p className="font-mono text-[11px] uppercase tracking-wider text-emerald-700">
            Airframe Readiness
          </p>
          <h2 className="mt-1 font-editorial text-2xl text-[#0c0d0d]">Drone Status Distribution</h2>
          <p className="mb-4 text-xs text-slate-500">Fleet availability breakdown across all organisations</p>
          {isLoading ? (
            <Skeleton className="h-60 w-full" />
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data?.droneStatusCounts ?? []}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={86}
                    paddingAngle={3}
                  >
                    {(data?.droneStatusCounts ?? []).map((entry) => (
                      <Cell key={entry.status} fill={DRONE_COLORS[entry.status] ?? '#64748b'} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="mt-2 flex flex-wrap justify-center gap-4 text-xs text-slate-600">
            {(data?.droneStatusCounts ?? []).map((entry) => (
              <div key={entry.status} className="flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: DRONE_COLORS[entry.status] }}
                />
                <span className="capitalize">{entry.status.replace('_', ' ')}:</span>
                <strong className="text-[#0c0d0d]">{entry.count}</strong>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6">
          <p className="font-mono text-[11px] uppercase tracking-wider text-emerald-700">
            Flight Lifecycle
          </p>
          <h2 className="mt-1 font-editorial text-2xl text-[#0c0d0d]">Mission Status Distribution</h2>
          <p className="mb-4 text-xs text-slate-500">Mission counts grouped by operational state</p>
          {isLoading ? (
            <Skeleton className="h-60 w-full" />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.missionStatusCounts ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="status" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {(data?.missionStatusCounts ?? []).map((entry) => (
                      <Cell key={entry.status} fill={MISSION_COLORS[entry.status] ?? '#15803d'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">Dispatch Log</p>
              <h2 className="font-editorial text-2xl text-[#0c0d0d]">Recent Missions</h2>
            </div>
            <Link to="/missions" className="text-xs font-medium text-emerald-700 hover:underline">
              View all
            </Link>
          </div>
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (data?.recentMissions.length ?? 0) === 0 ? (
            <p className="text-xs text-slate-500">No missions recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data?.recentMissions.map((m) => (
                <div key={m.mission_id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-medium text-[#0c0d0d]">
                      {m.sites?.site_name ?? 'Unknown Site'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {m.drones?.model ?? 'Drone'} &middot; {formatDateTime(m.start_time ?? m.created_at)}
                    </p>
                  </div>
                  <Badge tone={statusTone(m.status)}>{m.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-amber-700">Audit Stream</p>
              <h2 className="font-editorial text-2xl text-[#0c0d0d] flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
                Recent Safety Events
              </h2>
            </div>
            <Link to="/safety-events" className="text-xs font-medium text-emerald-700 hover:underline">
              View all
            </Link>
          </div>
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (data?.recentSafetyEvents.length ?? 0) === 0 ? (
            <p className="text-xs text-slate-500">No safety events logged.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data?.recentSafetyEvents.map((ev) => (
                <div key={ev.event_id} className="py-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[#0c0d0d] capitalize">
                      {ev.event_type.replace(/_/g, ' ')}
                    </span>
                    <Badge tone={statusTone(ev.severity)}>{ev.severity}</Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 line-clamp-1">{ev.details}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                    {formatDateTime(ev.time_stamp)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
