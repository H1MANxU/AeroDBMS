import { apiRequest, buildQuery } from '@/services/apiClient'
import type { Drone, DroneStatus, MaintenanceLog, PaginatedResult, PaginationParams } from '@/types/database'

export interface DroneListParams extends PaginationParams {
  status?: string
  orgId?: string
}

export const dronesService = {
  async list(params: DroneListParams): Promise<PaginatedResult<Drone>> {
    const qs = buildQuery({
      page: params.page,
      pageSize: params.pageSize,
      search: params.search?.trim(),
      status: params.status,
      orgId: params.orgId,
      sortBy: params.sortBy,
      sortOrder: params.sortOrder,
    })
    return apiRequest<PaginatedResult<Drone>>(`/drones${qs}`)
  },

  async listAllOptions(): Promise<Pick<Drone, 'drone_id' | 'model' | 'serial_no' | 'status'>[]> {
    return apiRequest<Pick<Drone, 'drone_id' | 'model' | 'serial_no' | 'status'>[]>('/drones/options')
  },

  async getMaintenanceHistory(droneId: string): Promise<MaintenanceLog[]> {
    return apiRequest<MaintenanceLog[]>(`/drones/${droneId}/maintenance`)
  },

  async create(payload: {
    model: string
    serial_no: string
    status: DroneStatus
    org_id: string
  }): Promise<Drone> {
    return apiRequest<Drone>('/drones', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async update(
    droneId: string,
    payload: { model: string; serial_no: string; status: DroneStatus; org_id: string },
  ): Promise<Drone> {
    return apiRequest<Drone>(`/drones/${droneId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  async remove(droneId: string): Promise<void> {
    return apiRequest<void>(`/drones/${droneId}`, { method: 'DELETE' })
  },
}
