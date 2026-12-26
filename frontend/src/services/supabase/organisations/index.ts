import { apiRequest, buildQuery } from '@/services/apiClient'
import type { Drone, Organisation, PaginatedResult, PaginationParams, User } from '@/types/database'

export const organisationsService = {
  async list(params: PaginationParams): Promise<PaginatedResult<Organisation>> {
    const qs = buildQuery({
      page: params.page,
      pageSize: params.pageSize,
      search: params.search?.trim(),
      sortBy: params.sortBy,
      sortOrder: params.sortOrder,
    })
    return apiRequest<PaginatedResult<Organisation>>(`/organisations${qs}`)
  },

  async listAllOptions(): Promise<Pick<Organisation, 'org_id' | 'org_name'>[]> {
    return apiRequest<Pick<Organisation, 'org_id' | 'org_name'>[]>('/organisations/options')
  },

  async getDetails(orgId: string): Promise<{ users: User[]; drones: Drone[] }> {
    return apiRequest<{ users: User[]; drones: Drone[] }>(`/organisations/${orgId}/details`)
  },

  async create(payload: { org_name: string; contact_email: string }): Promise<Organisation> {
    return apiRequest<Organisation>('/organisations', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async update(orgId: string, payload: { org_name: string; contact_email: string }): Promise<Organisation> {
    return apiRequest<Organisation>(`/organisations/${orgId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  async remove(orgId: string): Promise<void> {
    return apiRequest<void>(`/organisations/${orgId}`, { method: 'DELETE' })
  },
}
