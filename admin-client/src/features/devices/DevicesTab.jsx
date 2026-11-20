import React from 'react';
import { DEVICES_PER_PAGE } from '../../shared/constants';

export default function DevicesTab({ activeTab, deviceFilterMarca, deviceFilterModelo, deviceFilterService, deviceFilterStatus, deviceFilterTenant, devicePage, searchQuery, setDevicePage, trustonicInventory }) {
  if (!(activeTab === 'devices')) return null;
          const filteredDevices = trustonicInventory.filter(device => {
            const matchesSearch = device.imei.toLowerCase().includes(searchQuery.toLowerCase()) ||
                                (device.brand || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                                (device.model || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                                (device.tenant || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                                (device.service || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                                (device.status || '').toLowerCase().includes(searchQuery.toLowerCase());
            const matchesTenant = deviceFilterTenant === '' || device.tenant === deviceFilterTenant;
            const matchesService = deviceFilterService === '' || device.service === deviceFilterService;
            const matchesMarca = deviceFilterMarca === '' || device.brand === deviceFilterMarca;
            const matchesModelo = deviceFilterModelo === '' || device.model === deviceFilterModelo;
            const matchesStatus = deviceFilterStatus === '' || device.status === deviceFilterStatus;
            return matchesSearch && matchesTenant && matchesService && matchesMarca && matchesModelo && matchesStatus;
          });

          const totalPages = Math.ceil(filteredDevices.length / DEVICES_PER_PAGE);
          const startIndex = (devicePage - 1) * DEVICES_PER_PAGE;
          const paginatedDevices = filteredDevices.slice(startIndex, startIndex + DEVICES_PER_PAGE);

          return (
            <div className="table-container">
              <table className="card-table">
                <thead>
                  <tr>
                    <th>TENANT</th>
                    <th>SERVICIO</th>
                    <th>TAC</th>
                    <th>MARCA</th>
                    <th>MODELO</th>
                    <th>IMEI</th>
                    <th>STATUS</th>
                    <th>FECHA EXPIRACIÓN</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedDevices.map(device => (
                    <tr key={device.imei}>
                      <td>{device.tenant || '-'}</td>
                      <td>{device.service || '-'}</td>
                      <td>{device.tac || '-'}</td>
                      <td>{device.brand || '-'}</td>
                      <td>{device.model || '-'}</td>
                      <td className="font-mono text-sm">{device.imei}</td>
                      <td>
                        <span className={`status-badge ${device.status?.toLowerCase().includes('bloque') || device.status?.toLowerCase().includes('lock') ? 'inactive' : 'active'}`}>
                          {device.status || '-'}
                        </span>
                      </td>
                        <td>{device.expiration_date || '-'}</td>
                    </tr>
                  ))}
                  {trustonicInventory.length === 0 && (
                    <tr>
                      <td colSpan="8" style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
                        No hay dispositivos sincronizados. Haz clic en "Conciliar con Trustonic" para obtener el inventario.
                      </td>
                    </tr>
                  )}
                  {trustonicInventory.length > 0 && filteredDevices.length === 0 && (
                    <tr>
                      <td colSpan="8" style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
                        No se encontraron dispositivos que coincidan con los filtros.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              {totalPages > 1 && (
                <div className="pagination" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '15px', padding: '20px' }}>
                  <button 
                    className="btn btn-light" 
                    disabled={devicePage === 1}
                    onClick={() => setDevicePage(prev => Math.max(prev - 1, 1))}
                  >
                    Anterior
                  </button>
                  <span style={{ fontSize: '14px', color: '#64748b', fontWeight: '500' }}>
                    Página {devicePage} de {totalPages} ({filteredDevices.length} registros)
                  </span>
                  <button 
                    className="btn btn-light" 
                    disabled={devicePage === totalPages || totalPages === 0}
                    onClick={() => setDevicePage(prev => Math.min(prev + 1, totalPages))}
                  >
                    Siguiente
                  </button>
                </div>
              )}
            </div>
          );
}
