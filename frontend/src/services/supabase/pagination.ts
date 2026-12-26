import type { PaginatedResult } from '@/types/database'

/**
 * Computes PostgreSQL OFFSET / LIMIT bounds for Supabase `.range(from, to)`.
 * Modularized so keyset/cursor pagination can be introduced later without changing UI consumers.
 */
export function getOffsetRange(page: number, pageSize: number): { from: number; to: number } {
  const safePage = Math.max(1, page)
  const safeSize = Math.max(1, Math.min(pageSize, 100))
  const from = (safePage - 1) * safeSize
  const to = from + safeSize - 1
  return { from, to }
}

export function buildPaginatedResult<T>(
  data: T[] | null,
  count: number | null,
  page: number,
  pageSize: number,
): PaginatedResult<T> {
  const totalCount = count ?? 0
  return {
    data: data ?? [],
    totalCount,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
  }
}
