import React from 'react';
import { Building2, Users, Plus, AlertCircle, RefreshCw } from 'lucide-react';

export default function DashboardTab({ activeTab, tenantsWithStats, totalVolume, trustonicInventory }) {
  if (!(activeTab === 'dashboard')) return null;
  return (
          <div className="dashboard-view-content">
            <div className="kpi-grid">
              <div className="kpi-card">
                <div className="kpi-icon text-indigo"><Building2 size={24} /></div>
                <div>
                  <h3>Tenants Registrados</h3>
                  <p className="kpi-value">{tenantsWithStats.length}</p>
                  <span>Empresas activas en la nube</span>
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-icon text-emerald"><Users size={24} /></div>
                <div>
                  <h3>Contratos Totales</h3>
                  <p className="kpi-value">{totalVolume.contracts}</p>
                  <span>Gestionados globalmente</span>
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-icon text-blue"><Plus size={24} /></div>
                <div>
                  <h3>Transacciones/Pagos</h3>
                  <p className="kpi-value">{totalVolume.payments}</p>
                  <span>Recaudados por la pasarela</span>
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-icon"><RefreshCw size={24} /></div>
                <div>
                  <h3>Dispositivos Totales</h3>
                  <p className="kpi-value">{trustonicInventory.length || totalVolume.devices}</p>
                  <div style={{ display: 'flex', gap: '15px', fontSize: '13px', marginTop: '4px', color: '#64748b' }}>
                    <span><strong>PREPAGO:</strong> {trustonicInventory.filter(d => d.service === 'PREPAID').length}</span>
                    <span><strong>POSTPAGO:</strong> {trustonicInventory.filter(d => d.service === 'POSTPAID').length}</span>
                  </div>
                </div>
              </div>
            </div>

            <h3 className="section-title">Volumen de Información por Tenant</h3>
            <div className="card-table">
              <table>
                <thead>
                  <tr>
                    <th>Tenant ID</th>
                    <th>Nombre Comercial</th>
                    <th>Estado</th>
                    <th>Dispositivos</th>
                    <th>Planes (T&C)</th>
                    <th>Contratos</th>
                    <th>Pagos</th>
                    <th>Licencias (Disp/Tot)</th>
                    <th>Volumen General</th>
                  </tr>
                </thead>
                <tbody>
                  {tenantsWithStats.map(t => {
                    const totalRows = t.devices_count + t.plans_count + t.contracts_count + t.payments_count;
                    const availabilityPercentage = t.total_licenses > 0 ? (t.available_licenses / t.total_licenses) * 100 : 0;
                    const isLowLicenses = t.total_licenses > 0 && availabilityPercentage <= 10;
                    return (
                      <tr key={t.id}>
                        <td className="font-bold text-indigo">{t.tenant_id}</td>
                        <td>{t.company_name || '—'}</td>
                        <td>
                          <span className={`badge badge-${t.status === 'active' ? 'success' : 'danger'}`}>
                            {t.status === 'active' ? 'Activo' : 'Inactivo'}
                          </span>
                        </td>
                        <td>{t.devices_count}</td>
                        <td>{t.plans_count}</td>
                        <td>{t.contracts_count}</td>
                        <td>{t.payments_count}</td>
                        <td>
                          {t.total_licenses > 0 ? (
                            <div className="flex flex-col gap-1 items-start">
                              <span>{t.available_licenses} / {t.total_licenses}</span>
                              {isLowLicenses && (
                                <span className="badge badge-warning text-xs flex items-center gap-1" title="Menos del 10% de licencias disponibles">
                                  <AlertCircle size={12} /> Low
                                </span>
                              )}
                            </div>
                          ) : '—'}
                        </td>
                        <td className="font-bold">{totalRows} registros</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
  );
}
