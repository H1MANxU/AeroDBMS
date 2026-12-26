import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Search, Trash2 } from 'lucide-react'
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
  statusTone,
} from '@/components/common/ui'
import { DataTable, type Column } from '@/components/tables/DataTable'
import { usePaginationState } from '@/hooks/usePaginationState'
import { safetyEventSchema } from '@/schemas'
import { missionsService } from '@/services/supabase/missions'
import { safetyEventsService } from '@/services/supabase/safetyEvents'
import type { SafetyEvent } from '@/types/database'
import { formatDateTime, getErrorMessage, toDateTimeLocalValue } from '@/utils/format'

type SafetyFormValues = z.infer<typeof safetyEventSchema>

const SEVERITIES = ['low', 'medium', 'high', 'critical'] as const

export function SafetyEventsPage() {
  const queryClient = useQueryClient()
  const pagination = usePaginationState('time_stamp', 'desc')
  const [missionFilter, setMissionFilter] = useState('')
  const [severityFilter, setSeverityFilter] = useState('')
  const [eventTypeFilter, setEventTypeFilter] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [deleting, setDeleting] = useState<SafetyEvent | null>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: [
      'safety-events',
      pagination.page,
      pagination.pageSize,
      pagination.search,
      missionFilter,
      severityFilter,
      eventTypeFilter,
      pagination.sortBy,
      pagination.sortOrder,
    ],
    queryFn: () =>
      safetyEventsService.list({
        page: pagination.page,
        pageSize: pagination.pageSize,
        search: pagination.search,
        missionId: missionFilter || undefined,
        severity: severityFilter || undefined,
        eventType: eventTypeFilter || undefined,
        sortBy: pagination.sortBy,
        sortOrder: pagination.sortOrder,
      }),
  })

  const missionOptions = useQuery({
    queryKey: ['mission-options'],
    queryFn: () => missionsService.listAllOptions(),
  })

  const form = useForm<SafetyFormValues>({
    resolver: zodResolver(safetyEventSchema),
    defaultValues: {
      mission_id: '',
      time_stamp: toDateTimeLocalValue(new Date().toISOString()),
      event_type: 'wind_gust',
      severity: 'medium',
      details: '',
    },
  })

  const createMutation = useMutation({
    mutationFn: (values: SafetyFormValues) =>
      safetyEventsService.create({
        mission_id: values.mission_id,
        time_stamp: new Date(values.time_stamp).toISOString(),
        event_type: values.event_type,
        severity: values.severity,
        details: values.details,
      }),
    onSuccess: () => {
      toast.success('Safety event logged')
      queryClient.invalidateQueries({ queryKey: ['safety-events'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      setFormOpen(false)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => safetyEventsService.remove(id),
    onSuccess: () => {
      toast.success('Safety event deleted')
      queryClient.invalidateQueries({ queryKey: ['safety-events'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      setDeleting(null)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const openCreate = () => {
    form.reset({
      mission_id: missionFilter || missionOptions.data?.[0]?.mission_id || '',
      time_stamp: toDateTimeLocalValue(new Date().toISOString()),
      event_type: 'wind_gust',
      severity: 'medium',
      details: '',
    })
    setFormOpen(true)
  }

  const columns: Column<SafetyEvent>[] = [
    {
      key: 'event_type',
      header: 'Event Type',
      sortable: true,
      render: (row) => (
        <span className="font-medium text-slate-900 capitalize">{row.event_type.replace(/_/g, ' ')}</span>
      ),
    },
    {
      key: 'severity',
      header: 'Severity',
      sortable: true,
      render: (row) => <Badge tone={statusTone(row.severity)}>{row.severity}</Badge>,
    },
    {
      key: 'details',
      header: 'Details',
      render: (row) => <span className="text-slate-700 line-clamp-2 max-w-md">{row.details}</span>,
    },
    {
      key: 'mission_id',
      header: 'Mission',
      render: (row) => <code className="text-xs text-slate-500">{row.mission_id.slice(0, 8)}...</code>,
    },
    {
      key: 'time_stamp',
      header: 'Timestamp',
      sortable: true,
      render: (row) => <span className="text-xs text-slate-500">{formatDateTime(row.time_stamp)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (row) => (
        <Button variant="ghost" size="sm" onClick={() => setDeleting(row)}>
          <Trash2 className="h-3.5 w-3.5 text-red-600" />
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <PageHeader
        title="Safety Events"
        description="Log and audit flight anomalies, geofence warnings, and critical RTL events."
        action={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Log Safety Event
          </Button>
        }
      />

      <Card className="p-3 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search details..."
            value={pagination.search}
            onChange={(e) => pagination.handleSearchChange(e.target.value)}
            className="pl-9"
          />
        </div>
        <Input
          placeholder="Filter event type..."
          value={eventTypeFilter}
          onChange={(e) => {
            setEventTypeFilter(e.target.value)
            pagination.setPage(1)
          }}
          className="w-44"
        />
        <Select
          value={severityFilter}
          onChange={(e) => {
            setSeverityFilter(e.target.value)
            pagination.setPage(1)
          }}
          className="w-40"
        >
          <option value="">All Severities</option>
          {SEVERITIES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>
        <Select
          value={missionFilter}
          onChange={(e) => {
            setMissionFilter(e.target.value)
            pagination.setPage(1)
          }}
          className="w-64"
        >
          <option value="">All Missions</option>
          {(missionOptions.data ?? []).map((m) => (
            <option key={m.mission_id} value={m.mission_id}>
              {m.sites?.site_name ?? 'Site'} — {m.drones?.model ?? 'Drone'}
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
        rowKey={(r) => r.event_id}
      />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Log Safety Event">
        <form onSubmit={form.handleSubmit((v) => createMutation.mutate(v))} className="space-y-4">
          <div>
            <Label>Mission</Label>
            <Select {...form.register('mission_id')}>
              <option value="">Select mission</option>
              {(missionOptions.data ?? []).map((m) => (
                <option key={m.mission_id} value={m.mission_id}>
                  {m.sites?.site_name ?? 'Site'} — {m.drones?.model ?? 'Drone'} ({m.status})
                </option>
              ))}
            </Select>
            <FieldError message={form.formState.errors.mission_id?.message} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Event Type</Label>
              <Input {...form.register('event_type')} placeholder="e.g. wind_gust, low_battery" />
              <FieldError message={form.formState.errors.event_type?.message} />
            </div>
            <div>
              <Label>Severity</Label>
              <Select {...form.register('severity')}>
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
              <FieldError message={form.formState.errors.severity?.message} />
            </div>
          </div>
          <div>
            <Label>Timestamp</Label>
            <Input type="datetime-local" {...form.register('time_stamp')} />
            <FieldError message={form.formState.errors.time_stamp?.message} />
          </div>
          <div>
            <Label>Details</Label>
            <Textarea {...form.register('details')} placeholder="Describe the safety event and automated/pilot response..." />
            <FieldError message={form.formState.errors.details?.message} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Saving...' : 'Log Event'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.event_id)}
        loading={deleteMutation.isPending}
      />
    </div>
  )
}
