import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Pencil, Plus, Search, Trash2 } from 'lucide-react'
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
import { userSchema } from '@/schemas'
import { organisationsService } from '@/services/supabase/organisations'
import { usersService } from '@/services/supabase/users'
import type { User } from '@/types/database'
import { formatDateTime, getErrorMessage } from '@/utils/format'

type UserFormValues = z.infer<typeof userSchema>

const ROLES = ['admin', 'operator', 'pilot', 'technician', 'viewer'] as const

export function UsersPage() {
  const queryClient = useQueryClient()
  const pagination = usePaginationState('created_at', 'desc')
  const [roleFilter, setRoleFilter] = useState('')
  const [orgFilter, setOrgFilter] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<User | null>(null)
  const [deleting, setDeleting] = useState<User | null>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['users', pagination.page, pagination.pageSize, pagination.search, roleFilter, orgFilter, pagination.sortBy, pagination.sortOrder],
    queryFn: () =>
      usersService.list({
        page: pagination.page,
        pageSize: pagination.pageSize,
        search: pagination.search,
        role: roleFilter || undefined,
        orgId: orgFilter || undefined,
        sortBy: pagination.sortBy,
        sortOrder: pagination.sortOrder,
      }),
  })

  const orgOptions = useQuery({
    queryKey: ['org-options'],
    queryFn: () => organisationsService.listAllOptions(),
  })

  const form = useForm<UserFormValues>({
    resolver: zodResolver(userSchema),
    defaultValues: { name: '', role: 'operator', org_id: '' },
  })

  const saveMutation = useMutation({
    mutationFn: (values: UserFormValues) =>
      editing ? usersService.update(editing.user_id, values) : usersService.create(values),
    onSuccess: () => {
      toast.success(editing ? 'User updated' : 'User created')
      queryClient.invalidateQueries({ queryKey: ['users'] })
      queryClient.invalidateQueries({ queryKey: ['user-options'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      setFormOpen(false)
      setEditing(null)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => usersService.remove(id),
    onSuccess: () => {
      toast.success('User deleted')
      queryClient.invalidateQueries({ queryKey: ['users'] })
      queryClient.invalidateQueries({ queryKey: ['user-options'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
      setDeleting(null)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const openCreate = () => {
    setEditing(null)
    form.reset({ name: '', role: 'operator', org_id: orgOptions.data?.[0]?.org_id ?? '' })
    setFormOpen(true)
  }

  const openEdit = (user: User) => {
    setEditing(user)
    form.reset({ name: user.name, role: user.role, org_id: user.org_id })
    setFormOpen(true)
  }

  const columns: Column<User>[] = [
    {
      key: 'name',
      header: 'Name',
      sortable: true,
      render: (row) => <span className="font-medium text-slate-900">{row.name}</span>,
    },
    {
      key: 'role',
      header: 'Role',
      sortable: true,
      render: (row) => <Badge tone={row.role === 'admin' ? 'green' : 'neutral'}>{row.role}</Badge>,
    },
    {
      key: 'org_id',
      header: 'Organisation',
      render: (row) => <span className="text-slate-600">{row.organisations?.org_name ?? '—'}</span>,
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
        title="Users"
        description="Manage pilots, operators, technicians, and organisation administrators."
        action={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add User
          </Button>
        }
      />

      <Card className="p-3 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search by name..."
            value={pagination.search}
            onChange={(e) => pagination.handleSearchChange(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value)
            pagination.setPage(1)
          }}
          className="w-40"
        >
          <option value="">All Roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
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
        rowKey={(r) => r.user_id}
      />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit User' : 'Create User'}>
        <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          <div>
            <Label>Full Name</Label>
            <Input {...form.register('name')} placeholder="e.g. Priya Nair" />
            <FieldError message={form.formState.errors.name?.message} />
          </div>
          <div>
            <Label>Role</Label>
            <Select {...form.register('role')}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
            <FieldError message={form.formState.errors.role?.message} />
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
              {saveMutation.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.user_id)}
        loading={deleteMutation.isPending}
        description={`Delete user "${deleting?.name}"? Users referenced by sites, templates, or missions cannot be deleted.`}
      />
    </div>
  )
}
