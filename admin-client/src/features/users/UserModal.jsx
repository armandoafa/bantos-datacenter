import React from 'react';
import { X } from 'lucide-react';
import { PasswordInput } from '../../shared/PasswordInput';

export default function UserModal({ editingUser, handleSaveUser, loading, setShowUserModal, setUserForm, showUserModal, tenants, userForm }) {
  if (!(showUserModal)) return null;
  return (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h3>{editingUser ? 'Editar Usuario' : 'Crear Nuevo Usuario'}</h3>
              <button className="btn-icon" onClick={() => setShowUserModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSaveUser}>
              <div className="form-group">
                <label>Nombre de Usuario</label>
                <input 
                  type="text" 
                  value={userForm.username}
                  onChange={e => setUserForm({ ...userForm, username: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Email</label>
                <input 
                  type="email" 
                  value={userForm.email}
                  onChange={e => setUserForm({ ...userForm, email: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Contraseña {editingUser && '(Dejar vacío para mantener actual)'}</label>
                <PasswordInput 
                  placeholder={editingUser ? 'Nueva contraseña (opcional)' : 'Ingresa contraseña'}
                  value={userForm.password}
                  onChange={e => setUserForm({ ...userForm, password: e.target.value })}
                  required={!editingUser}
                />
              </div>
              <div className="form-group">
                <label>Asignar Tenant</label>
                <select 
                  value={userForm.tenant_id}
                  onChange={e => setUserForm({ ...userForm, tenant_id: e.target.value })}
                  required
                >
                  <option value="">Selecciona un tenant</option>
                  <option value="NULL">Sin Tenant (Super Admin Global)</option>
                  {tenants.map(t => (
                    <option key={t.id} value={t.tenant_id}>{t.tenant_id}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Rol General</label>
                <select 
                  value={userForm.role}
                  onChange={e => setUserForm({ ...userForm, role: e.target.value })}
                >
                  <option value="admin">Administrador</option>
                  <option value="manager">Manager</option>
                  <option value="agent">Agente</option>
                </select>
              </div>
              <div className="form-group">
                <label>Estado del Usuario</label>
                <select 
                  value={userForm.status} 
                  onChange={e => setUserForm({ ...userForm, status: e.target.value })}
                >
                  <option value="active">Activo</option>
                  <option value="inactive">Inactivo / Deshabilitado</option>
                </select>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-light" onClick={() => setShowUserModal(false)}>Cancelar</button>
                <button type="submit" disabled={loading} className="btn btn-primary">Guardar Usuario</button>
              </div>
            </form>
          </div>
        </div>
  );
}
