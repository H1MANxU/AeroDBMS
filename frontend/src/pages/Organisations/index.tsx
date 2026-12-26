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
  Skeleton,
  statusTone,
} from '@/components/common/ui'
import { DataTable, type Column } from '@/components/tables/DataTable'
import { usePaginationState } from '@/hooks/usePaginationState'
import { organisationSchema } from '@/schemas'
import { organisationsService } from '@/services/supabase/organisations'
import type { Organisation } from '@/types/database'
import { formatDateTime, getErrorMessage } from '@/utils/format'

type OrgFormValues = z.infer<typeof organisationSchema>

export function OrganisationsPage() {
  const queryClient = useQueryClient()
  const pagination = usePaginationState('created_at', 'desc')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Organisation | null>(null)
  const [deleting, setDeleting] = useState<Organisation | null>(null)
  const [viewing, setViewing] = useState<Organisation | null>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['organisations', pagination.page, pagination.pageSize, pagination.search, pagination.sortBy, pagination.sortOrder],
    queryFn: () =>
      organisationsService.list({
        page: pagination.page,
        pageSize: pagination.pageSize,
        search: pagination.search,
        sortBy: pagination.sortBy,
        sortOrder: pagination.sortOrder,
      }),
  })

  const detailsQuery = useQuery({
    queryKey: ['organisation-details', viewing?.org_id],
    queryFn: () => organisationsService.getDetails(viewing!.org_id),
    enabled: Boolean(viewing),
  })

  const form = useForm<OrgFormValues>({
    resolver: zodResolver(organisationSchema),
    defaultValues: { org_name: '', contact_email: '' },
  })

  const saveMutation = useMutation({
    mutationFn: (values: OrgFormValues) =>
      editing ? organisationsService.update(editing.org_id, values) : organisationsService.create(values),
    onSuccess: () => {
      toast.success(editing ? 'Organisation updated' : 'Organisation created')
      queryClient.invalidateQueries({ queryKey: ['organisations'] })
      queryClient.invalidateQueries({ queryKey: ['org-options'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      setFormOpen(false)
      setEditing(null)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => organisationsService.remove(id),
    onSuccess: () => {
      toast.success('Organisation deleted')
      queryClient.invalidateQueries({ queryKey: ['organisations'] })
      queryClient.invalidateQueries({ queryKey: ['org-options'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      setDeleting(null)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const openCreate = () => {
    setEditing(null)
    form.reset({ org_name: '', contact_email: '' })
    setFormOpen(true)
  }

  const openEdit = (org: Organisation) => {
    setEditing(org)
    form.reset({ org_name: org.org_name, contact_email: org.contact_email })
    setFormOpen(true)
  }

  const columns: Column<Organisation>[] = [
    {
      key: 'org_name',
      header: 'Organisation Name',
      sortable: true,
      render: (row) => <span className="font-medium text-slate-900">{row.org_name}</span>,
    },
    {
      key: 'contact_email',
      header: 'Contact Email',
      sortable: true,
      render: (row) => <span className="text-slate-600">{row.contact_email}</span>,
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
          <Button variant="ghost" size="sm" onClick={() => setViewing(row)} title="View details">
            <Eye className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => openEdit(row)} title="Edit">
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setDeleting(row)} title="Delete">
            <Trash2 className="h-3.5 w-3.5 text-red-600" />
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <PageHeader
        title="Organisations"
        description="Manage fleet-owning organisations and inspect their associated users and drones."
        action={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Organisation
          </Button>
        }
      />

      <Card className="p-3">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search by name or email..."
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
        rowKey={(r) => r.org_id}
      />

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Organisation' : 'Create Organisation'}
      >
        <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          <div>
            <Label>Organisation Name</Label>
            <Input {...form.register('org_name')} placeholder="e.g. AeroSurvey India Pvt Ltd" />
            <FieldError message={form.formState.errors.org_name?.message} />
          </div>
          <div>
            <Label>Contact Email</Label>
            <Input {...form.register('contact_email')} placeholder="ops@organisation.com" />
            <FieldError message={form.formState.errors.contact_email?.message} />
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
        title={viewing?.org_name ?? 'Organisation Details'}
        description={viewing?.contact_email}
        maxWidth="max-w-2xl"
      >
        {detailsQuery.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : (
          <div className="space-y-5">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Associated Users ({detailsQuery.data?.users.length ?? 0})
              </h3>
              {(detailsQuery.data?.users.length ?? 0) === 0 ? (
                <p className="text-xs text-slate-500">No users assigned.</p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
                  {detailsQuery.data?.users.map((u) => (
                    <div key={u.user_id} className="flex items-center justify-between px-3 py-2 text-sm">
                      <span className="font-medium text-slate-800">{u.name}</span>
                      <Badge>{u.role}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Associated Drones ({detailsQuery.data?.drones.length ?? 0})
              </h3>
              {(detailsQuery.data?.drones.length ?? 0) === 0 ? (
                <p className="text-xs text-slate-500">No drones registered.</p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
                  {detailsQuery.data?.drones.map((d) => (
                    <div key={d.drone_id} className="flex items-center justify-between px-3 py-2 text-sm">
                      <div>
                        <span className="font-medium text-slate-800">{d.model}</span>
                        <span className="ml-2 text-xs text-slate-500">({d.serial_no})</span>
                      </div>
                      <Badge tone={statusTone(d.status)}>{d.status.replace('_', ' ')}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.org_id)}
        loading={deleteMutation.isPending}
        description={`Delete "${deleting?.org_name}"? Organisations with existing users or drones cannot be deleted due to RESTRICT foreign key constraints.`}
      />
    </div>
  )
}
