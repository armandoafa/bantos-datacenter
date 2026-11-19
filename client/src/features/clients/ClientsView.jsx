import { useState } from 'react';
import { Settings2, Search, RefreshCw, Plus, Trash2 } from 'lucide-react';
import { API } from '../../api/config';
import { t } from '../../shared/t';
import { Badge } from '../../shared/ui/Badge';
import { PageHeader } from '../../shared/ui/PageHeader';
import { Table } from '../../shared/ui/Table';
import { api } from '../../api/http.js';

export const ClientsView = ({ clients = [], contracts = [], payments = [], onEdit, onCreate, session, refreshData }) => {
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    walletStatus: '',
    entity: ''
  });
  const [quickFilter, setQuickFilter] = useState('all');

  const safeClients = Array.isArray(clients) ? clients : [];

  const handleDelete = async (c) => {
    if (!confirm(`¿Estás seguro de que deseas eliminar al cliente "${c.name}"? Esta acción no se puede deshacer.`)) return;
    const tenantId = session?.tenantId || session?.tenant_id || localStorage.getItem('tenantId');
    try {
      await api.delete(`/backoffice/clients/${c.upya_id || c.id}?tenantId=${tenantId}`);
      if (refreshData) refreshData();
    } catch (err) {
      alert('Error al eliminar cliente: ' + (err.response?.data?.error || err.message));
    }
  };

  const counts = {
    total: safeClients.length,
    signed: safeClients.filter(c => (c.status || '').toLowerCase() === 'signed').length,
    approved: safeClients.filter(c => (c.status || '').toLowerCase() === 'approved').length,
    pending: safeClients.filter(c => (c.status || '').toLowerCase() === 'pending').length,
    rejected: safeClients.filter(c => (c.status || '').toLowerCase() === 'rejected').length,
    withWallet: safeClients.filter(c => Boolean(c.clabe)).length,
  };

  const filtered = safeClients.filter(c => {
    if (!c) return false;

    // Quick filter tab
    if (['signed', 'approved', 'pending', 'rejected'].includes(quickFilter) && (c.status || '').toLowerCase() !== quickFilter) return false;
    if (quickFilter === 'withWallet' && !c.clabe) return false;

    // Advanced search filters
    const searchLow = filters.search.toLowerCase();
    const nameMatch = !filters.search || (
      (c.name || '').toLowerCase().includes(searchLow) ||
      (c.first_name || '').toLowerCase().includes(searchLow) ||
      (c.last_name || '').toLowerCase().includes(searchLow) ||
      (c.email || '').toLowerCase().includes(searchLow) ||
      (c.phone || '').toLowerCase().includes(searchLow) ||
      (c.upya_id || '').toLowerCase().includes(searchLow) ||
      (c.client_number || '').toLowerCase().includes(searchLow) ||
      (c.clabe || '').toLowerCase().includes(searchLow)
    );

    const statusMatch = !filters.status || (c.status || '').toLowerCase() === filters.status.toLowerCase();
    const walletMatch = !filters.walletStatus || (
      filters.walletStatus === 'withWallet' ? Boolean(c.clabe) :
      filters.walletStatus === 'withoutWallet' ? !c.clabe : true
    );
    const entityMatch = !filters.entity || (c.entity || '').toLowerCase().includes(filters.entity.toLowerCase());

    return nameMatch && statusMatch && walletMatch && entityMatch;
  });

  return (
    <div className="space-y-8">
      <PageHeader 
        title={t('Clientes')} 
        subtitle={`${filtered.length} identidades registradas`} 
        action={
          <button 
            onClick={onCreate}
            className="flex items-center gap-3 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-600/20 transition-all active:scale-95"
          >
            <Plus size={16} /> {t('Nuevo Cliente')}
          </button>
        }
      />

      {/* Quick Filter Tabs matching Upya */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => { setQuickFilter('all'); setFilters({ ...filters, status: '', walletStatus: '' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'all' ? 'bg-slate-900 text-white shadow-lg shadow-slate-900/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Todos los Clientes')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>{counts.total}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('signed'); setFilters({ ...filters, status: 'signed' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'signed' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Signed')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'signed' ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-700'}`}>{counts.signed}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('approved'); setFilters({ ...filters, status: 'approved' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'approved' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Approved')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'approved' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700'}`}>{counts.approved}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('pending'); setFilters({ ...filters, status: 'pending' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'pending' ? 'bg-amber-500 text-white shadow-lg shadow-amber-500/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Pending')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'pending' ? 'bg-white/20 text-white' : 'bg-amber-50 text-amber-700'}`}>{counts.pending}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('rejected'); setFilters({ ...filters, status: 'rejected' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'rejected' ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Rejected')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'rejected' ? 'bg-white/20 text-white' : 'bg-rose-50 text-rose-700'}`}>{counts.rejected}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('withWallet'); setFilters({ ...filters, walletStatus: 'withWallet' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'withWallet' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Con Wallet STP')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'withWallet' ? 'bg-white/20 text-white' : 'bg-indigo-50 text-indigo-700'}`}>{counts.withWallet}</span>
        </button>
      </div>

      {/* Advanced Filter Bar Grid */}
      <div className="bg-white p-5 rounded-[28px] border border-slate-100 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
        <div className="flex flex-col gap-1.5 md:col-span-2">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Búsqueda por Nombre / ID / Email / Teléfono / CLABE')}</label>
          <div className="relative">
            <input 
              type="text" 
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all" 
              placeholder={t('Buscar cliente...')} 
              value={filters.search} 
              onChange={e => setFilters({...filters, search: e.target.value})} 
            />
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Estado Wallet')}</label>
          <select 
            className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
            value={filters.walletStatus} 
            onChange={e => setFilters({...filters, walletStatus: e.target.value})}
          >
            <option value="">{t('Todos los Estados Wallet')}</option>
            <option value="withWallet">{t('Con Wallet STP (CLABE)')}</option>
            <option value="withoutWallet">{t('Sin Wallet')}</option>
          </select>
        </div>

        <div>
          <button 
            onClick={() => { setQuickFilter('all'); setFilters({ search: '', status: '', walletStatus: '', entity: '' }); }}
            className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2"
          >
            <RefreshCw size={14} /> {t('Limpiar Filtros')}
          </button>
        </div>
      </div>

      <Table 
        cols={['Nº Cliente', 'Cliente / Nombre', 'Entidad', 'Agente', 'Creado por', 'Contacto (Email/Tel)', 'CLABE STP', 'Estado', 'Acciones']} 
        rows={filtered} 
        render={c => (
          <>
            <td className="px-8 py-5 font-mono text-blue-600 font-bold text-sm">{c.client_number || c.upya_id}</td>
            <td className="px-8 py-5">
              <p className="font-bold text-slate-800">{c.name}</p>
              {c.external_id && <p className="text-[10px] font-mono text-slate-400 uppercase">{t('Ext:')} {c.external_id}</p>}
            </td>
            <td className="px-8 py-5 text-slate-700 font-bold text-xs">{c.entity || '—'}</td>
            <td className="px-8 py-5 text-slate-500 font-medium text-xs">{c.agent || '—'}</td>
            <td className="px-8 py-5 text-slate-700 font-medium text-xs">{c.creator_name || '—'}</td>
            <td className="px-8 py-5 text-slate-500 text-xs">
              <p className="font-semibold text-slate-700">{c.email || '—'}</p>
              {c.phone && <p className="font-mono text-slate-400 text-[11px]">{c.phone}</p>}
            </td>
            <td className="px-8 py-5">
              {c.clabe ? (
                <span className="font-mono text-emerald-600 font-bold bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-100">{c.clabe}</span>
              ) : (
                <span className="text-slate-300 italic text-xs">{t('Sin wallet')}</span>
              )}
            </td>
            <td className="px-8 py-5"><Badge status={c.status || 'Active'} /></td>
            <td className="px-8 py-5 text-right">
              {(() => {
                const clientUpyaId = String(c.upya_id || '');
                const clientIdStr = String(c.id || '');
                const clientNum = String(c.client_number || '');

                const hasContracts = (contracts || []).some(ct => 
                  (ct.client_id && (String(ct.client_id) === clientUpyaId || String(ct.client_id) === clientIdStr)) ||
                  (clientNum && ct.client_number && String(ct.client_number) === clientNum)
                );

                const hasPayments = (payments || []).some(p => 
                  (p.client_id && (String(p.client_id) === clientUpyaId || String(p.client_id) === clientIdStr))
                );

                const canDelete = !hasContracts && !hasPayments;

                return (
                  <div className="flex items-center justify-end gap-1">
                    <button 
                      onClick={() => onEdit(c)} 
                      className="p-2 rounded-xl hover:bg-blue-50 text-slate-400 hover:text-blue-600 transition-all font-bold text-xs"
                      title={t('Editar cliente y Wallet')}
                    >
                      <Settings2 size={18} />
                    </button>
                    {canDelete ? (
                      <button 
                        onClick={() => handleDelete(c)}
                        className="p-2 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-all font-bold text-xs"
                        title={t('Eliminar cliente')}
                      >
                        <Trash2 size={18} />
                      </button>
                    ) : (
                      <button 
                        disabled
                        className="p-2 rounded-xl text-slate-200 cursor-not-allowed font-bold text-xs"
                        title={t('No se puede eliminar: tiene contratos o pagos registrados')}
                      >
                        <Trash2 size={18} />
                      </button>
                    )}
                  </div>
                );
              })()}
            </td>
          </>
        )} 
      />
    </div>
  );
};
