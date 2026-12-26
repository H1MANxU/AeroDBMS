import { apiRequest, buildQuery } from '@/services/apiClient'
import type { Mission, PaginatedResult, PaginationParams, Site } from '@/types/database'

export const sitesService = {
  async list(params: PaginationParams): Promise<PaginatedResult<Site>> {
    const qs = buildQuery({
      page: params.page,
      pageSize: params.pageSize,
      search: params.search?.trim(),
      sortBy: params.sortBy,
      sortOrder: params.sortOrder,
    })
    return apiRequest<PaginatedResult<Site>>(`/sites${qs}`)
  },

  async listAllOptions(): Promise<Pick<Site, 'site_id' | 'site_name'>[]> {
    return apiRequest<Pick<Site, 'site_id' | 'site_name'>[]>('/sites/options')
  },

  async getAssociatedMissions(siteId: string): Promise<Mission[]> {
    return apiRequest<Mission[]>(`/sites/${siteId}/missions`)
  },

  async create(payload: { site_name: string; user_id: string }): Promise<Site> {
    return apiRequest<Site>('/sites', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async update(siteId: string, payload: { site_name: string; user_id: string }): Promise<Site> {
    return apiRequest<Site>(`/sites/${siteId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  async remove(siteId: string): Promise<void> {
    return apiRequest<void>(`/sites/${siteId}`, { method: 'DELETE' })
  },
}
