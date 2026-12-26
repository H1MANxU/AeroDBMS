import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { DashboardPage } from '@/pages/Dashboard'
import { DronesPage } from '@/pages/Drones'
import { LandingPage } from '@/pages/Landing'
import { MaintenancePage } from '@/pages/Maintenance'
import { MissionsPage } from '@/pages/Missions'
import { MissionTemplatesPage } from '@/pages/MissionTemplates'
import { OrganisationsPage } from '@/pages/Organisations'
import { SafetyEventsPage } from '@/pages/SafetyEvents'
import { SettingsPage } from '@/pages/Settings'
import { SitesPage } from '@/pages/Sites'
import { TelemetryPage } from '@/pages/Telemetry'
import { UsersPage } from '@/pages/Users'
import { WaypointsPage } from '@/pages/Waypoints'

export function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/organisations" element={<OrganisationsPage />} />
          <Route path="/users" element={<UsersPage />} />
          <Route path="/drones" element={<DronesPage />} />
          <Route path="/missions" element={<MissionsPage />} />
          <Route path="/mission-templates" element={<MissionTemplatesPage />} />
          <Route path="/sites" element={<SitesPage />} />
          <Route path="/waypoints" element={<WaypointsPage />} />
          <Route path="/maintenance" element={<MaintenancePage />} />
          <Route path="/telemetry" element={<TelemetryPage />} />
          <Route path="/safety-events" element={<SafetyEventsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
