import { apiRequest } from '@/services/apiClient'
import type { DroneStatus, Mission, MissionStatus, SafetyEvent } from '@/types/database'

export interface DashboardStats {
  totalOrganisations: number
  totalUsers: number
  totalDrones: number
  activeMissions: number
  completedMissions: number
  dronesRequiringMaintenance: number
  droneStatusCounts: { status: DroneStatus; count: number }[]
  missionStatusCounts: { status: MissionStatus; count: number }[]
  recentMissions: Mission[]
  recentSafetyEvents: SafetyEvent[]
}

export const dashboardService = {
  async getStats(): Promise<DashboardStats> {
    return apiRequest<DashboardStats>('/dashboard')
  },
}
