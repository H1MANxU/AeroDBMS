import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { BatteryCharging, Plus, Trash2 } from 'lucide-react'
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
import { telemetrySchema } from '@/schemas'
import { missionsService } from '@/services/supabase/missions'
import { telemetryService } from '@/services/supabase/telemetry'
import type { TelemetryLog } from '@/types/database'
import { formatDateTime, getErrorMessage, toDateTimeLocalValue } from '@/utils/format'

type TelemetryFormValues = z.infer<typeof telemetrySchema>

export function TelemetryPage() {
  const queryClient = useQueryClient()
  const pagination = usePaginationState('ts', 'desc')
  const [missionFilter, setMissionFilter] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [deleting, setDeleting] = useState<TelemetryLog | null>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['telemetry', pagination.page, pagination.pageSize, missionFilter, pagination.sortBy, pagination.sortOrder],
    queryFn: () =>
      telemetryService.list({
        page: pagination.page,
        pageSize: pagination.pageSize,
        missionId: missionFilter || undefined,
        sortBy: pagination.sortBy,
        sortOrder: pagination.sortOrder,
      }),
  })

  const missionOptions = useQuery({
    queryKey: ['mission-options'],
    queryFn: () => missionsService.listAllOptions(),
  })

  const form = useForm<TelemetryFormValues>({
    resolver: zodResolver(telemetrySchema) as Resolver<TelemetryFormValues>,
    defaultValues: {
      mission_id: '',
      ts: toDateTimeLocalValue(new Date().toISOString()),
      battery_pct: 85,
    },
  })

  const createMutation = useMutation({
    mutationFn: (values: TelemetryFormValues) =>
      telemetryService.create({
        mission_id: values.mission_id,
        ts: new Date(values.ts).toISOString(),
        battery_pct: values.battery_pct,
      }),
    onSuccess: () => {
      toast.success('Telemetry log recorded')
      queryClient.invalidateQueries({ queryKey: ['telemetry'] })
      setFormOpen(false)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => telemetryService.remove(id),
    onSuccess: () => {
      toast.success('Telemetry log deleted')
      queryClient.invalidateQueries({ queryKey: ['telemetry'] })
      setDeleting(null)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const openCreate = () => {
    form.reset({
      mission_id: missionFilter || missionOptions.data?.[0]?.mission_id || '',
      ts: toDateTimeLocalValue(new Date().toISOString()),
      battery_pct: 85,
    })
    setFormOpen(true)
  }

  const columns: Column<TelemetryLog>[] = [
    {
      key: 'mission_id',
      header: 'Mission',
      render: (row) => (
        <div className="flex items-center gap-2">
          <code className="text-xs text-slate-600">{row.mission_id.slice(0, 8)}...</code>
          {row.missions?.status && (
            <Badge tone={statusTone(row.missions.status)}>{row.missions.status}</Badge>
          )}
        </div>
      ),
    },
    {
      key: 'battery_pct',
      header: 'Battery %',
      sortable: true,
      render: (row) => {
        const pct = Number(row.battery_pct)
        const barColor = pct > 50 ? 'bg-emerald-600' : pct > 25 ? 'bg-amber-500' : 'bg-red-600'
        return (
          <div className="flex items-center gap-2.5">
            <BatteryCharging className="h-4 w-4 text-slate-400" />
            <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-200">
              <div className={`h-full ${barColor}`} style={{ width: `${pct}%` }} />
            </div>
            <span className="text-xs font-semibold text-slate-800">{pct.toFixed(1)}%</span>
          </div>
        )
      },
    },
    {
      key: 'ts',
      header: 'Timestamp',
      sortable: true,
      render: (row) => <span className="text-xs text-slate-500">{formatDateTime(row.ts)}</span>,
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
        title="Telemetry Logs"
        description="Monitor battery percentage time-series data per mission."
        action={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Record Telemetry
          </Button>
        }
      />

      <Card className="p-3">
        <Select
          value={missionFilter}
          onChange={(e) => {
            setMissionFilter(e.target.value)
            pagination.setPage(1)
          }}
          className="w-80"
        >
          <option value="">All Missions</option>
          {(missionOptions.data ?? []).map((m) => (
            <option key={m.mission_id} value={m.mission_id}>
              {m.sites?.site_name ?? 'Site'} — {m.drones?.model ?? 'Drone'} ({m.status})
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
        rowKey={(r) => r.log_id}
      />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Record Telemetry Log">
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
              <Label>Battery Percentage (0–100%)</Label>
              <Input type="number" step="0.1" min={0} max={100} {...form.register('battery_pct')} />
              <FieldError message={form.formState.errors.battery_pct?.message} />
            </div>
            <div>
              <Label>Timestamp</Label>
              <Input type="datetime-local" {...form.register('ts')} />
              <FieldError message={form.formState.errors.ts?.message} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Saving...' : 'Record'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.log_id)}
        loading={deleteMutation.isPending}
      />
    </div>
  )
}
