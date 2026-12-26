import { apiRequest, buildQuery } from '@/services/apiClient'
import type { PaginatedResult, PaginationParams, User, UserRole } from '@/types/database'

export interface UserListParams extends PaginationParams {
  role?: string
  orgId?: string
}

export const usersService = {
  async list(params: UserListParams): Promise<PaginatedResult<User>> {
    const qs = buildQuery({
      page: params.page,
      pageSize: params.pageSize,
      search: params.search?.trim(),
      role: params.role,
      orgId: params.orgId,
      sortBy: params.sortBy,
      sortOrder: params.sortOrder,
    })
    return apiRequest<PaginatedResult<User>>(`/users${qs}`)
  },

  async listAllOptions(): Promise<Pick<User, 'user_id' | 'name' | 'role'>[]> {
    return apiRequest<Pick<User, 'user_id' | 'name' | 'role'>[]>('/users/options')
  },

  async create(payload: { name: string; role: UserRole; org_id: string }): Promise<User> {
    return apiRequest<User>('/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async update(userId: string, payload: { name: string; role: UserRole; org_id: string }): Promise<User> {
    return apiRequest<User>(`/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  async remove(userId: string): Promise<void> {
    return apiRequest<void>(`/users/${userId}`, { method: 'DELETE' })
  },
}
