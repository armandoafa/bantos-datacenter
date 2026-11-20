import React from 'react';
import { X } from 'lucide-react';
import { PasswordInput } from '../../shared/PasswordInput';
import { API } from '../../api/config';

export default function TenantModal({ editingTenant, handleSaveTenant, loading, setShowTenantModal, setTenantForm, showTenantModal, tenantForm }) {
  if (!(showTenantModal)) return null;
  return (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h3>{editingTenant ? 'Editar Tenant' : 'Registrar Nuevo Tenant'}</h3>
              <button className="btn-icon" onClick={() => setShowTenantModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSaveTenant}>
              <div className="form-group">
                <label>Tenant ID (Identificador único)</label>
                <input 
                  type="text" 
                  value={tenantForm.tenant_id}
                  onChange={e => setTenantForm({ ...tenantForm, tenant_id: e.target.value.toLowerCase().replace(/\s+/g, '') })}
                  disabled={!!editingTenant}
                  required
                />
              </div>
              <div className="form-group">
                <label>Nombre de la Empresa</label>
                <input 
                  type="text" 
                  value={tenantForm.company_name}
                  onChange={e => setTenantForm({ ...tenantForm, company_name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Usuario API Upya</label>
                <input 
                  type="text" 
                  value={tenantForm.upya_user}
                  onChange={e => setTenantForm({ ...tenantForm, upya_user: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Contraseña API Upya</label>
                <PasswordInput 
                  value={tenantForm.upya_pass}
                  onChange={e => setTenantForm({ ...tenantForm, upya_pass: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Estado del Tenant</label>
                <select 
                  value={tenantForm.status} 
                  onChange={e => setTenantForm({ ...tenantForm, status: e.target.value })}
                >
                  <option value="active">Activo</option>
                  <option value="suspended">Suspendido / Deshabilitado</option>
                </select>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-light" onClick={() => setShowTenantModal(false)}>Cancelar</button>
                <button type="submit" disabled={loading} className="btn btn-primary">Guardar Cambios</button>
              </div>
            </form>
          </div>
        </div>
  );
}
