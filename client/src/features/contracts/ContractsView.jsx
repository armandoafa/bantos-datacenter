import { useState } from 'react';
import { FileText, Settings2, Search, RefreshCw } from 'lucide-react';
import { NextPayBadge } from './NextPayBadge';
import { CONTRACT_STATUSES } from './contractStatus';
import { t } from '../../shared/t';
import { Badge } from '../../shared/ui/Badge';
import { PageHeader } from '../../shared/ui/PageHeader';
import { Table } from '../../shared/ui/Table';

export const ContractsView = ({ contracts = [], onNew, onEdit, onSign, onSettle, session }) => {
  const [filters, setFilters] = useState({
    search: '',
    status: 'all',
    product: '',
    plan: ''
  });
  const [quickFilter, setQuickFilter] = useState('all');
  const [expandedId, setExpandedId] = useState(null);
  const rowKey = (c) => c.id || c.upya_id;
  const fmtMoney = (v) => `$${Number(v || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}`;
  const fmtDate = (v) => v ? new Date(v).toLocaleDateString('es-MX') : '—';
  const DetailItem = ({ label, value }) => (
    <div>
      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</p>
      <p className="text-sm font-bold text-blue-600 mt-0.5 break-all">{value || '—'}</p>
    </div>
  );


  const safeContracts = Array.isArray(contracts) ? contracts : [];

  const uniqueProducts = [...new Set(safeContracts.map(c => c.product_name || c.device).filter(Boolean))].sort();

  const counts = {
    total: safeContracts.length,
    signed: safeContracts.filter(c => CONTRACT_STATUSES.SIGNED.includes((c.status || '').toUpperCase())).length,
    approved: safeContracts.filter(c => CONTRACT_STATUSES.APPROVED.includes((c.status || '').toUpperCase())).length,
    pending: safeContracts.filter(c => CONTRACT_STATUSES.PENDING.includes((c.status || '').toUpperCase())).length,
    rejected: safeContracts.filter(c => CONTRACT_STATUSES.REJECTED.includes((c.status || '').toUpperCase())).length,
  };

  const filtered = safeContracts.filter(c => {
    if (!c) return false;
    const s = (c.status || '').toUpperCase();

    // Quick tab filter
    if (quickFilter === 'signed' && !CONTRACT_STATUSES.SIGNED.includes(s)) return false;
    if (quickFilter === 'approved' && !CONTRACT_STATUSES.APPROVED.includes(s)) return false;
    if (quickFilter === 'pending' && !CONTRACT_STATUSES.PENDING.includes(s)) return false;
    if (quickFilter === 'rejected' && !CONTRACT_STATUSES.REJECTED.includes(s)) return false;

    // Advanced search filters
    const searchLow = filters.search.toLowerCase();
    const searchMatch = !filters.search || (
      (c.contract_number || '').toLowerCase().includes(searchLow) ||
      (c.client_name || '').toLowerCase().includes(searchLow) ||
      (c.upya_id || '').toLowerCase().includes(searchLow)
    );

    const statusMatch = filters.status === 'all' || 
      (filters.status === 'signed' && CONTRACT_STATUSES.SIGNED.includes(s)) ||
      (filters.status === 'approved' && CONTRACT_STATUSES.APPROVED.includes(s)) ||
      (filters.status === 'pending' && CONTRACT_STATUSES.PENDING.includes(s)) ||
      (filters.status === 'rejected' && CONTRACT_STATUSES.REJECTED.includes(s));

    const productMatch = !filters.product || (c.product_name || c.device || '').toLowerCase() === filters.product.toLowerCase();

    return searchMatch && statusMatch && productMatch;
  });

  return (
    <div className="space-y-8">
      <PageHeader 
        title={t('Contratos')} 
        subtitle={`${filtered.length} deals registrados`} 
      />

      {/* Quick Filter Tabs */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => { setQuickFilter('all'); setFilters({ ...filters, status: 'all' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'all' ? 'bg-slate-900 text-white shadow-lg shadow-slate-900/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Todos los Contratos')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>{counts.total}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('signed'); setFilters({ ...filters, status: 'signed' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'signed' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Firmados')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'signed' ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-700'}`}>{counts.signed}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('approved'); setFilters({ ...filters, status: 'approved' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'approved' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Aprobados')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'approved' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700'}`}>{counts.approved}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('pending'); setFilters({ ...filters, status: 'pending' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'pending' ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Pendientes')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'pending' ? 'bg-white/20 text-white' : 'bg-amber-50 text-amber-700'}`}>{counts.pending}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('rejected'); setFilters({ ...filters, status: 'rejected' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'rejected' ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('No Aprobados')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'rejected' ? 'bg-white/20 text-white' : 'bg-rose-50 text-rose-700'}`}>{counts.rejected}</span>
        </button>
      </div>

      {/* Advanced Filter Bar Grid */}
      <div className="bg-white p-5 rounded-[28px] border border-slate-100 shadow-sm grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
        <div className="flex flex-col gap-1.5 md:col-span-2">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Búsqueda por Contrato / Cliente')}</label>
          <div className="relative">
            <input 
              type="text" 
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all" 
              placeholder={t('Buscar por contrato o cliente...')} 
              value={filters.search} 
              onChange={e => setFilters({...filters, search: e.target.value})} 
            />
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Estado de Contrato')}</label>
          <select 
            className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
            value={filters.status} 
            onChange={e => setFilters({...filters, status: e.target.value})}
          >
            <option value="all">{t('Todos los estados')}</option>
            <option value="signed">{t('Firmados')}</option>
            <option value="approved">{t('Aprobados')}</option>
            <option value="pending">{t('Pendientes')}</option>
            <option value="rejected">{t('No Aprobados')}</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Producto')}</label>
          <select 
            className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
            value={filters.product} 
            onChange={e => setFilters({...filters, product: e.target.value})}
          >
            <option value="">{t('Todos los productos')}</option>
            {uniqueProducts.map(p => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>

        <div>
          <button 
            onClick={() => { setQuickFilter('all'); setFilters({ search: '', status: 'all', product: '', plan: '' }); }}
            className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2"
          >
            <RefreshCw size={14} /> {t('Limpiar Filtros')}
          </button>
        </div>
      </div>

      <Table 
        cols={['Contrato', 'Cliente', 'Producto', 'Plan', 'Creado por', 'Progreso', 'Próximo pago', 'Estado', 'Acciones']} 
        rows={filtered} 
        isExpanded={c => expandedId === rowKey(c)}
        onToggleRow={c => setExpandedId(expandedId === rowKey(c) ? null : rowKey(c))}
        renderDetail={c => (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            <DetailItem label={t('Contrato')} value={c.contract_number || c.upya_id} />
            <DetailItem label={t('Cliente')} value={c.client_name} />
            <DetailItem label={t('No. Cliente')} value={c.client_number} />
            <DetailItem label={t('Tipo de identificación')} value={c.id_type} />
            <DetailItem label={t('Número de documento')} value={c.document_number || c.client_external_id} />
            <DetailItem label={t('Correo')} value={c.email} />
            <DetailItem label={t('Producto')} value={c.product_name} />
            <DetailItem label={t('Plan')} value={c.deal_name} />
            <DetailItem label={t('Próximo pago')} value={c.next_payment_date ? fmtDate(c.next_payment_date + 'T00:00:00') : (c.next_payment_status === 'paid' ? 'Liquidado' : '')} />
            <DetailItem label={t('Fecha de inicio del contrato')} value={c.registration_date ? fmtDate(c.registration_date + 'T00:00:00') : ''} />
            <DetailItem label={t('Fecha de vencimiento del contrato')} value={c.contract_end_date ? fmtDate(c.contract_end_date + 'T00:00:00') : ''} />
            <DetailItem label={t('Núm. de pago')} value={c.next_installment_number ? `Pago ${c.next_installment_number}${c.installments_total ? ` de ${c.installments_total}` : ''} (${c.installments_covered || 0} cubiertos)` : (c.next_payment_status === 'paid' ? 'Liquidado' : '')} />
            <DetailItem label={t('Monto de la quincena')} value={c.repayment_amount ? fmtMoney(c.repayment_amount) : ''} />
            <DetailItem label={t('Estatus del celular')} value={(() => { const s = String(c.device_status || '').toLowerCase(); if (!s) return c.imei ? 'Sin datos en Trustonic' : 'Sin IMEI'; if (s.includes('bloq') || s.includes('lock')) return 'Bloqueado'; if (s.includes('activ')) return 'Activo'; return c.device_status; })()} />
            <DetailItem label={t('Frecuencia / Cuota')} value={c.repayment_frequency ? `${c.repayment_frequency} días · ${fmtMoney(c.repayment_amount)}` : ''} />
            <DetailItem label={t('IMEI')} value={c.imei} />
            <DetailItem label={t('Estado')} value={c.status} />
            <DetailItem label={t('Valor total')} value={fmtMoney(c.total_value)} />
            <DetailItem label={t('Pagado')} value={fmtMoney(c.paid_value)} />
            <DetailItem label={t('Saldo')} value={fmtMoney(Number(c.total_value || 0) - Number(c.paid_value || 0))} />
            <DetailItem label={t('Creado por')} value={c.creator_name} />
            <DetailItem label={t('Última sincronización')} value={fmtDate(c.synced_at)} />
          </div>
        )}
        render={c => (
          <>
            <td className="px-8 py-5">
              <p className="font-black text-slate-900 tracking-tight">{c.contract_number || c.upya_id}</p>
              <p className="text-[12px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">ID: {c.id || c.upya_id || '—'}</p>
            </td>
            <td className="px-8 py-5">
              <p className="font-bold text-slate-800">{c.client_name || '—'}</p>
              <p className="text-[12px] text-blue-600 font-black uppercase tracking-widest mt-0.5">{c.client_number || 'S/N'}</p>
            </td>
            <td className="px-8 py-5">
              <p className="font-black text-slate-900 text-sm">{c.product_name || 'N/A'}</p>
            </td>
            <td className="px-8 py-5">
              <p className="text-[11px] text-slate-500 font-bold">{c.deal_name || t('Plan Estándar')}</p>
            </td>
            <td className="px-8 py-5">
              <p className="text-[11px] text-slate-700 font-bold">{c.creator_name || '—'}</p>
            </td>
            <td className="px-8 py-5 w-48">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[12px] font-black text-slate-400 uppercase tracking-widest">
                  <span>{t('Pago: $')}{Number(c.paid_value || 0).toLocaleString()}</span>
                  <span>{Math.round((Number(c.paid_value || 0) / Number(c.total_value || 1)) * 100)}%</span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-600 rounded-full transition-all duration-700" style={{ width: `${(Number(c.paid_value || 0) / Number(c.total_value || 1)) * 100}%` }} />
                </div>
              </div>
            </td>
            <td className="px-8 py-5">
              <NextPayBadge c={c} />
            </td>
            <td className="px-8 py-5">
              <Badge status={c.status} />
            </td>
            <td className="px-8 py-5 flex items-center gap-2">
              <button 
                onClick={() => onEdit(c)} 
                className="p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-all"
                title={t('Editar contrato')}
              >
                <Settings2 size={16} />
              </button>
              <button 
                onClick={() => onSettle && onSettle(c)}
                className="px-2.5 py-1 bg-amber-50 text-amber-700 rounded-lg font-bold text-[11px] hover:bg-amber-600 hover:text-white transition-all border border-amber-200"
                title={t('Finiquitar / Liquidar Crédito Anticipadamente')}
              >
                {t('Finiquitar')}
              </button>
              {(CONTRACT_STATUSES.SIGNED.includes((c.status || '').toUpperCase()) || c.signature_image || c.signature_data) && (
                <a 
                  href={c.contract_number && c.contract_number.endsWith('.pdf') ? `https://bantos.cloud/signed-contracts/${c.contract_number}` : `/datacenter-api/backoffice/contracts/${c.upya_id}/pdf?tenantId=${session?.tenantId}`} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="p-2 rounded-lg hover:bg-emerald-50 text-emerald-500 hover:text-emerald-700 transition-all"
                  title={t('Ver documento firmado')}
                >
                  <FileText size={16} />
                </a>
              )}
              
              {!CONTRACT_STATUSES.SIGNED.includes((c.status || '').toUpperCase()) && !c.signature_image && !c.signature_data && (
                <button 
                  onClick={() => onSign(c)}
                  className="px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg font-black text-[11px] uppercase tracking-widest hover:bg-blue-600 hover:text-white transition-all border border-blue-100"
                >
                  {t('Firmar')}
                </button>
              )}
            </td>
          </>
        )}
        renderMobile={c => (
          <div className="bg-white p-6 rounded-2xl border border-slate-100 space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <p className="font-black text-slate-900 tracking-tight">{c.contract_number || c.upya_id}</p>
                <p className="text-[12px] text-slate-400 font-bold uppercase tracking-widest">{c.client_name || '—'}</p>
              </div>
              <Badge status={c.status} />
            </div>
            <div className="pt-4 border-t border-slate-50 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-slate-400 font-bold">{t('Producto:')}</span>
                <span className="font-black text-slate-800">{c.product_name || 'N/A'}</span>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-black text-slate-400 uppercase tracking-widest">
                  <span>{t('Pago: $')}{Number(c.paid_value || 0).toLocaleString()}</span>
                  <span>{Math.round((Number(c.paid_value || 0) / Number(c.total_value || 1)) * 100)}%</span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-600 rounded-full" style={{ width: `${(Number(c.paid_value || 0) / Number(c.total_value || 1)) * 100}%` }} />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button onClick={() => onEdit(c)} className="p-2.5 rounded-lg bg-slate-50 text-slate-400 hover:text-slate-600"><Settings2 size={16} /></button>
                {(CONTRACT_STATUSES.SIGNED.includes((c.status || '').toUpperCase()) || c.signature_image || c.signature_data) && (
                  <a href={c.contract_number && c.contract_number.endsWith('.pdf') ? `https://bantos.cloud/signed-contracts/${c.contract_number}` : `/datacenter-api/backoffice/contracts/${c.upya_id}/pdf?tenantId=${session?.tenantId}`} target="_blank" rel="noopener noreferrer" className="p-2.5 rounded-lg bg-emerald-50 text-emerald-500 hover:bg-emerald-100 transition-all" title={t('Ver documento firmado')}><FileText size={16} /></a>
                )}
                {!CONTRACT_STATUSES.SIGNED.includes((c.status || '').toUpperCase()) && !c.signature_image && !c.signature_data && (
                  <button onClick={() => onSign(c)} className="px-4 py-2 bg-blue-50 text-blue-600 rounded-lg font-black text-[11px] uppercase tracking-widest border border-blue-100">{t('Firmar')}</button>
                )}
              </div>
            </div>
          </div>
        )}
      />
    </div>
  );
};
