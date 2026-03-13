import { useEffect, useState } from 'react'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import { useRolesStore } from '../store/rolesStore'
import { RoleFormModal } from '../components/dashboard/RoleFormModal'
import type { JobRole } from '../types'
import toast from 'react-hot-toast'

export default function RolesPage() {
  const { roles, isLoading, fetchRoles, updateRole, deleteRole } = useRolesStore()
  const [modalOpen, setModalOpen] = useState(false)
  const [editingRole, setEditingRole] = useState<JobRole | null>(null)

  useEffect(() => {
    fetchRoles()
  }, [fetchRoles])

  function openCreate() {
    setEditingRole(null)
    setModalOpen(true)
  }

  function openEdit(role: JobRole) {
    setEditingRole(role)
    setModalOpen(true)
  }

  async function toggleActive(role: JobRole) {
    try {
      await updateRole(role.id, { is_active: !role.is_active })
      toast.success(role.is_active ? 'Role deactivated' : 'Role activated')
    } catch {
      toast.error('Failed to update role')
    }
  }

  async function handleDeactivate(role: JobRole) {
    if (!confirm(`Deactivate "${role.name}"?`)) return
    try {
      await deleteRole(role.id)
      toast.success('Role deactivated')
    } catch {
      toast.error('Failed to deactivate role')
    }
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Roles</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Manage job roles and their interview questions</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <Plus size={16} />
          New Role
        </button>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-16 text-gray-400 text-sm">Loading roles…</div>
        ) : roles.length === 0 ? (
          <div className="flex items-center justify-center py-16 text-gray-400 text-sm">No roles yet</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/50">
                <th className="text-left px-5 py-3 font-medium text-gray-600 dark:text-gray-300">Name</th>
                <th className="text-left px-5 py-3 font-medium text-gray-600 dark:text-gray-300">Min Exp</th>
                <th className="text-left px-5 py-3 font-medium text-gray-600 dark:text-gray-300">Skills</th>
                <th className="text-left px-5 py-3 font-medium text-gray-600 dark:text-gray-300">Questions</th>
                <th className="text-left px-5 py-3 font-medium text-gray-600 dark:text-gray-300">Status</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
              {roles.map((role) => (
                <tr key={role.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                  <td className="px-5 py-3">
                    <div className="font-medium text-gray-900 dark:text-gray-100">{role.name}</div>
                    {role.description && (
                      <div className="text-xs text-gray-400 dark:text-gray-500 truncate max-w-xs">{role.description}</div>
                    )}
                  </td>
                  <td className="px-5 py-3 text-gray-600 dark:text-gray-300">
                    {role.min_experience} {role.min_experience === 1 ? 'yr' : 'yrs'}
                  </td>
                  <td className="px-5 py-3 text-gray-600 dark:text-gray-300">{role.required_skills.length}</td>
                  <td className="px-5 py-3 text-gray-600 dark:text-gray-300">{role.questions.length}</td>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                        role.is_active
                          ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400'
                          : 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400'
                      }`}
                    >
                      {role.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1">
                      {/* Toggle active */}
                      <button
                        role="switch"
                        aria-checked={role.is_active}
                        onClick={() => toggleActive(role)}
                        title={role.is_active ? 'Deactivate' : 'Activate'}
                        className={`relative inline-flex h-5 w-9 items-center rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${role.is_active ? 'bg-green-500' : 'bg-gray-300 dark:bg-gray-600'}`}
                      >
                        <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform duration-200 ${role.is_active ? 'translate-x-4' : 'translate-x-0'}`} />
                      </button>

                      {/* Edit */}
                      <button
                        onClick={() => openEdit(role)}
                        title="Edit"
                        className="p-1.5 text-gray-400 hover:text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-900/30 rounded-lg transition-colors"
                      >
                        <Pencil size={15} />
                      </button>

                      {/* Delete */}
                      <button
                        onClick={() => handleDeactivate(role)}
                        title="Delete role"
                        className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <RoleFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        role={editingRole}
      />
    </div>
  )
}
