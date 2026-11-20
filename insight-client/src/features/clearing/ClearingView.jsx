import React from 'react';
import { FileText, DollarSign, RefreshCw, Download } from 'lucide-react';
import DatePicker from 'react-datepicker';

export default function ClearingView({ activeView, clearingData, exportClearingToCSV, exportEndDate, exportStartDate, fetchClearing, handleReconcileUpload, loading, reconcileMessage, reconciling, reports, setExportEndDate, setExportStartDate }) {
  if (!(activeView === 'clearing')) return null;
  return (
        <div className="reports-content">
          <div className="reports-toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2 style={{ margin: 0 }}>Conciliación Financiera (Clearing)</h2>
              <p className="text-muted" style={{ marginTop: '4px' }}>Auditoría global de transacciones Dynamicore y cálculo de comisiones</p>
            </div>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
              <div style={{ position: 'relative' }}>
                <input 
                  type="file" 
                  accept=".csv,.pdf" 
                  id="reconcile-upload" 
                  style={{ display: 'none' }}
                  onChange={handleReconcileUpload}
                  disabled={reconciling}
                />
                <label 
                  htmlFor="reconcile-upload"
                  className="btn-primary"
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', background: '#4f46e5' }}
                >
                  <FileText size={18} className={reconciling ? 'animate-pulse' : ''} />
                  {reconciling ? 'Conciliando...' : 'Subir Estado de Cuenta'}
                </label>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <DatePicker 
                  selected={exportStartDate}
                  onChange={date => setExportStartDate(date)}
                  dateFormat="dd/MM/yyyy"
                  placeholderText="Fecha Inicio"
                  className="input-field"
                  isClearable
                />
                <span style={{ color: '#64748b' }}>-</span>
                <DatePicker 
                  selected={exportEndDate}
                  onChange={date => setExportEndDate(date)}
                  dateFormat="dd/MM/yyyy"
                  placeholderText="Fecha Final"
                  className="input-field"
                  isClearable
                />
                <button 
                  className="btn-primary" 
                  onClick={exportClearingToCSV}
                  disabled={loading || clearingData.length === 0}
                  style={{display: 'flex', alignItems: 'center', gap: '8px', background: '#10b981', border: '1px solid #10b981'}}
                >
                  <Download size={18} />
                  Exportar a Excel
                </button>
                <button 
                  className="btn-primary" 
                  onClick={fetchClearing}
                  disabled={loading}
                  style={{display: 'flex', alignItems: 'center', gap: '8px'}}
                >
                  <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
                  Refrescar Datos
                </button>
              </div>
            </div>
          </div>
          
          {reconcileMessage && (
            <div className={`alert alert-${reconcileMessage.type === 'success' ? 'success' : 'danger'}`} style={{ marginTop: '16px', padding: '12px', borderRadius: '8px', backgroundColor: reconcileMessage.type === 'success' ? '#dcfce7' : '#fee2e2', color: reconcileMessage.type === 'success' ? '#166534' : '#991b1b' }}>
              {reconcileMessage.text}
            </div>
          )}

          <div className="kpi-grid" style={{marginTop: '20px'}}>
            <div className="kpi-card card-gradient">
              <div className="kpi-icon"><DollarSign size={24} /></div>
              <div>
                <h3>Total Transaccionado</h3>
                <p className="kpi-value">
                  ${clearingData.reduce((acc, curr) => acc + (curr.status?.toUpperCase() === 'PAID' ? Number(curr.amount) : 0), 0).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                </p>
                <span>Suma bruta aprobada</span>
              </div>
            </div>
            <div className="kpi-card" style={{ background: 'linear-gradient(135deg, #fef2f2 0%, #fef2f2 100%)', border: '1px solid #fee2e2' }}>
              <div className="kpi-icon" style={{ backgroundColor: '#fee2e2', color: '#ef4444' }}><DollarSign size={24} /></div>
              <div>
                <h3 style={{ color: '#991b1b' }}>Comisiones Estimadas (Dynamicore)</h3>
                <p className="kpi-value" style={{ color: '#ef4444' }}>
                  ${clearingData.reduce((acc, curr) => acc + (curr.status?.toUpperCase() === 'PAID' ? Number(curr.estimated_fee) : 0), 0).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                </p>
                <span style={{ color: '#b91c1c' }}>3.5% + $2.50 por Tx Exitosa</span>
              </div>
            </div>
            <div className="kpi-card" style={{ background: 'linear-gradient(135deg, #ecfdf5 0%, #ecfdf5 100%)', border: '1px solid #d1fae5' }}>
              <div className="kpi-icon" style={{ backgroundColor: '#d1fae5', color: '#10b981' }}><DollarSign size={24} /></div>
              <div>
                <h3 style={{ color: '#065f46' }}>Monto a Conciliar (Neto Bantos)</h3>
                <p className="kpi-value" style={{ color: '#10b981' }}>
                  ${clearingData.reduce((acc, curr) => acc + (curr.status?.toUpperCase() === 'PAID' ? Number(curr.estimated_net) : 0), 0).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                </p>
                <span style={{ color: '#047857' }}>Ingreso neto bancario</span>
              </div>
            </div>
          </div>

          <div style={{ marginTop: '20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '20px' }}>
            {clearingData.length > 0 ? (
              clearingData.map(c => (
                <div key={c.id} className="stat-card" style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '20px', backgroundColor: '#fff', borderRadius: '12px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)', border: '1px solid #e5e7eb' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      <span className="font-bold text-indigo" style={{ display: 'block', wordBreak: 'break-all', fontSize: '14px' }}>{c.transaction_id || 'N/A'}</span>
                      <span className="text-muted" style={{ fontSize: '12px' }}>{new Date(c.payment_date).toLocaleString('es-MX')}</span>
                    </div>
                    <span className={`badge badge-${c.status?.toUpperCase() === 'PAID' || c.status?.toUpperCase() === 'ACCEPTED' ? 'success' : c.status?.toUpperCase() === 'FAILED' ? 'danger' : 'warning'}`}>
                      {c.status?.toUpperCase() || 'PENDING'}
                    </span>
                  </div>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #f3f4f6', paddingBottom: '8px' }}>
                    <span className="text-muted" style={{ fontSize: '13px' }}>Tenant</span>
                    <span className="font-bold" style={{ fontSize: '13px', textAlign: 'right' }}>{c.tenant_name || c.tenant_id || 'Comercializadora Romel'}</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="text-muted" style={{ fontSize: '13px' }}>Cliente</span>
                    <div style={{ textAlign: 'right' }}>
                      <span className="font-medium" style={{ display: 'block', fontSize: '13px' }}>{c.customer_name || 'N/A'}</span>
                      <span className="font-mono text-muted" style={{ fontSize: '11px' }}>{c.customer_id || 'N/A'}</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #f3f4f6', paddingBottom: '8px' }}>
                    <span className="text-muted" style={{ fontSize: '13px' }}>Tarjeta</span>
                    <div style={{ textAlign: 'right' }}>
                      <span className="font-mono" style={{ display: 'block', fontSize: '13px' }}>{c.card_last4 ? `**** ${c.card_last4}` : 'N/A'}</span>
                      <span className="text-muted" style={{ fontSize: '11px' }}>Vence: {c.card_exp_date || 'N/A'}</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="text-muted" style={{ fontSize: '13px' }}>Banco / Tipo</span>
                    <div style={{ textAlign: 'right' }}>
                      <span className="font-medium" style={{ display: 'block', fontSize: '13px' }}>{c.issuing_bank || 'N/A'}</span>
                      <span className="badge" style={{ background: c.card_type === 'Crédito' ? '#e0e7ff' : '#ecfdf5', color: c.card_type === 'Crédito' ? '#3730a3' : '#065f46', fontSize: '10px' }}>{c.card_type || 'N/A'}</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f9fafb', padding: '12px', borderRadius: '8px', marginTop: '4px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span className="text-muted" style={{ fontSize: '11px', textTransform: 'uppercase' }}>Bruto</span>
                      <span className="font-bold" style={{ fontSize: '14px' }}>${Number(c.amount).toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <span className="text-muted" style={{ fontSize: '11px', textTransform: 'uppercase' }}>Comisión</span>
                      <span className="text-danger font-medium" style={{ fontSize: '14px' }}>-${Number(c.estimated_fee).toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                      <span className="text-muted" style={{ fontSize: '11px', textTransform: 'uppercase' }}>Neto</span>
                      <span className="text-success font-bold" style={{ fontSize: '14px' }}>${Number(c.estimated_net).toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {c.is_recurring == 1 && <span className="badge badge-success" style={{ fontSize: '10px' }}>Automático</span>}
                      {c.is_reconciled ? (
                        <span className="badge badge-success" title={c.bank_reference || ''} style={{ background: '#dcfce7', color: '#166534', fontSize: '10px' }}>✓ Conciliado</span>
                      ) : (
                        <span className="badge badge-warning" style={{ background: '#fef3c7', color: '#92400e', fontSize: '10px' }}>Pendiente Conc.</span>
                      )}
                    </div>
                    <span className="text-muted" style={{ fontSize: '11px' }}>{c.method || 'Tarjeta Automática'}</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="empty-state" style={{ gridColumn: '1 / -1', padding: '40px', textAlign: 'center', backgroundColor: '#fff', borderRadius: '12px', border: '1px solid #e5e7eb' }}>
                No hay transacciones registradas.
              </div>
            )}
          </div>
        </div>
  );
}
