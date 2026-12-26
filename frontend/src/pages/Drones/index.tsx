import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { History, Pencil, Plus, Search, Trash2 } from 'lucide-react'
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
import { droneSchema } from '@/schemas'
import { dronesService } from '@/services/supabase/drones'
import { organisationsService } from '@/services/supabase/organisations'
import type { Drone } from '@/types/database'
import { formatDateTime, getErrorMessage } from '@/utils/format'

type DroneFormValues = z.infer<typeof droneSchema>

const DRONE_STATUSES = ['available', 'in_flight', 'maintenance', 'retired'] as const

export function DronesPage() {
  const queryClient = useQueryClient()
  const pagination = usePaginationState('created_at', 'desc')
  const [statusFilter, setStatusFilter] = useState('')
  const [orgFilter, setOrgFilter] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Drone | null>(null)
  const [deleting, setDeleting] = useState<Drone | null>(null)
  const [historyDrone, setHistoryDrone] = useState<Drone | null>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['drones', pagination.page, pagination.pageSize, pagination.search, statusFilter, orgFilter, pagination.sortBy, pagination.sortOrder],
    queryFn: () =>
      dronesService.list({
        page: pagination.page,
        pageSize: pagination.pageSize,
        search: pagination.search,
        status: statusFilter || undefined,
        orgId: orgFilter || undefined,
        sortBy: pagination.sortBy,
        sortOrder: pagination.sortOrder,
      }),
  })

  const orgOptions = useQuery({
    queryKey: ['org-options'],
    queryFn: () => organisationsService.listAllOptions(),
  })

  const historyQuery = useQuery({
    queryKey: ['drone-maintenance-history', historyDrone?.drone_id],
    queryFn: () => dronesService.getMaintenanceHistory(historyDrone!.drone_id),
    enabled: Boolean(historyDrone),
  })

  const form = useForm<DroneFormValues>({
    resolver: zodResolver(droneSchema),
    defaultValues: { model: '', serial_no: '', status: 'available', org_id: '' },
  })

  const saveMutation = useMutation({
    mutationFn: (values: DroneFormValues) =>
      editing ? dronesService.update(editing.drone_id, values) : dronesService.create(values),
    onSuccess: () => {
      toast.success(editing ? 'Drone updated' : 'Drone registered')
      queryClient.invalidateQueries({ queryKey: ['drones'] })
      queryClient.invalidateQueries({ queryKey: ['drone-options'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      setFormOpen(false)
      setEditing(null)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => dronesService.remove(id),
    onSuccess: () => {
      toast.success('Drone deleted')
      queryClient.invalidateQueries({ queryKey: ['drones'] })
      queryClient.invalidateQueries({ queryKey: ['drone-options'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      setDeleting(null)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const openCreate = () => {
    setEditing(null)
    form.reset({
      model: '',
      serial_no: '',
      status: 'available',
      org_id: orgOptions.data?.[0]?.org_id ?? '',
    })
    setFormOpen(true)
  }

  const openEdit = (drone: Drone) => {
    setEditing(drone)
    form.reset({
      model: drone.model,
      serial_no: drone.serial_no,
      status: drone.status,
      org_id: drone.org_id,
    })
    setFormOpen(true)
  }

  const columns: Column<Drone>[] = [
    {
      key: 'model',
      header: 'Model',
      sortable: true,
      render: (row) => <span className="font-medium text-slate-900">{row.model}</span>,
    },
    {
      key: 'serial_no',
      header: 'Serial No.',
      sortable: true,
      render: (row) => <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">{row.serial_no}</code>,
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (row) => <Badge tone={statusTone(row.status)}>{row.status.replace('_', ' ')}</Badge>,
    },
    {
      key: 'org_id',
      header: 'Organisation',
      render: (row) => <span className="text-slate-600">{row.organisations?.org_name ?? '—'}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (row) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="sm" onClick={() => setHistoryDrone(row)} title="Maintenance history">
            <History className="h-3.5 w-3.5" />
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
        title="Drones"
        description="Register UAV airframes, validate unique serial numbers, and track maintenance history."
        action={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Register Drone
          </Button>
        }
      />

      <Card className="p-3 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search model or serial no..."
            value={pagination.search}
            onChange={(e) => pagination.handleSearchChange(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value)
            pagination.setPage(1)
          }}
          className="w-44"
        >
          <option value="">All Statuses</option>
          {DRONE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace('_', ' ')}
            </option>
          ))}
        </Select>
        <Select
          value={orgFilter}
          onChange={(e) => {
            setOrgFilter(e.target.value)
            pagination.setPage(1)
          }}
          className="w-56"
        >
          <option value="">All Organisations</option>
          {(orgOptions.data ?? []).map((o) => (
            <option key={o.org_id} value={o.org_id}>
              {o.org_name}
            </option>
          ))}
        </Select>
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
        rowKey={(r) => r.drone_id}
      />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Drone' : 'Register Drone'}>
        <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          <div>
            <Label>Drone Model</Label>
            <Input {...form.register('model')} placeholder="e.g. DJI Matrice 350 RTK" />
            <FieldError message={form.formState.errors.model?.message} />
          </div>
          <div>
            <Label>Serial Number (Unique)</Label>
            <Input {...form.register('serial_no')} placeholder="e.g. SN-M350-900101" />
            <FieldError message={form.formState.errors.serial_no?.message} />
          </div>
          <div>
            <Label>Status</Label>
            <Select {...form.register('status')}>
              {DRONE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace('_', ' ')}
                </option>
              ))}
            </Select>
            <FieldError message={form.formState.errors.status?.message} />
          </div>
          <div>
            <Label>Organisation</Label>
            <Select {...form.register('org_id')}>
              <option value="">Select organisation</option>
              {(orgOptions.data ?? []).map((o) => (
                <option key={o.org_id} value={o.org_id}>
                  {o.org_name}
                </option>
              ))}
            </Select>
            <FieldError message={form.formState.errors.org_id?.message} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Register'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(historyDrone)}
        onClose={() => setHistoryDrone(null)}
        title={`Maintenance History — ${historyDrone?.model ?? ''}`}
        description={historyDrone?.serial_no}
        maxWidth="max-w-2xl"
      >
        {historyQuery.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : (historyQuery.data?.length ?? 0) === 0 ? (
          <p className="text-xs text-slate-500">No maintenance logs recorded for this drone.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {historyQuery.data?.map((log) => (
              <div key={log.maint_id} className="py-3 text-sm">
                <div className="flex items-center justify-between">
                  <Badge tone="amber">{log.maint_type.replace('_', ' ')}</Badge>
                  <span className="text-xs text-slate-400">{formatDateTime(log.timestamp)}</span>
                </div>
                <p className="mt-1 text-slate-700">{log.description}</p>
                {log.users?.name && (
                  <p className="mt-0.5 text-xs text-slate-500">Technician: {log.users.name}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.drone_id)}
        loading={deleteMutation.isPending}
        description={`Delete drone "${deleting?.model}" (${deleting?.serial_no})? Drones assigned to missions cannot be deleted.`}
      />
    </div>
  )
}
