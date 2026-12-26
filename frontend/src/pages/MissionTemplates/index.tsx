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
} from '@/components/common/ui'
import { DataTable, type Column } from '@/components/tables/DataTable'
import { usePaginationState } from '@/hooks/usePaginationState'
import { missionTemplateSchema } from '@/schemas'
import { missionTemplatesService } from '@/services/supabase/missionTemplates'
import { usersService } from '@/services/supabase/users'
import type { MissionTemplate } from '@/types/database'
import { getErrorMessage } from '@/utils/format'

type TemplateFormValues = z.infer<typeof missionTemplateSchema>

const PATTERNS = ['grid', 'crosshatch', 'corridor', 'orbit', 'perimeter', 'manual'] as const

export function MissionTemplatesPage() {
  const queryClient = useQueryClient()
  const pagination = usePaginationState('created_at', 'desc')
  const [patternFilter, setPatternFilter] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<MissionTemplate | null>(null)
  const [deleting, setDeleting] = useState<MissionTemplate | null>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['mission-templates', pagination.page, pagination.pageSize, patternFilter, pagination.sortBy, pagination.sortOrder],
    queryFn: () =>
      missionTemplatesService.list({
        page: pagination.page,
        pageSize: pagination.pageSize,
        patternType: patternFilter || undefined,
        sortBy: pagination.sortBy,
        sortOrder: pagination.sortOrder,
      }),
  })

  const userOptions = useQuery({ queryKey: ['user-options'], queryFn: () => usersService.listAllOptions() })

  const form = useForm<TemplateFormValues>({
    resolver: zodResolver(missionTemplateSchema) as Resolver<TemplateFormValues>,
    defaultValues: {
      pattern_type: 'grid',
      default_speed_mps: 10,
      default_overlap_pct: 75,
      camera_oblique_deg: 0,
      user_id: '',
    },
  })

  const saveMutation = useMutation({
    mutationFn: (values: TemplateFormValues) =>
      editing
        ? missionTemplatesService.update(editing.template_id, values)
        : missionTemplatesService.create(values),
    onSuccess: () => {
      toast.success(editing ? 'Template updated' : 'Template created')
      queryClient.invalidateQueries({ queryKey: ['mission-templates'] })
      queryClient.invalidateQueries({ queryKey: ['template-options'] })
      setFormOpen(false)
      setEditing(null)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => missionTemplatesService.remove(id),
    onSuccess: () => {
      toast.success('Template deleted')
      queryClient.invalidateQueries({ queryKey: ['mission-templates'] })
      queryClient.invalidateQueries({ queryKey: ['template-options'] })
      setDeleting(null)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const openCreate = () => {
    setEditing(null)
    form.reset({
      pattern_type: 'grid',
      default_speed_mps: 10,
      default_overlap_pct: 75,
      camera_oblique_deg: 0,
      user_id: userOptions.data?.[0]?.user_id ?? '',
    })
    setFormOpen(true)
  }

  const openEdit = (t: MissionTemplate) => {
    setEditing(t)
    form.reset({
      pattern_type: t.pattern_type,
      default_speed_mps: t.default_speed_mps,
      default_overlap_pct: t.default_overlap_pct,
      camera_oblique_deg: t.camera_oblique_deg,
      user_id: t.user_id,
    })
    setFormOpen(true)
  }

  const columns: Column<MissionTemplate>[] = [
    {
      key: 'pattern_type',
      header: 'Pattern Type',
      sortable: true,
      render: (row) => <Badge tone="green">{row.pattern_type}</Badge>,
    },
    {
      key: 'default_speed_mps',
      header: 'Speed (m/s)',
      sortable: true,
      render: (row) => <span>{row.default_speed_mps} m/s</span>,
    },
    {
      key: 'default_overlap_pct',
      header: 'Overlap (%)',
      sortable: true,
      render: (row) => <span>{row.default_overlap_pct}%</span>,
    },
    {
      key: 'camera_oblique_deg',
      header: 'Camera Oblique (°)',
      sortable: true,
      render: (row) => <span>{row.camera_oblique_deg}°</span>,
    },
    {
      key: 'user_id',
      header: 'Created By',
      render: (row) => <span className="text-slate-600">{row.users?.name ?? '—'}</span>,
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
        title="Mission Templates"
        description="Configure reusable flight patterns, speed, overlap percentage, and camera gimbal angles."
        action={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            New Template
          </Button>
        }
      />

      <Card className="p-3">
        <Select
          value={patternFilter}
          onChange={(e) => {
            setPatternFilter(e.target.value)
            pagination.setPage(1)
          }}
          className="w-48"
        >
          <option value="">All Patterns</option>
          {PATTERNS.map((p) => (
            <option key={p} value={p}>
              {p}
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
        rowKey={(r) => r.template_id}
      />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Template' : 'Create Template'}>
        <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          <div>
            <Label>Flight Pattern</Label>
            <Select {...form.register('pattern_type')}>
              {PATTERNS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </Select>
            <FieldError message={form.formState.errors.pattern_type?.message} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label>Speed (m/s)</Label>
              <Input type="number" step="0.1" {...form.register('default_speed_mps')} />
              <FieldError message={form.formState.errors.default_speed_mps?.message} />
            </div>
            <div>
              <Label>Overlap (%)</Label>
              <Input type="number" step="0.5" {...form.register('default_overlap_pct')} />
              <FieldError message={form.formState.errors.default_overlap_pct?.message} />
            </div>
            <div>
              <Label>Oblique (°)</Label>
              <Input type="number" step="0.5" {...form.register('camera_oblique_deg')} />
              <FieldError message={form.formState.errors.camera_oblique_deg?.message} />
            </div>
          </div>
          <div>
            <Label>Created By</Label>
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

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.template_id)}
        loading={deleteMutation.isPending}
        description="Delete this mission template? Templates instantiated by existing missions cannot be deleted."
      />
    </div>
  )
}
