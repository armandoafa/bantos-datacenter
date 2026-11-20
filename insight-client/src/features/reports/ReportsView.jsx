import React from 'react';

export default function ReportsView({ activeView, reportType, reports, setReportType }) {
  if (!(activeView === 'reports')) return null;
  return (
        <div className="reports-content">
          {/* Controls */}
          <div className="reports-toolbar">
            <div className="report-filter">
              <label>Tipo de Operación:</label>
              <select 
                value={reportType} 
                onChange={e => setReportType(e.target.value)}
                className="type-selector"
              >
                <option value="">Todas las Operaciones</option>
                <option value="CLIENT_CREATE">Registro de Cliente</option>
                <option value="CONTRACT_CREATE">Creación de Contrato</option>
                <option value="PAYMENT_REGISTER">Registro de Pago</option>
                <option value="PRODUCT_CREATE">Creación de Dispositivo (Catálogo)</option>
                <option value="PRODUCT_EDIT">Edición de Dispositivo (Productos)</option>
                <option value="USER_LOGIN">Inicio de Sesión</option>
                <option value="SYNC">Sincronización</option>
              </select>
            </div>
          </div>

          {/* Table */}
          <div className="reports-table-card">
            <table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Tenant</th>
                  <th>Tipo de Operación</th>
                  <th>Detalle / Referencia</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {reports.length > 0 ? (
                  reports.map(r => (
                    <tr key={r.id}>
                      <td className="text-muted">{new Date(r.created_at).toLocaleString('es-MX')}</td>
                      <td className="font-bold">{r.tenant_id}</td>
                      <td>
                        <span className="operation-type-badge">
                          {r.process_type}
                        </span>
                      </td>
                      <td>
                        <div className="detail-preview">
                          <span className="font-bold text-indigo">{r.process_id}</span>
                          {r.detail && (
                            <span className="detail-meta text-muted">
                              {typeof r.detail === 'string' ? r.detail : JSON.stringify(r.detail).substring(0, 100)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span className={`badge badge-${r.status === 'SUCCESS' || r.status === 'Paid' || r.status === 'Active' ? 'success' : 'danger'}`}>
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" className="empty-state">No se registraron operaciones para los filtros seleccionados.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
  );
}
