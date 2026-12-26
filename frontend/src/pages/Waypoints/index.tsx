import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm, type Resolver } from 'react-hook-form'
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
  statusTone,
} from '@/components/common/ui'
import { DataTable, type Column } from '@/components/tables/DataTable'
import { usePaginationState } from '@/hooks/usePaginationState'
import { waypointSchema } from '@/schemas'
import { missionsService } from '@/services/supabase/missions'
import { waypointsService } from '@/services/supabase/waypoints'
import type { Waypoint } from '@/types/database'
import { getErrorMessage } from '@/utils/format'

type WaypointFormValues = z.infer<typeof waypointSchema>

export function WaypointsPage() {
  const queryClient = useQueryClient()
  const pagination = usePaginationState('wp_seq', 'asc')
  const [missionFilter, setMissionFilter] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Waypoint | null>(null)
  const [deleting, setDeleting] = useState<Waypoint | null>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['waypoints', pagination.page, pagination.pageSize, missionFilter, pagination.sortBy, pagination.sortOrder],
    queryFn: () =>
      waypointsService.list({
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

  const form = useForm<WaypointFormValues>({
    resolver: zodResolver(waypointSchema) as Resolver<WaypointFormValues>,
    defaultValues: {
      mission_id: '',
      wp_seq: 1,
      latitude: 12.9716,
      longitude: 77.5946,
      alt_agl: 80,
    },
  })

  const saveMutation = useMutation({
    mutationFn: (values: WaypointFormValues) =>
      editing
        ? waypointsService.update(editing.mission_id, editing.wp_seq, {
            latitude: values.latitude,
            longitude: values.longitude,
            alt_agl: values.alt_agl,
          })
        : waypointsService.create(values),
    onSuccess: () => {
      toast.success(editing ? 'Waypoint updated' : 'Waypoint added')
      queryClient.invalidateQueries({ queryKey: ['waypoints'] })
      setFormOpen(false)
      setEditing(null)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const deleteMutation = useMutation({
    mutationFn: (wp: Waypoint) => waypointsService.remove(wp.mission_id, wp.wp_seq),
    onSuccess: () => {
      toast.success('Waypoint deleted')
      queryClient.invalidateQueries({ queryKey: ['waypoints'] })
      setDeleting(null)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const openCreate = () => {
    setEditing(null)
    form.reset({
      mission_id: missionFilter || missionOptions.data?.[0]?.mission_id || '',
      wp_seq: 1,
      latitude: 12.9716,
      longitude: 77.5946,
      alt_agl: 80,
    })
    setFormOpen(true)
  }

  const openEdit = (wp: Waypoint) => {
    setEditing(wp)
    form.reset({
      mission_id: wp.mission_id,
      wp_seq: wp.wp_seq,
      latitude: wp.latitude,
      longitude: wp.longitude,
      alt_agl: wp.alt_agl,
    })
    setFormOpen(true)
  }

  const columns: Column<Waypoint>[] = [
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
      key: 'wp_seq',
      header: 'Seq #',
      sortable: true,
      render: (row) => <span className="font-semibold text-slate-900">WP-{row.wp_seq}</span>,
    },
    {
      key: 'latitude',
      header: 'Latitude',
      render: (row) => <code className="text-xs">{Number(row.latitude).toFixed(6)}</code>,
    },
    {
      key: 'longitude',
      header: 'Longitude',
      render: (row) => <code className="text-xs">{Number(row.longitude).toFixed(6)}</code>,
    },
    {
      key: 'alt_agl',
      header: 'Altitude (AGL)',
      sortable: true,
      render: (row) => <span>{row.alt_agl} m</span>,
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
        title="Waypoints"
        description="Weak entity with composite primary key (mission_id, wp_seq) storing GPS coordinates and AGL altitude."
        action={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Waypoint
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
        rowKey={(r) => `${r.mission_id}-${r.wp_seq}`}
      />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Waypoint' : 'Add Waypoint'}>
        <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          <div>
            <Label>Mission</Label>
            <Select {...form.register('mission_id')} disabled={Boolean(editing)}>
              <option value="">Select mission</option>
              {(missionOptions.data ?? []).map((m) => (
                <option key={m.mission_id} value={m.mission_id}>
                  {m.sites?.site_name ?? 'Site'} — {m.drones?.model ?? 'Drone'} ({m.status})
                </option>
              ))}
            </Select>
            <FieldError message={form.formState.errors.mission_id?.message} />
          </div>
          <div>
            <Label>Waypoint Sequence (wp_seq)</Label>
            <Input type="number" min={1} {...form.register('wp_seq')} disabled={Boolean(editing)} />
            <FieldError message={form.formState.errors.wp_seq?.message} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label>Latitude</Label>
              <Input type="number" step="0.000001" {...form.register('latitude')} />
              <FieldError message={form.formState.errors.latitude?.message} />
            </div>
            <div>
              <Label>Longitude</Label>
              <Input type="number" step="0.000001" {...form.register('longitude')} />
              <FieldError message={form.formState.errors.longitude?.message} />
            </div>
            <div>
              <Label>Alt AGL (m)</Label>
              <Input type="number" step="0.5" {...form.register('alt_agl')} />
              <FieldError message={form.formState.errors.alt_agl?.message} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Add Waypoint'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting)}
        loading={deleteMutation.isPending}
        description={`Delete waypoint WP-${deleting?.wp_seq} from this mission?`}
      />
    </div>
  )
}
