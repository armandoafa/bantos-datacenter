import React from 'react';
import { Check, Edit2, AlertCircle, Trash2, Key } from 'lucide-react';
import { LICENSES_PER_PAGE } from '../../shared/constants';

export default function LicensesTab({ activeTab, handleDeleteLicense, handleToggleLicenseStatus, licenseFilterImei, licenseFilterTenant, licensePage, licenses, openEditLicenseModal, searchQuery, setLicenseFilterImei, setLicenseFilterTenant, setLicensePage, tenants }) {
  if (!(activeTab === 'licenses')) return null;
  return (
          <div>
            {/* KPI Licencias */}
            <div className="kpi-grid" style={{ marginBottom: '24px' }}>
              <div className="kpi-card">
                <div className="kpi-icon text-indigo"><Key size={24} /></div>
                <div>
                  <h3>Disponibles</h3>
                  <p className="kpi-value">{licenses.filter(l => l.status === 'available').length}</p>
                  <span>Licencias sin usar</span>
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-icon text-emerald"><Check size={24} /></div>
                <div>
                  <h3>Activas</h3>
                  <p className="kpi-value">{licenses.filter(l => l.status === 'active').length}</p>
                  <span>Asignadas a dispositivos</span>
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-icon text-danger"><AlertCircle size={24} /></div>
                <div>
                  <h3>Suspendidas</h3>
                  <p className="kpi-value">{licenses.filter(l => l.status === 'suspended').length}</p>
                  <span>Uso bloqueado</span>
                </div>
              </div>
            </div>

            {/* Barra de filtros dedicada */}
            <div className="license-filters">
              <div className="filter-group">
                <label>Filtrar por Tenant</label>
                <select
                  value={licenseFilterTenant}
                  onChange={e => setLicenseFilterTenant(e.target.value)}
                >
                  <option value="">Todos los tenants</option>
                  {[...new Set(licenses.map(l => l.tenant_id))].map(tid => (
                    <option key={tid} value={tid}>{tid}</option>
                  ))}
                </select>
              </div>
              <div className="filter-group">
                <label>Filtrar por IMEI</label>
                <input
                  type="text"
                  placeholder="Ej. 356938035643809"
                  value={licenseFilterImei}
                  onChange={e => setLicenseFilterImei(e.target.value)}
                />
              </div>
            </div>

            {(() => {
              const filteredLicenses = licenses.filter(l => {
                const matchSearch = !searchQuery || 
                  l.license_key.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  l.tenant_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  (l.device_imei && l.device_imei.toLowerCase().includes(searchQuery.toLowerCase()));
                const matchTenant = !licenseFilterTenant || l.tenant_id === licenseFilterTenant;
                const matchImei = !licenseFilterImei || (l.device_imei && l.device_imei.toLowerCase().includes(licenseFilterImei.toLowerCase()));
                return matchSearch && matchTenant && matchImei;
              });

              const totalPages = Math.ceil(filteredLicenses.length / LICENSES_PER_PAGE);
              const startIndex = (licensePage - 1) * LICENSES_PER_PAGE;
              const paginatedLicenses = filteredLicenses.slice(startIndex, startIndex + LICENSES_PER_PAGE);

              return (
                <div className="card-table">
                  <div className="card-table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>License Key</th>
                          <th>Tenant</th>
                          <th>Dispositivo (IMEI)</th>
                          <th>Costo Unitario</th>
                          <th>Estado</th>
                          <th>Expiración</th>
                          <th>Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedLicenses.map(l => (
                          <tr key={l.id}>
                            <td className="font-mono text-xs">{l.license_key}</td>
                            <td className="font-bold text-indigo">{l.tenant_id}</td>
                            <td>{l.device_imei || '—'}</td>
                            <td>${parseFloat(l.unit_cost).toFixed(2)}</td>
                            <td>
                              <span className={`badge badge-${l.status === 'active' ? 'success' : l.status === 'available' ? 'primary' : 'danger'}`}>
                                {l.status === 'active' ? 'Activa' : l.status === 'available' ? 'Disponible' : 'Suspendida'}
                              </span>
                            </td>
                            <td>{l.expires_at ? new Date(l.expires_at).toLocaleDateString() : 'Sin expiración'}</td>
                            <td>
                              <div className="action-buttons">
                                <button
                                  className="btn-icon text-indigo"
                                  onClick={() => openEditLicenseModal(l)}
                                  title="Editar"
                                >
                                  <Edit2 size={16} />
                                </button>
                                <button
                                  className={`btn-icon ${l.status === 'suspended' ? 'text-success' : 'text-warning'}`}
                                  onClick={() => handleToggleLicenseStatus(l.id, l.status)}
                                  title={l.status === 'suspended' ? 'Activar' : 'Suspender'}
                                >
                                  {l.status === 'suspended' ? <Check size={16} /> : <AlertCircle size={16} />}
                                </button>
                                <button
                                  className="btn-icon text-danger"
                                  onClick={() => handleDeleteLicense(l.id)}
                                  title="Eliminar"
                                  disabled={l.status === 'active'}
                                >
                                  <Trash2 size={16} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                        {filteredLicenses.length === 0 && (
                          <tr>
                            <td colSpan="7" style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
                              No se encontraron licencias que coincidan con la búsqueda o filtros.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {totalPages > 1 && (
                    <div className="pagination" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '15px', padding: '16px', borderTop: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                      <button 
                        className="btn btn-light" 
                        disabled={licensePage === 1}
                        onClick={() => setLicensePage(prev => Math.max(prev - 1, 1))}
                      >
                        Anterior
                      </button>
                      <span style={{ fontSize: '13px', color: '#64748b', fontWeight: '600' }}>
                        Página {licensePage} de {totalPages} ({filteredLicenses.length} licencias)
                      </span>
                      <button 
                        className="btn btn-light" 
                        disabled={licensePage === totalPages || totalPages === 0}
                        onClick={() => setLicensePage(prev => Math.min(prev + 1, totalPages))}
                      >
                        Siguiente
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
  );
}
