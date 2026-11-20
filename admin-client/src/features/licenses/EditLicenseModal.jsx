import React from 'react';
import { X } from 'lucide-react';

export default function EditLicenseModal({ editLicenseForm, editingLicense, handleSaveLicenseEdit, loading, setEditLicenseForm, setShowEditLicenseModal, showEditLicenseModal }) {
  if (!(showEditLicenseModal && editingLicense)) return null;
  return (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h3>Editar Licencia</h3>
              <button className="btn-icon" onClick={() => setShowEditLicenseModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSaveLicenseEdit}>
              <div className="form-group">
                <label>Dispositivo (IMEI)</label>
                <input 
                  type="text" 
                  value={editLicenseForm.device_imei}
                  onChange={e => setEditLicenseForm({ ...editLicenseForm, device_imei: e.target.value })}
                  placeholder="Ej. 123456789012345"
                />
              </div>
              <div className="form-group">
                <label>Estado</label>
                <select 
                  value={editLicenseForm.status}
                  onChange={e => setEditLicenseForm({ ...editLicenseForm, status: e.target.value })}
                >
                  <option value="available">DISPONIBLE</option>
                  <option value="active">ACTIVA</option>
                  <option value="suspended">SUSPENDIDA</option>
                </select>
              </div>
              <div className="form-group">
                <label>Costo Unitario</label>
                <input 
                  type="number" 
                  step="0.01"
                  min="0"
                  value={editLicenseForm.unit_cost}
                  onChange={e => setEditLicenseForm({ ...editLicenseForm, unit_cost: e.target.value })}
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-light" onClick={() => setShowEditLicenseModal(false)}>Cancelar</button>
                <button type="submit" disabled={loading} className="btn btn-primary">Guardar</button>
              </div>
            </form>
          </div>
        </div>
  );
}
