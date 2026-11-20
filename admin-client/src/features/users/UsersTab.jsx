import React from 'react';
import { ShieldCheck, Edit2, Trash2 } from 'lucide-react';

export default function UsersTab({ activeTab, handleDeleteUser, openEditUserModal, searchQuery, setEditingUserForScope, setScopeForm, setShowScopeModal, users }) {
  if (!(activeTab === 'users')) return null;
  return (
          <div className="card-table">
            <table>
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Email</th>
                  <th>Tenant ID</th>
                  <th>Rol General</th>
                  <th>Estado</th>
                  <th>Sucursal / Org</th>
                  <th>Rol Org</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {users
                  .filter(u => u.username.toLowerCase().includes(searchQuery.toLowerCase()) || (u.tenant_id && u.tenant_id.toLowerCase().includes(searchQuery.toLowerCase())))
                  .map(u => (
                    <tr key={u.id}>
                      <td className="font-bold">{u.username}</td>
                      <td>{u.email || '—'}</td>
                      <td className="text-muted">{u.tenant_id || 'Super Admin Global'}</td>
                      <td>
                        <span className={`badge ${u.role === 'admin' ? 'badge-primary' : 'badge-light'}`}>
                          {u.role}
                        </span>
                      </td>
                      <td>
                        <span className={`badge badge-${u.status === 'active' ? 'success' : 'danger'}`}>
                          {u.status === 'active' ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td>{u.org_name ? `${u.org_name} (${u.org_type})` : '—'}</td>
                      <td>{u.scope_role || '—'}</td>
                      <td>
                        <div className="action-buttons">
                          <button className="btn-icon text-indigo" onClick={() => openEditUserModal(u)} title="Editar Usuario"><Edit2 size={16} /></button>
                          <button 
                            className="btn-icon" 
                            title="Gestionar Alcance"
                            onClick={() => {
                              setEditingUserForScope(u);
                              setScopeForm({
                                org_id: u.org_id || '',
                                role: u.scope_role || 'STAFF',
                                tenant_id: u.tenant_id || ''
                              });
                              setShowScopeModal(true);
                            }}
                          >
                            <ShieldCheck size={16} />
                          </button>
                          <button className="btn-icon text-danger" onClick={() => handleDeleteUser(u.id)} title="Eliminar"><Trash2 size={16} /></button>
                        </div>
                      </td>
                    </tr>
                ))}
              </tbody>
            </table>
          </div>
  );
}
