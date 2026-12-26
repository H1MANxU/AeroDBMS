import { apiRequest, buildQuery } from '@/services/apiClient'
import type { MaintenanceLog, MaintType, PaginatedResult, PaginationParams } from '@/types/database'

export interface MaintenanceListParams extends PaginationParams {
  droneId?: string
  maintType?: string
}

export const maintenanceService = {
  async list(params: MaintenanceListParams): Promise<PaginatedResult<MaintenanceLog>> {
    const qs = buildQuery({
      page: params.page,
      pageSize: params.pageSize,
      search: params.search?.trim(),
      droneId: params.droneId,
      maintType: params.maintType,
      sortBy: params.sortBy,
      sortOrder: params.sortOrder,
    })
    return apiRequest<PaginatedResult<MaintenanceLog>>(`/maintenance${qs}`)
  },

  async create(payload: {
    maint_type: MaintType
    description: string
    timestamp: string
    drone_id: string
    user_id: string | null
  }): Promise<MaintenanceLog> {
    return apiRequest<MaintenanceLog>('/maintenance', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async update(
    maintId: string,
    payload: {
      maint_type: MaintType
      description: string
      timestamp: string
      drone_id: string
      user_id: string | null
    },
  ): Promise<MaintenanceLog> {
    return apiRequest<MaintenanceLog>(`/maintenance/${maintId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  async remove(maintId: string): Promise<void> {
    return apiRequest<void>(`/maintenance/${maintId}`, { method: 'DELETE' })
  },
}
