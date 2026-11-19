import { useState } from 'react';
import { Users, Search, RefreshCw, Trash2, ClipboardCheck, Eye } from 'lucide-react';
import { API } from '../../api/config';
import { t } from '../../shared/t';
import { PageHeader } from '../../shared/ui/PageHeader';
import { api } from '../../api/http.js';

export const ActionsView = ({ onNavigate, incompleteActions = [], session, onRefresh }) => {
  const [filters, setFilters] = useState({
    search: '',
    status: 'all'
  });
  const [quickFilter, setQuickFilter] = useState('all');

  const safeActions = Array.isArray(incompleteActions) ? incompleteActions : [];

  const counts = {
    total: safeActions.length,
    pending: safeActions.filter(a => (a.status || '').toLowerCase().includes('incomplet') || (a.status || '').toLowerCase().includes('proceso') || (a.status || '').toLowerCase().includes('pendiente')).length,
    completed: safeActions.filter(a => (a.status || '').toLowerCase().includes('complet') || (a.status || '').toLowerCase().includes('aprob')).length
  };

  const filteredActions = safeActions.filter(item => {
    if (!item) return false;
    const s = (item.status || '').toLowerCase();

    if (quickFilter === 'pending' && (!s.includes('incomplet') && !s.includes('proceso') && !s.includes('pendiente'))) return false;
    if (quickFilter === 'completed' && (!s.includes('complet') && !s.includes('aprob'))) return false;

    const searchLow = filters.search.toLowerCase();
    const searchMatch = !filters.search || (
      (item.clientName || '').toLowerCase().includes(searchLow) ||
      (item.device || '').toLowerCase().includes(searchLow) ||
      (item.date || '').toLowerCase().includes(searchLow)
    );

    return searchMatch;
  });

  return (
    <div className="space-y-10 max-w-6xl mx-auto">
      {/* New action Section */}
      <div>
        <div className="flex items-center gap-3 mb-6">
          <h2 className="text-2xl font-black text-slate-800 tracking-tight">{t('Opciones de Registro')}</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl">
          <button onClick={() => onNavigate('Nuevo Cliente')} className="bg-white hover:bg-slate-50 hover:border-blue-200 hover:shadow-md transition-all p-6 rounded-[24px] flex items-center gap-3 md:gap-5 text-slate-800 text-left border border-slate-100 shadow-sm group">
            <div className="w-14 h-14 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
              <Users size={24} />
            </div>
            <span className="font-bold text-lg">{t('Nuevo Registro de Venta')}</span>
          </button>
        </div>
      </div>

      {/* Incomplete actions Section */}
      <div className="space-y-6">
        <PageHeader title={t('Registros de Ventas')} subtitle={`${filteredActions.length} registros en historial`} />

        {/* Quick Filter Tabs */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => { setQuickFilter('all'); }}
            className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
              quickFilter === 'all' ? 'bg-slate-900 text-white shadow-lg shadow-slate-900/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
            }`}
          >
            <span>{t('Todas las Ventas')}</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>{counts.total}</span>
          </button>

          <button
            onClick={() => { setQuickFilter('pending'); }}
            className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
              quickFilter === 'pending' ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
            }`}
          >
            <span>{t('En Proceso / Incompletas')}</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'pending' ? 'bg-white/20 text-white' : 'bg-amber-50 text-amber-700'}`}>{counts.pending}</span>
          </button>

          <button
            onClick={() => { setQuickFilter('completed'); }}
            className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
              quickFilter === 'completed' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
            }`}
          >
            <span>{t('Completadas')}</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'completed' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700'}`}>{counts.completed}</span>
          </button>
        </div>

        {/* Advanced Filter Bar Grid */}
        <div className="bg-white p-5 rounded-[28px] border border-slate-100 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="flex flex-col gap-1.5 md:col-span-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Búsqueda por Cliente / Dispositivo')}</label>
            <div className="relative">
              <input 
                type="text" 
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all" 
                placeholder={t('Buscar cliente o equipo...')} 
                value={filters.search} 
                onChange={e => setFilters({...filters, search: e.target.value})} 
              />
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          <div>
            <button 
              onClick={() => { setQuickFilter('all'); setFilters({ search: '', status: 'all' }); }}
              className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2"
            >
              <RefreshCw size={14} /> {t('Limpiar Filtros')}
            </button>
          </div>
        </div>

        <div className="bg-white rounded-[32px] border border-slate-100 shadow-sm overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50/50">
              <tr>
                <th className="px-8 py-5 text-[12px] font-black text-slate-400 uppercase tracking-widest">{t('Fecha')}</th>
                <th className="px-8 py-5 text-[12px] font-black text-slate-400 uppercase tracking-widest">{t('Nombre de Cliente')}</th>
                <th className="px-8 py-5 text-[12px] font-black text-slate-400 uppercase tracking-widest">{t('Dispositivo')}</th>
                <th className="px-8 py-5 text-[12px] font-black text-slate-400 uppercase tracking-widest">{t('Creado por')}</th>
                <th className="px-8 py-5 text-[12px] font-black text-slate-400 uppercase tracking-widest">{t('Estatus')}</th>
                <th className="px-8 py-5 text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredActions.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-8 py-5 text-base font-medium text-slate-500">{item.date}</td>
                  <td className="px-8 py-5 text-base font-bold text-slate-800">{item.clientName}</td>
                  <td className="px-8 py-5 text-base font-medium text-slate-600">{item.device}</td>
                  <td className="px-8 py-5 text-base font-medium text-slate-600">{item.created_by || session?.contact_name || session?.username || '—'}</td>
                  <td className="px-8 py-5">
                    <span className="text-xs font-mono text-amber-700 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-100 font-bold">
                      {item.status}
                    </span>
                  </td>
                  <td className="px-8 py-5">
                    <div className="flex items-center justify-end gap-3">
                      <button onClick={() => onNavigate('Nuevo Cliente', item)} className="flex items-center gap-2 bg-slate-100 hover:bg-blue-600 hover:text-white hover:shadow-md text-blue-600 font-bold px-5 py-2.5 rounded-xl transition-all text-sm">
                        {item.contract_id ? <><Eye size={16} /> {t('Ver Detalles')}</> : <><ClipboardCheck size={16} /> {t('Completar ahora')}</>}
                      </button>
                      {!item.contract_id && (
                        <button title={t('Eliminar registro')} onClick={async () => {
                          if (!window.confirm(`¿Eliminar el registro de venta de "${item.clientName || 'sin nombre'}"? Esta acción no se puede deshacer.`)) return;
                          try {
                            await api.delete(`/backoffice/drafts/${item.db_id || item.id}?tenantId=${session?.tenant_id || session?.tenantId}`);
                            if (onRefresh) await onRefresh();
                          } catch (err) { alert('No se pudo eliminar: ' + (err.response?.data?.error || err.message)); }
                        }} className="p-2.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-colors">
                          <Trash2 size={18} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredActions.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-8 py-10 text-center text-slate-400 font-bold">{t('No se encontraron registros para la búsqueda.')}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
