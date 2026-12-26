import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import {
  Activity,
  AlertOctagon,
  ArrowUpRight,
  Building2,
  Compass,
  FileCode2,
  LayoutDashboard,
  MapPin,
  Menu,
  Navigation,
  Plane,
  Settings,
  Users,
  Wrench,
  X,
} from 'lucide-react'
import { isSupabaseConfigured } from '@/services/supabase/client'
import { cn } from '@/utils/format'

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/organisations', label: 'Organisations', icon: Building2 },
  { to: '/users', label: 'Users', icon: Users },
  { to: '/drones', label: 'Drones', icon: Plane },
  { to: '/missions', label: 'Missions', icon: Compass },
  { to: '/mission-templates', label: 'Mission Templates', icon: FileCode2 },
  { to: '/sites', label: 'Sites', icon: MapPin },
  { to: '/waypoints', label: 'Waypoints', icon: Navigation },
  { to: '/maintenance', label: 'Maintenance', icon: Wrench },
  { to: '/telemetry', label: 'Telemetry', icon: Activity },
  { to: '/safety-events', label: 'Safety Events', icon: AlertOctagon },
  { to: '/settings', label: 'Settings', icon: Settings },
]

function CairnMark() {
  return (
    <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <rect x="6" y="20" width="16" height="4" rx="2" fill="currentColor" />
      <rect x="8" y="14.5" width="12" height="3.8" rx="1.9" fill="currentColor" opacity="0.88" />
      <rect x="10" y="9.5" width="8" height="3.4" rx="1.7" fill="currentColor" opacity="0.74" />
      <circle cx="14" cy="5.8" r="2.2" fill="#15803d" />
    </svg>
  )
}

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200/80">
      <div className="flex h-14 items-center justify-between border-b border-slate-200/80 px-4">
        <NavLink to="/" className="flex items-center gap-2.5 text-[#0c0d0d] hover:opacity-80">
          <CairnMark />
          <div className="leading-tight">
            <p className="text-sm font-semibold tracking-tight">AeroDBMS</p>
            <p className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
              Fleet Console
            </p>
          </div>
        </NavLink>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
        {navItems.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/70'
                    : 'text-slate-600 hover:bg-[#f7f7f5] hover:text-slate-900',
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          )
        })}
      </nav>

      <div className="border-t border-slate-200/80 p-3 space-y-2 text-xs text-slate-500">
        <NavLink
          to="/"
          className="flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-[#f7f7f5] hover:text-slate-900"
        >
          <span>Overview Landing</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </NavLink>
        <div className="flex items-center justify-between px-2.5">
          <span>Database</span>
          <span
            className={cn(
              'inline-flex items-center gap-1.5 font-medium',
              isSupabaseConfigured ? 'text-emerald-700' : 'text-amber-600',
            )}
          >
            <span
              className={cn(
                'h-2 w-2 rounded-full',
                isSupabaseConfigured ? 'bg-emerald-600' : 'bg-amber-500',
              )}
            />
            {isSupabaseConfigured ? 'PostgreSQL Live' : 'Not Configured'}
          </span>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#f7f7f5] text-[#0c0d0d] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileOpen(false)} />
          <div className="relative z-50 w-64 h-full">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-2 top-3 rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200/80 bg-[#f7f7f5]/90 backdrop-blur-sm px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-200/60 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="font-mono text-xs uppercase tracking-wider text-slate-500">
              AeroDBMS &middot; PostgreSQL + Supabase
            </span>
          </div>
          <NavLink
            to="/missions"
            className="rounded-full bg-[#0c0d0d] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 transition-colors"
          >
            Mission Control
          </NavLink>
        </header>

        {!isSupabaseConfigured && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 lg:px-6">
            <strong>Setup Required:</strong> Copy <code>.env.example</code> to <code>.env</code> and set{' '}
            <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>, then execute the SQL
            migrations in <code>supabase/migrations/</code>.
          </div>
        )}

        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
