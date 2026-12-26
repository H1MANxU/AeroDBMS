import { apiRequest, buildQuery } from '@/services/apiClient'
import type { MissionTemplate, PaginatedResult, PaginationParams, PatternType } from '@/types/database'

export interface TemplateListParams extends PaginationParams {
  patternType?: string
}

export const missionTemplatesService = {
  async list(params: TemplateListParams): Promise<PaginatedResult<MissionTemplate>> {
    const qs = buildQuery({
      page: params.page,
      pageSize: params.pageSize,
      patternType: params.patternType,
      search: params.search?.trim(),
      sortBy: params.sortBy,
      sortOrder: params.sortOrder,
    })
    return apiRequest<PaginatedResult<MissionTemplate>>(`/mission-templates${qs}`)
  },

  async listAllOptions(): Promise<Pick<MissionTemplate, 'template_id' | 'pattern_type' | 'default_speed_mps'>[]> {
    return apiRequest<Pick<MissionTemplate, 'template_id' | 'pattern_type' | 'default_speed_mps'>[]>(
      '/mission-templates/options',
    )
  },

  async create(payload: {
    pattern_type: PatternType
    default_speed_mps: number
    default_overlap_pct: number
    camera_oblique_deg: number
    user_id: string
  }): Promise<MissionTemplate> {
    return apiRequest<MissionTemplate>('/mission-templates', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async update(
    templateId: string,
    payload: {
      pattern_type: PatternType
      default_speed_mps: number
      default_overlap_pct: number
      camera_oblique_deg: number
      user_id: string
    },
  ): Promise<MissionTemplate> {
    return apiRequest<MissionTemplate>(`/mission-templates/${templateId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  async remove(templateId: string): Promise<void> {
    return apiRequest<void>(`/mission-templates/${templateId}`, { method: 'DELETE' })
  },
}
