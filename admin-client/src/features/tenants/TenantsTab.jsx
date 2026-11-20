import React from 'react';
import { Edit2, Trash2 } from 'lucide-react';

export default function TenantsTab({ activeTab, handleDeleteTenant, openEditTenantModal, searchQuery, tenants }) {
  if (!(activeTab === 'tenants')) return null;
  return (
          <div className="card-table">
            <table>
              <thead>
                <tr>
                  <th>Tenant ID</th>
                  <th>Nombre Comercial</th>
                  <th>Usuario</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {tenants
                  .filter(t => t.tenant_id.toLowerCase().includes(searchQuery.toLowerCase()) || (t.company_name && t.company_name.toLowerCase().includes(searchQuery.toLowerCase())))
                  .map(t => (
                    <tr key={t.id}>
                      <td className="font-bold text-indigo">{t.tenant_id}</td>
                      <td>{t.company_name || '—'}</td>
                      <td>{t.upya_user || '—'}</td>
                      <td>
                        <span className={`badge badge-${t.status === 'active' ? 'success' : 'danger'}`}>
                          {t.status === 'active' ? 'Activo' : 'Suspendido'}
                        </span>
                      </td>
                      <td>
                        <div className="action-buttons">
                          <button className="btn-icon text-indigo" onClick={() => openEditTenantModal(t)} title="Editar"><Edit2 size={16} /></button>
                          <button className="btn-icon text-danger" onClick={() => handleDeleteTenant(t.tenant_id)} title="Eliminar"><Trash2 size={16} /></button>
                        </div>
                      </td>
                    </tr>
                ))}
              </tbody>
            </table>
          </div>
  );
}
