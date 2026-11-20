import React from 'react';
import { X } from 'lucide-react';

export default function LicenseModal({ handleGenerateLicenses, licenseForm, loading, setLicenseForm, setShowLicenseModal, showLicenseModal, tenants }) {
  if (!(showLicenseModal)) return null;
  return (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h3>Generar Licencias</h3>
              <button className="btn-icon" onClick={() => setShowLicenseModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleGenerateLicenses}>
              <div className="form-group">
                <label>Seleccionar Tenant</label>
                <select 
                  value={licenseForm.tenant_id}
                  onChange={e => setLicenseForm({ ...licenseForm, tenant_id: e.target.value })}
                  required
                >
                  <option value="">Selecciona un tenant</option>
                  {tenants.map(t => (
                    <option key={t.id} value={t.tenant_id}>{t.tenant_id}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Cantidad de Licencias a Generar</label>
                <input 
                  type="number" 
                  min="1"
                  max="1000"
                  value={licenseForm.quantity}
                  onChange={e => setLicenseForm({ ...licenseForm, quantity: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Costo Unitario (Informativo)</label>
                <input 
                  type="number" 
                  step="0.01"
                  min="0"
                  value={licenseForm.unit_cost}
                  onChange={e => setLicenseForm({ ...licenseForm, unit_cost: e.target.value })}
                  required
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-light" onClick={() => setShowLicenseModal(false)}>Cancelar</button>
                <button type="submit" disabled={loading} className="btn btn-primary">Generar</button>
              </div>
            </form>
          </div>
        </div>
  );
}
