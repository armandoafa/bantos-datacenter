import React from 'react';
import { X } from 'lucide-react';

export default function ScopeModal({ editingUserForScope, handleUpdateScopes, loading, scopeForm, setScopeForm, setShowScopeModal, showScopeModal }) {
  if (!(showScopeModal && editingUserForScope)) return null;
  return (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h3>Administrar Alcance y Permisos</h3>
              <button className="btn-icon" onClick={() => setShowScopeModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleUpdateScopes}>
              <div className="form-group">
                <label>Usuario</label>
                <input type="text" value={editingUserForScope.username} disabled />
              </div>
              <div className="form-group">
                <label>ID de la Organización (Org ID de Upya)</label>
                <input 
                  type="text" 
                  value={scopeForm.org_id}
                  onChange={e => setScopeForm({ ...scopeForm, org_id: e.target.value, tenant_id: editingUserForScope.tenant_id })}
                  placeholder="ej. org-sucursal-centro"
                />
              </div>
              <div className="form-group">
                <label>Rol de Acceso en Sucursal</label>
                <select 
                  value={scopeForm.role}
                  onChange={e => setScopeForm({ ...scopeForm, role: e.target.value })}
                >
                  <option value="STAFF">STAFF</option>
                  <option value="MANAGER">MANAGER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-light" onClick={() => setShowScopeModal(false)}>Cancelar</button>
                <button type="submit" disabled={loading} className="btn btn-primary">Guardar Configuración</button>
              </div>
            </form>
          </div>
        </div>
  );
}
