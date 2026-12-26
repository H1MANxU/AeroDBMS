import { apiRequest, buildQuery } from '@/services/apiClient'
import type { PaginatedResult, PaginationParams, TelemetryLog } from '@/types/database'

export interface TelemetryListParams extends PaginationParams {
  missionId?: string
}

export const telemetryService = {
  async list(params: TelemetryListParams): Promise<PaginatedResult<TelemetryLog>> {
    const qs = buildQuery({
      page: params.page,
      pageSize: params.pageSize,
      missionId: params.missionId,
      sortBy: params.sortBy,
      sortOrder: params.sortOrder,
    })
    return apiRequest<PaginatedResult<TelemetryLog>>(`/telemetry${qs}`)
  },

  async create(payload: { mission_id: string; ts: string; battery_pct: number }): Promise<TelemetryLog> {
    return apiRequest<TelemetryLog>('/telemetry', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async remove(logId: string): Promise<void> {
    return apiRequest<void>(`/telemetry/${logId}`, { method: 'DELETE' })
  },
}
