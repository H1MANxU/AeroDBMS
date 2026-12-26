import { apiRequest, buildQuery } from '@/services/apiClient'
import type { Mission, MissionStatus, PaginatedResult, PaginationParams } from '@/types/database'

export interface MissionListParams extends PaginationParams {
  status?: string
}

export const missionsService = {
  async list(params: MissionListParams): Promise<PaginatedResult<Mission>> {
    const qs = buildQuery({
      page: params.page,
      pageSize: params.pageSize,
      status: params.status,
      sortBy: params.sortBy,
      sortOrder: params.sortOrder,
    })
    return apiRequest<PaginatedResult<Mission>>(`/missions${qs}`)
  },

  async listAllOptions(): Promise<
    {
      mission_id: string
      status: MissionStatus
      sites: { site_name: string } | null
      drones: { model: string } | null
    }[]
  > {
    return apiRequest('/missions/options')
  },

  async create(payload: {
    status: MissionStatus
    start_time: string | null
    end_time: string | null
    drone_id: string
    site_id: string
    user_id: string
    template_id: string
  }): Promise<Mission> {
    return apiRequest<Mission>('/missions', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async update(
    missionId: string,
    payload: {
      status: MissionStatus
      start_time: string | null
      end_time: string | null
      drone_id: string
      site_id: string
      user_id: string
      template_id: string
    },
  ): Promise<Mission> {
    return apiRequest<Mission>(`/missions/${missionId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  async remove(missionId: string): Promise<void> {
    return apiRequest<void>(`/missions/${missionId}`, { method: 'DELETE' })
  },
}
