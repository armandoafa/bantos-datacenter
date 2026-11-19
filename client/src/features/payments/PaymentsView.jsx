import { useState } from 'react';
import { CreditCard, Settings2, Search, RefreshCw, Plus, Printer } from 'lucide-react';
import { ACCEPTED_STATUSES, FAILED_STATUSES, FINAL_STATUSES, UNASSIGNED_STATUSES, normalizeMethod } from './paymentStatus';
import { t } from '../../shared/t';
import { Badge } from '../../shared/ui/Badge';
import { PageHeader } from '../../shared/ui/PageHeader';
import { Table } from '../../shared/ui/Table';

export const PaymentsView = ({ payments = [], onEdit, onCreate, session }) => {
  const [filters, setFilters] = useState({
    search: '',
    status: 'all',
    method: ''
  });
  const [quickFilter, setQuickFilter] = useState('all');
  const [expandedId, setExpandedId] = useState(null);
  const rowKey = (p) => p.id || p.upya_id;
  const fmtMoney = (v) => `$${Number(v || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}`;
  const fmtDay = (v) => { if (!v) return '—'; const s = String(v); const d = new Date(s.endsWith('Z') ? s.slice(0, -1) : s); return isNaN(d) ? '—' : d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }); };
  const fmtDateTime = (v) => { if (!v) return '—'; const s = String(v); const d = new Date(s.endsWith('Z') ? s.slice(0, -1) : s); return isNaN(d) ? '—' : d.toLocaleString('es-MX', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  const DetailItem = ({ label, value }) => (
    <div>
      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</p>
      <p className="text-sm font-bold text-blue-600 mt-0.5 break-all">{value || '—'}</p>
    </div>
  );

  const safePayments = Array.isArray(payments) ? payments : [];

  const uniqueMethods = [...new Set(safePayments.map(p => normalizeMethod(p.payment_method || p.method)))].sort();

  const counts = {
    total: safePayments.length,
    accepted: safePayments.filter(p => ACCEPTED_STATUSES.includes((p.status || '').toUpperCase())).length,
    unassigned: safePayments.filter(p => UNASSIGNED_STATUSES.includes((p.status || '').toUpperCase())).length,
    failed: safePayments.filter(p => FAILED_STATUSES.includes((p.status || '').toUpperCase())).length,
  };

  const filtered = safePayments.filter(p => {
    if (!p) return false;
    const s = (p.status || '').toUpperCase();

    // Quick tab filter
    if (quickFilter === 'accepted' && !ACCEPTED_STATUSES.includes(s)) return false;
    if (quickFilter === 'unassigned' && !UNASSIGNED_STATUSES.includes(s)) return false;
    if (quickFilter === 'failed' && !FAILED_STATUSES.includes(s)) return false;

    // Advanced search filters
    const searchLow = filters.search.toLowerCase();
    const searchMatch = !filters.search || (
      (p.client_name || '').toLowerCase().includes(searchLow) ||
      (p.contract_id || '').toLowerCase().includes(searchLow) ||
      (p.id || '').toString().toLowerCase().includes(searchLow) ||
      (p.reference || '').toLowerCase().includes(searchLow)
    );

    const statusMatch = filters.status === 'all' || 
      (filters.status === 'accepted' && ACCEPTED_STATUSES.includes(s)) ||
      (filters.status === 'unassigned' && UNASSIGNED_STATUSES.includes(s)) ||
      (filters.status === 'failed' && FAILED_STATUSES.includes(s));

    const methodMatch = !filters.method || normalizeMethod(p.payment_method || p.method).toLowerCase() === filters.method.toLowerCase();

    return searchMatch && statusMatch && methodMatch;
  });

  return (
    <div className="space-y-8">
      <PageHeader 
        title={t('Pagos')} 
        subtitle={`${filtered.length} transacciones registradas`} 
        action={
          <button 
            onClick={onCreate} 
            className="flex items-center gap-3 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-600/20 transition-all active:scale-95"
          >
            <Plus size={16} /> {t('Nuevo Pago')}
          </button>
        }
      />

      {/* Quick Filter Tabs */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => { setQuickFilter('all'); setFilters({ ...filters, status: 'all' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'all' ? 'bg-slate-900 text-white shadow-lg shadow-slate-900/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Todos los Pagos')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>{counts.total}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('accepted'); setFilters({ ...filters, status: 'accepted' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'accepted' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Aceptados')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'accepted' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700'}`}>{counts.accepted}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('unassigned'); setFilters({ ...filters, status: 'unassigned' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'unassigned' ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('No Asignados')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'unassigned' ? 'bg-white/20 text-white' : 'bg-amber-50 text-amber-700'}`}>{counts.unassigned}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('failed'); setFilters({ ...filters, status: 'failed' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'failed' ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Fallados')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'failed' ? 'bg-white/20 text-white' : 'bg-rose-50 text-rose-700'}`}>{counts.failed}</span>
        </button>
      </div>

      {/* Advanced Filter Bar Grid */}
      <div className="bg-white p-5 rounded-[28px] border border-slate-100 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
        <div className="flex flex-col gap-1.5 md:col-span-2">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Búsqueda por Cliente / Contrato / ID')}</label>
          <div className="relative">
            <input 
              type="text" 
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all" 
              placeholder={t('Buscar pago...')} 
              value={filters.search} 
              onChange={e => setFilters({...filters, search: e.target.value})} 
            />
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Estado de Pago')}</label>
          <select 
            className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
            value={filters.status} 
            onChange={e => setFilters({...filters, status: e.target.value})}
          >
            <option value="all">{t('Todos los estados')}</option>
            <option value="accepted">{t('Aceptados')}</option>
            <option value="unassigned">{t('No Asignados')}</option>
            <option value="failed">{t('Fallados')}</option>
          </select>
        </div>

        <div>
          <button 
            onClick={() => { setQuickFilter('all'); setFilters({ search: '', status: 'all', method: '' }); }}
            className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2"
          >
            <RefreshCw size={14} /> {t('Limpiar Filtros')}
          </button>
        </div>
      </div>

      <Table 
        cols={['Fecha', 'Contrato', 'Cliente', 'Monto', 'Método', 'Registrado por', 'Estado', 'Acciones']} 
        rows={filtered} 
        isExpanded={p => expandedId === rowKey(p)}
        onToggleRow={p => setExpandedId(expandedId === rowKey(p) ? null : rowKey(p))}
        renderDetail={p => (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            <DetailItem label={t('ID de pago')} value={p.upya_id || p.id} />
            <DetailItem label={t('ID de transacción')} value={p.transaction_id} />
            <DetailItem label={t('Fecha y hora')} value={fmtDateTime(p.payment_date)} />
            <DetailItem label={t('Número de pago')} value={p.payment_number == null ? '' : (p.payment_number === 0 ? `Enganche / abono previo (0${p.payment_total ? `/${p.payment_total}` : ''})` : `${p.payment_number}${p.payment_total ? `/${p.payment_total}` : ''}`)} />
            <DetailItem label={t('Monto')} value={fmtMoney(p.amount)} />
            <DetailItem label={t('Método')} value={normalizeMethod(p.payment_method || p.method)} />
            <DetailItem label={t('Estado')} value={p.status} />
            <DetailItem label={t('Tipo')} value={p.is_settlement == 1 ? 'Finiquito' : (p.is_recurring == 1 ? 'Automático (recurrente)' : 'Pago normal')} />
            <DetailItem label={t('Descuento')} value={Number(p.discount_amount || 0) > 0 ? fmtMoney(p.discount_amount) : ''} />
            <DetailItem label={t('Contrato')} value={p.contract_id} />
            <DetailItem label={t('Cliente')} value={p.client_name} />
            <DetailItem label={t('No. Cliente')} value={p.client_number} />
            <DetailItem label={t('Correo')} value={p.email} />
            <DetailItem label={t('Producto')} value={p.product_name} />
            <DetailItem label={t('Plan')} value={p.contract_deal_name} />
            <DetailItem label={t('IMEI')} value={p.contract_imei} />
            <DetailItem label={t('Estado del contrato')} value={p.contract_status} />
            <DetailItem label={t('Valor total del contrato')} value={p.contract_total_value != null ? fmtMoney(p.contract_total_value) : ''} />
            <DetailItem label={t('Pagado del contrato')} value={p.contract_paid_value != null ? fmtMoney(p.contract_paid_value) : ''} />
            <DetailItem label={t('Saldo')} value={p.contract_total_value != null ? fmtMoney(Number(p.contract_total_value || 0) - Number(p.contract_paid_value || 0)) : ''} />
            <DetailItem label={t('Cuota / Frecuencia')} value={p.repayment_amount ? `${fmtMoney(p.repayment_amount)} · ${p.repayment_frequency || 15} días` : ''} />
            <DetailItem label={t('Próximo pago del contrato')} value={p.contract_next_payment_date ? fmtDay(p.contract_next_payment_date) : ''} />
            <DetailItem label={t('Registrado por')} value={p.creator_name} />
          </div>
        )}
        render={p => (
          <>
            <td className="px-8 py-5">
              <p className="font-bold text-slate-800">{p.payment_date ? new Date(p.payment_date.endsWith('Z') ? p.payment_date.slice(0, -1) : p.payment_date).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</p>
              <p className="text-[12px] text-slate-400 font-medium">{p.payment_date ? new Date(p.payment_date.endsWith('Z') ? p.payment_date.slice(0, -1) : p.payment_date).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }) : ''}</p>
            </td>
            <td className="px-8 py-5">
              <span className="text-[11px] bg-slate-100 text-slate-600 px-2 py-1 rounded-lg font-black tracking-wider uppercase border border-slate-200">{p.contract_id || '—'}</span>
            </td>
            <td className="px-8 py-5">
              <p className="font-black text-slate-900 leading-tight">{p.client_name || '—'}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[11px] bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded font-black tracking-widest uppercase">{p.client_number || 'S/N'}</span>
                {p.product_name && <span className="text-[12px] text-slate-400 font-bold">{p.product_name}</span>}
              </div>
            </td>
            <td className="px-8 py-5 font-black text-slate-900">${Number(p.amount || 0).toLocaleString()}</td>
            <td className="px-8 py-5">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-lg w-max">
                  <CreditCard size={14} className="text-slate-400" />
                  <span className="text-slate-600 text-xs font-bold">{normalizeMethod(p.payment_method || p.method)}</span>
                </div>
                {(p.is_recurring == 1 || normalizeMethod(p.payment_method || p.method) === 'Tarjeta Automática') && (
                  <div className="flex items-center gap-1 bg-purple-50 text-purple-600 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest w-max mt-0.5 border border-purple-100">
                    <RefreshCw size={10} /> {t('Automático')}
                  </div>
                )}
              </div>
            </td>
            <td className="px-8 py-5 font-bold text-slate-700 text-xs">{p.creator_name || '—'}</td>
            <td className="px-8 py-5"><Badge status={p.status} /></td>
            <td className="px-8 py-5 flex items-center gap-2">
              <button 
                onClick={() => window.open(`/datacenter-api/backoffice/payments/${p.id}/pdf?tenantId=${session?.tenantId}`, '_blank')}
                className="p-3 bg-slate-50 text-blue-600 rounded-xl hover:bg-blue-600 hover:text-white transition-all shadow-sm active:scale-95"
                title={t('Imprimir Voucher')}
              >
                <Printer size={16} />
              </button>
              
              
              <button 
                onClick={() => onEdit(p)} 
                className={`p-3 rounded-xl transition-all ${FINAL_STATUSES.includes((p.status || '').toUpperCase()) ? 'bg-slate-50 text-slate-400 hover:bg-slate-200 shadow-sm active:scale-95' : 'bg-slate-50 text-slate-400 hover:bg-blue-600 hover:text-white shadow-sm active:scale-95'}`}
                title={FINAL_STATUSES.includes((p.status || '').toUpperCase()) ? t('Ver detalle de pago') : t('Editar pago')}
              >
                <Settings2 size={16} />
              </button>
            </td>
          </>
        )}
        renderMobile={p => (
          <div className="bg-white p-6 rounded-2xl border border-slate-100 space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <p className="font-black text-slate-900 text-lg">${Number(p.amount || 0).toLocaleString()}</p>
                <p className="text-[11px] text-slate-400 font-bold uppercase tracking-widest mt-1">{p.payment_date ? new Date(p.payment_date.endsWith('Z') ? p.payment_date.slice(0, -1) : p.payment_date).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</p>
              </div>
              <Badge status={p.status} />
            </div>
            <div className="pt-4 border-t border-slate-50 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-400 font-bold">{t('Cliente:')}</span>
                <span className="font-black text-slate-800 text-right">{p.client_name || '—'}<br/><span className="text-blue-600 text-[10px] uppercase">{p.client_number || 'S/N'}</span></span>
              </div>
              <div className="flex justify-between text-sm items-center">
                <span className="text-slate-400 font-bold">{t('Método:')}</span>
                <div className="flex flex-col items-end gap-1">
                  <div className="flex items-center gap-1.5 text-slate-600 font-medium"><CreditCard size={14} /> {p.method || '—'}</div>
                  {(p.is_recurring == 1 || normalizeMethod(p.payment_method || p.method) === 'Tarjeta Automática') && (
                    <div className="flex items-center gap-1 bg-purple-50 text-purple-600 px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-widest">
                      <RefreshCw size={10} /> {t('Automático')}
                    </div>
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button onClick={() => window.open(`/datacenter-api/backoffice/payments/${p.id}/pdf?tenantId=${session?.tenantId}`, '_blank')} className="p-2.5 bg-slate-50 text-blue-600 rounded-xl"><Printer size={16} /></button>
                <button onClick={() => onEdit(p)} className={`p-2.5 rounded-xl ${FINAL_STATUSES.includes((p.status || '').toUpperCase()) ? 'bg-slate-50 text-slate-200' : 'bg-slate-50 text-slate-400'}`}><Settings2 size={16} /></button>
              </div>
            </div>
          </div>
        )}
      />
    </div>
  );
};
