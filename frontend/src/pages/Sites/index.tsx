import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { z } from 'zod'
import { PageHeader } from '@/components/common/PageHeader'
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  FieldError,
  Input,
  Label,
  Modal,
  Select,
  Skeleton,
  statusTone,
} from '@/components/common/ui'
import { DataTable, type Column } from '@/components/tables/DataTable'
import { usePaginationState } from '@/hooks/usePaginationState'
import { siteSchema } from '@/schemas'
import { sitesService } from '@/services/supabase/sites'
import { usersService } from '@/services/supabase/users'
import type { Site } from '@/types/database'
import { formatDateTime, getErrorMessage } from '@/utils/format'

type SiteFormValues = z.infer<typeof siteSchema>

export function SitesPage() {
  const queryClient = useQueryClient()
  const pagination = usePaginationState('created_at', 'desc')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Site | null>(null)
  const [deleting, setDeleting] = useState<Site | null>(null)
  const [viewing, setViewing] = useState<Site | null>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['sites', pagination.page, pagination.pageSize, pagination.search, pagination.sortBy, pagination.sortOrder],
    queryFn: () =>
      sitesService.list({
        page: pagination.page,
        pageSize: pagination.pageSize,
        search: pagination.search,
        sortBy: pagination.sortBy,
        sortOrder: pagination.sortOrder,
      }),
  })

  const userOptions = useQuery({ queryKey: ['user-options'], queryFn: () => usersService.listAllOptions() })

  const missionsQuery = useQuery({
    queryKey: ['site-missions', viewing?.site_id],
    queryFn: () => sitesService.getAssociatedMissions(viewing!.site_id),
    enabled: Boolean(viewing),
  })

  const form = useForm<SiteFormValues>({
    resolver: zodResolver(siteSchema),
    defaultValues: { site_name: '', user_id: '' },
  })

  const saveMutation = useMutation({
    mutationFn: (values: SiteFormValues) =>
      editing ? sitesService.update(editing.site_id, values) : sitesService.create(values),
    onSuccess: () => {
      toast.success(editing ? 'Site updated' : 'Site created')
      queryClient.invalidateQueries({ queryKey: ['sites'] })
      queryClient.invalidateQueries({ queryKey: ['site-options'] })
      setFormOpen(false)
      setEditing(null)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => sitesService.remove(id),
    onSuccess: () => {
      toast.success('Site deleted')
      queryClient.invalidateQueries({ queryKey: ['sites'] })
      queryClient.invalidateQueries({ queryKey: ['site-options'] })
      setDeleting(null)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const openCreate = () => {
    setEditing(null)
    form.reset({ site_name: '', user_id: userOptions.data?.[0]?.user_id ?? '' })
    setFormOpen(true)
  }

  const openEdit = (site: Site) => {
    setEditing(site)
    form.reset({ site_name: site.site_name, user_id: site.user_id })
    setFormOpen(true)
  }

  const columns: Column<Site>[] = [
    {
      key: 'site_name',
      header: 'Site Name',
      sortable: true,
      render: (row) => <span className="font-medium text-slate-900">{row.site_name}</span>,
    },
    {
      key: 'user_id',
      header: 'Assigned User',
      render: (row) => <span className="text-slate-600">{row.users?.name ?? '—'}</span>,
    },
    {
      key: 'created_at',
      header: 'Created',
      sortable: true,
      render: (row) => <span className="text-xs text-slate-500">{formatDateTime(row.created_at)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (row) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="sm" onClick={() => setViewing(row)} title="Associated missions">
            <Eye className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => openEdit(row)}>
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setDeleting(row)}>
            <Trash2 className="h-3.5 w-3.5 text-red-600" />
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <PageHeader
        title="Sites"
        description="Manage survey sites, user ownership, and associated flight missions."
        action={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Site
          </Button>
        }
      />

      <Card className="p-3">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search site name..."
            value={pagination.search}
            onChange={(e) => pagination.handleSearchChange(e.target.value)}
            className="pl-9"
          />
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={data?.data ?? []}
        totalCount={data?.totalCount ?? 0}
        page={pagination.page}
        pageSize={pagination.pageSize}
        onPageChange={pagination.setPage}
        onPageSizeChange={pagination.handlePageSizeChange}
        sortBy={pagination.sortBy}
        sortOrder={pagination.sortOrder}
        onSortChange={pagination.handleSortChange}
        isLoading={isLoading}
        error={error as Error | null}
        rowKey={(r) => r.site_id}
      />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Site' : 'Create Site'}>
        <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          <div>
            <Label>Site Name</Label>
            <Input {...form.register('site_name')} placeholder="e.g. Pune Solar Park Sector B" />
            <FieldError message={form.formState.errors.site_name?.message} />
          </div>
          <div>
            <Label>Assigned User</Label>
            <Select {...form.register('user_id')}>
              <option value="">Select user</option>
              {(userOptions.data ?? []).map((u) => (
                <option key={u.user_id} value={u.user_id}>
                  {u.name}
                </option>
              ))}
            </Select>
            <FieldError message={form.formState.errors.user_id?.message} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={`Missions at ${viewing?.site_name ?? ''}`}
        maxWidth="max-w-xl"
      >
        {missionsQuery.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : (missionsQuery.data?.length ?? 0) === 0 ? (
          <p className="text-xs text-slate-500">No missions located at this site yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {missionsQuery.data?.map((m) => (
              <div key={m.mission_id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <p className="font-medium text-slate-800">{m.drones?.model ?? 'Drone'}</p>
                  <p className="text-xs text-slate-500">{formatDateTime(m.start_time ?? m.created_at)}</p>
                </div>
                <Badge tone={statusTone(m.status)}>{m.status}</Badge>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.site_id)}
        loading={deleteMutation.isPending}
        description={`Delete site "${deleting?.site_name}"? Sites with existing missions cannot be deleted.`}
      />
    </div>
  )
}
