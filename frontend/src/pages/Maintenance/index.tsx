import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Pencil, Plus, Trash2 } from 'lucide-react'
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
  Textarea,
} from '@/components/common/ui'
import { DataTable, type Column } from '@/components/tables/DataTable'
import { usePaginationState } from '@/hooks/usePaginationState'
import { maintenanceSchema } from '@/schemas'
import { dronesService } from '@/services/supabase/drones'
import { maintenanceService } from '@/services/supabase/maintenance'
import { usersService } from '@/services/supabase/users'
import type { MaintenanceLog } from '@/types/database'
import { formatDateTime, getErrorMessage, toDateTimeLocalValue } from '@/utils/format'

type MaintFormValues = z.infer<typeof maintenanceSchema>

const MAINT_TYPES = [
  'routine',
  'repair',
  'calibration',
  'battery_service',
  'firmware_update',
  'inspection',
] as const

export function MaintenancePage() {
  const queryClient = useQueryClient()
  const pagination = usePaginationState('timestamp', 'desc')
  const [droneFilter, setDroneFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<MaintenanceLog | null>(null)
  const [deleting, setDeleting] = useState<MaintenanceLog | null>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['maintenance', pagination.page, pagination.pageSize, droneFilter, typeFilter, pagination.sortBy, pagination.sortOrder],
    queryFn: () =>
      maintenanceService.list({
        page: pagination.page,
        pageSize: pagination.pageSize,
        droneId: droneFilter || undefined,
        maintType: typeFilter || undefined,
        sortBy: pagination.sortBy,
        sortOrder: pagination.sortOrder,
      }),
  })

  const droneOptions = useQuery({ queryKey: ['drone-options'], queryFn: () => dronesService.listAllOptions() })
  const userOptions = useQuery({ queryKey: ['user-options'], queryFn: () => usersService.listAllOptions() })

  const form = useForm<MaintFormValues>({
    resolver: zodResolver(maintenanceSchema),
    defaultValues: {
      maint_type: 'routine',
      description: '',
      timestamp: toDateTimeLocalValue(new Date().toISOString()),
      drone_id: '',
      user_id: '',
    },
  })

  const saveMutation = useMutation({
    mutationFn: (values: MaintFormValues) => {
      const payload = {
        maint_type: values.maint_type,
        description: values.description,
        timestamp: new Date(values.timestamp).toISOString(),
        drone_id: values.drone_id,
        user_id: values.user_id || null,
      }
      return editing
        ? maintenanceService.update(editing.maint_id, payload)
        : maintenanceService.create(payload)
    },
    onSuccess: () => {
      toast.success(editing ? 'Maintenance log updated' : 'Maintenance log created')
      queryClient.invalidateQueries({ queryKey: ['maintenance'] })
      queryClient.invalidateQueries({ queryKey: ['drone-maintenance-history'] })
      setFormOpen(false)
      setEditing(null)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => maintenanceService.remove(id),
    onSuccess: () => {
      toast.success('Maintenance log deleted')
      queryClient.invalidateQueries({ queryKey: ['maintenance'] })
      setDeleting(null)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const openCreate = () => {
    setEditing(null)
    form.reset({
      maint_type: 'routine',
      description: '',
      timestamp: toDateTimeLocalValue(new Date().toISOString()),
      drone_id: droneOptions.data?.[0]?.drone_id ?? '',
      user_id: userOptions.data?.[0]?.user_id ?? '',
    })
    setFormOpen(true)
  }

  const openEdit = (log: MaintenanceLog) => {
    setEditing(log)
    form.reset({
      maint_type: log.maint_type,
      description: log.description,
      timestamp: toDateTimeLocalValue(log.timestamp),
      drone_id: log.drone_id,
      user_id: log.user_id ?? '',
    })
    setFormOpen(true)
  }

  const columns: Column<MaintenanceLog>[] = [
    {
      key: 'drone_id',
      header: 'Drone',
      render: (row) => (
        <span className="font-medium text-slate-900">
          {row.drones ? `${row.drones.model} (${row.drones.serial_no})` : '—'}
        </span>
      ),
    },
    {
      key: 'maint_type',
      header: 'Type',
      sortable: true,
      render: (row) => <Badge tone="amber">{row.maint_type.replace('_', ' ')}</Badge>,
    },
    {
      key: 'description',
      header: 'Description',
      render: (row) => <span className="text-slate-700 line-clamp-2 max-w-md">{row.description}</span>,
    },
    {
      key: 'user_id',
      header: 'Technician',
      render: (row) => <span className="text-slate-600">{row.users?.name ?? 'Unassigned'}</span>,
    },
    {
      key: 'timestamp',
      header: 'Timestamp',
      sortable: true,
      render: (row) => <span className="text-xs text-slate-500">{formatDateTime(row.timestamp)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (row) => (
        <div className="flex justify-end gap-1">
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
        title="Maintenance Logs"
        description="Track airframe repairs, calibrations, firmware updates, and battery servicing."
        action={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Log Maintenance
          </Button>
        }
      />

      <Card className="p-3 flex flex-wrap gap-3">
        <Select
          value={droneFilter}
          onChange={(e) => {
            setDroneFilter(e.target.value)
            pagination.setPage(1)
          }}
          className="w-64"
        >
          <option value="">All Drones</option>
          {(droneOptions.data ?? []).map((d) => (
            <option key={d.drone_id} value={d.drone_id}>
              {d.model} ({d.serial_no})
            </option>
          ))}
        </Select>
        <Select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value)
            pagination.setPage(1)
          }}
          className="w-48"
        >
          <option value="">All Maintenance Types</option>
          {MAINT_TYPES.map((t) => (
            <option key={t} value={t}>
              {t.replace('_', ' ')}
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
        rowKey={(r) => r.maint_id}
      />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Maintenance Log' : 'Create Maintenance Log'}>
        <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          <div>
            <Label>Drone</Label>
            <Select {...form.register('drone_id')}>
              <option value="">Select drone</option>
              {(droneOptions.data ?? []).map((d) => (
                <option key={d.drone_id} value={d.drone_id}>
                  {d.model} ({d.serial_no})
                </option>
              ))}
            </Select>
            <FieldError message={form.formState.errors.drone_id?.message} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Maintenance Type</Label>
              <Select {...form.register('maint_type')}>
                {MAINT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.replace('_', ' ')}
                  </option>
                ))}
              </Select>
              <FieldError message={form.formState.errors.maint_type?.message} />
            </div>
            <div>
              <Label>Timestamp</Label>
              <Input type="datetime-local" {...form.register('timestamp')} />
              <FieldError message={form.formState.errors.timestamp?.message} />
            </div>
          </div>
          <div>
            <Label>Performed By (Optional)</Label>
            <Select {...form.register('user_id')}>
              <option value="">Unassigned</option>
              {(userOptions.data ?? []).map((u) => (
                <option key={u.user_id} value={u.user_id}>
                  {u.name} ({u.role})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Description</Label>
            <Textarea {...form.register('description')} placeholder="Describe inspection, parts replaced, or calibration results..." />
            <FieldError message={form.formState.errors.description?.message} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Create Log'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.maint_id)}
        loading={deleteMutation.isPending}
      />
    </div>
  )
}
