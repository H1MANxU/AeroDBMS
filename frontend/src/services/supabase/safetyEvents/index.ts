import { apiRequest, buildQuery } from '@/services/apiClient'
import type { PaginatedResult, PaginationParams, SafetyEvent, SafetySeverity } from '@/types/database'

export interface SafetyEventListParams extends PaginationParams {
  missionId?: string
  severity?: string
  eventType?: string
}

export const safetyEventsService = {
  async list(params: SafetyEventListParams): Promise<PaginatedResult<SafetyEvent>> {
    const qs = buildQuery({
      page: params.page,
      pageSize: params.pageSize,
      missionId: params.missionId,
      severity: params.severity,
      eventType: params.eventType?.trim(),
      search: params.search?.trim(),
      sortBy: params.sortBy,
      sortOrder: params.sortOrder,
    })
    return apiRequest<PaginatedResult<SafetyEvent>>(`/safety-events${qs}`)
  },

  async create(payload: {
    mission_id: string
    time_stamp: string
    event_type: string
    severity: SafetySeverity
    details: string
  }): Promise<SafetyEvent> {
    return apiRequest<SafetyEvent>('/safety-events', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async remove(eventId: string): Promise<void> {
    return apiRequest<void>(`/safety-events/${eventId}`, { method: 'DELETE' })
  },
}
