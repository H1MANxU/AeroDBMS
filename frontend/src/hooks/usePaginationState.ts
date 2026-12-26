import { useState } from 'react'

export function usePaginationState(defaultSortBy = 'created_at', defaultSortOrder: 'asc' | 'desc' = 'desc') {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState(defaultSortBy)
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>(defaultSortOrder)

  const handleSearchChange = (value: string) => {
    setSearch(value)
    setPage(1)
  }

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize)
    setPage(1)
  }

  const handleSortChange = (key: string) => {
    if (sortBy === key) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortBy(key)
      setSortOrder('asc')
    }
    setPage(1)
  }

  return {
    page,
    setPage,
    pageSize,
    handlePageSizeChange,
    search,
    handleSearchChange,
    sortBy,
    sortOrder,
    handleSortChange,
  }
}
