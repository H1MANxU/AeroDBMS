import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react'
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
  statusTone,
} from '@/components/common/ui'
import { DataTable, type Column } from '@/components/tables/DataTable'
import { usePaginationState } from '@/hooks/usePaginationState'
import { missionSchema } from '@/schemas'
import { dronesService } from '@/services/supabase/drones'
import { missionsService } from '@/services/supabase/missions'
import { missionTemplatesService } from '@/services/supabase/missionTemplates'
import { sitesService } from '@/services/supabase/sites'
import { usersService } from '@/services/supabase/users'
import type { Mission } from '@/types/database'
import { formatDateTime, getErrorMessage, toDateTimeLocalValue } from '@/utils/format'

type MissionFormValues = z.infer<typeof missionSchema>

const MISSION_STATUSES = ['planned', 'active', 'completed', 'aborted', 'cancelled'] as const

export function MissionsPage() {
  const queryClient = useQueryClient()
  const pagination = usePaginationState('created_at', 'desc')
  const [statusFilter, setStatusFilter] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Mission | null>(null)
  const [deleting, setDeleting] = useState<Mission | null>(null)
  const [viewing, setViewing] = useState<Mission | null>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['missions', pagination.page, pagination.pageSize, statusFilter, pagination.sortBy, pagination.sortOrder],
    queryFn: () =>
      missionsService.list({
        page: pagination.page,
        pageSize: pagination.pageSize,
        status: statusFilter || undefined,
        sortBy: pagination.sortBy,
        sortOrder: pagination.sortOrder,
      }),
  })

  const droneOptions = useQuery({ queryKey: ['drone-options'], queryFn: () => dronesService.listAllOptions() })
  const siteOptions = useQuery({ queryKey: ['site-options'], queryFn: () => sitesService.listAllOptions() })
  const userOptions = useQuery({ queryKey: ['user-options'], queryFn: () => usersService.listAllOptions() })
  const templateOptions = useQuery({
    queryKey: ['template-options'],
    queryFn: () => missionTemplatesService.listAllOptions(),
  })

  const form = useForm<MissionFormValues>({
    resolver: zodResolver(missionSchema),
    defaultValues: {
      status: 'planned',
      start_time: '',
      end_time: '',
      drone_id: '',
      site_id: '',
      user_id: '',
      template_id: '',
    },
  })

  const saveMutation = useMutation({
    mutationFn: (values: MissionFormValues) => {
      const payload = {
        status: values.status,
        start_time: values.start_time ? new Date(values.start_time).toISOString() : null,
        end_time: values.end_time ? new Date(values.end_time).toISOString() : null,
        drone_id: values.drone_id,
        site_id: values.site_id,
        user_id: values.user_id,
        template_id: values.template_id,
      }
      return editing ? missionsService.update(editing.mission_id, payload) : missionsService.create(payload)
    },
    onSuccess: () => {
      toast.success(editing ? 'Mission updated' : 'Mission created')
      queryClient.invalidateQueries({ queryKey: ['missions'] })
      queryClient.invalidateQueries({ queryKey: ['mission-options'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      setFormOpen(false)
      setEditing(null)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => missionsService.remove(id),
    onSuccess: () => {
      toast.success('Mission deleted')
      queryClient.invalidateQueries({ queryKey: ['missions'] })
      queryClient.invalidateQueries({ queryKey: ['mission-options'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      setDeleting(null)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const openCreate = () => {
    setEditing(null)
    form.reset({
      status: 'planned',
      start_time: '',
      end_time: '',
      drone_id: droneOptions.data?.[0]?.drone_id ?? '',
      site_id: siteOptions.data?.[0]?.site_id ?? '',
      user_id: userOptions.data?.[0]?.user_id ?? '',
      template_id: templateOptions.data?.[0]?.template_id ?? '',
    })
    setFormOpen(true)
  }

  const openEdit = (m: Mission) => {
    setEditing(m)
    form.reset({
      status: m.status,
      start_time: toDateTimeLocalValue(m.start_time),
      end_time: toDateTimeLocalValue(m.end_time),
      drone_id: m.drone_id,
      site_id: m.site_id,
      user_id: m.user_id,
      template_id: m.template_id,
    })
    setFormOpen(true)
  }

  const columns: Column<Mission>[] = [
    {
      key: 'site_id',
      header: 'Site',
      render: (row) => <span className="font-medium text-slate-900">{row.sites?.site_name ?? '—'}</span>,
    },
    {
      key: 'drone_id',
      header: 'Drone',
      render: (row) => (
        <span className="text-slate-700">
          {row.drones ? `${row.drones.model} (${row.drones.serial_no})` : '—'}
        </span>
      ),
    },
    {
      key: 'user_id',
      header: 'Pilot / Operator',
      render: (row) => <span className="text-slate-600">{row.users?.name ?? '—'}</span>,
    },
    {
      key: 'template_id',
      header: 'Pattern',
      render: (row) => (
        <Badge tone="neutral">{row.mission_templates?.pattern_type ?? '—'}</Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (row) => <Badge tone={statusTone(row.status)}>{row.status}</Badge>,
    },
    {
      key: 'start_time',
      header: 'Start Time',
      sortable: true,
      render: (row) => <span className="text-xs text-slate-500">{formatDateTime(row.start_time)}</span>,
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
        title="Missions"
        description="Plan, assign, and monitor drone flight missions across sites and templates."
        action={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Create Mission
          </Button>
        }
      />

      <Card className="p-3 flex flex-wrap gap-3">
        <Select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value)
            pagination.setPage(1)
          }}
          className="w-48"
        >
          <option value="">All Mission Statuses</option>
          {MISSION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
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
        rowKey={(r) => r.mission_id}
      />

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Mission' : 'Create Mission'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
            <div>
              <Label>Site</Label>
              <Select {...form.register('site_id')}>
                <option value="">Select site</option>
                {(siteOptions.data ?? []).map((s) => (
                  <option key={s.site_id} value={s.site_id}>
                    {s.site_name}
                  </option>
                ))}
              </Select>
              <FieldError message={form.formState.errors.site_id?.message} />
            </div>
            <div>
              <Label>Pilot / Operator</Label>
              <Select {...form.register('user_id')}>
                <option value="">Select user</option>
                {(userOptions.data ?? []).map((u) => (
                  <option key={u.user_id} value={u.user_id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </Select>
              <FieldError message={form.formState.errors.user_id?.message} />
            </div>
            <div>
              <Label>Mission Template</Label>
              <Select {...form.register('template_id')}>
                <option value="">Select template</option>
                {(templateOptions.data ?? []).map((t) => (
                  <option key={t.template_id} value={t.template_id}>
                    {t.pattern_type} ({t.default_speed_mps} m/s)
                  </option>
                ))}
              </Select>
              <FieldError message={form.formState.errors.template_id?.message} />
            </div>
            <div>
              <Label>Status</Label>
              <Select {...form.register('status')}>
                {MISSION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
              <FieldError message={form.formState.errors.status?.message} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label>Start Time (Optional)</Label>
              <Input type="datetime-local" {...form.register('start_time')} />
              <FieldError message={form.formState.errors.start_time?.message} />
            </div>
            <div>
              <Label>End Time (Optional)</Label>
              <Input type="datetime-local" {...form.register('end_time')} />
              <FieldError message={form.formState.errors.end_time?.message} />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Create Mission'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title="Mission Details"
        description={viewing?.mission_id}
      >
        {viewing && (
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Status</dt>
              <dd className="mt-0.5">
                <Badge tone={statusTone(viewing.status)}>{viewing.status}</Badge>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Site</dt>
              <dd className="mt-0.5 font-medium">{viewing.sites?.site_name ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Drone</dt>
              <dd className="mt-0.5 font-medium">
                {viewing.drones ? `${viewing.drones.model} (${viewing.drones.serial_no})` : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Operator</dt>
              <dd className="mt-0.5 font-medium">{viewing.users?.name ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Template Pattern</dt>
              <dd className="mt-0.5 font-medium capitalize">
                {viewing.mission_templates?.pattern_type ?? '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Start Time</dt>
              <dd className="mt-0.5">{formatDateTime(viewing.start_time)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">End Time</dt>
              <dd className="mt-0.5">{formatDateTime(viewing.end_time)}</dd>
            </div>
          </dl>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.mission_id)}
        loading={deleteMutation.isPending}
        description="Delete this mission? Associated waypoints, telemetry logs, and safety events will cascade delete."
      />
    </div>
  )
}
