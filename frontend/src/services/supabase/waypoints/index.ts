import { apiRequest, buildQuery } from '@/services/apiClient'
import type { PaginatedResult, PaginationParams, Waypoint } from '@/types/database'

export interface WaypointListParams extends PaginationParams {
  missionId?: string
}

export const waypointsService = {
  async list(params: WaypointListParams): Promise<PaginatedResult<Waypoint>> {
    const qs = buildQuery({
      page: params.page,
      pageSize: params.pageSize,
      missionId: params.missionId,
      sortBy: params.sortBy,
      sortOrder: params.sortOrder,
    })
    return apiRequest<PaginatedResult<Waypoint>>(`/waypoints${qs}`)
  },

  async create(payload: {
    mission_id: string
    wp_seq: number
    latitude: number
    longitude: number
    alt_agl: number
  }): Promise<Waypoint> {
    return apiRequest<Waypoint>('/waypoints', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async update(
    missionId: string,
    wpSeq: number,
    payload: { latitude: number; longitude: number; alt_agl: number },
  ): Promise<Waypoint> {
    return apiRequest<Waypoint>(`/waypoints/${missionId}/${wpSeq}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  async remove(missionId: string, wpSeq: number): Promise<void> {
    return apiRequest<void>(`/waypoints/${missionId}/${wpSeq}`, { method: 'DELETE' })
  },
}
