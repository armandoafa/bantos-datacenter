import { useState } from 'react';
import { Search, RefreshCw } from 'lucide-react';
import { t } from '../../shared/t';
import { PageHeader } from '../../shared/ui/PageHeader';

// --- TRUSTONIC LOGS VIEW ---
export const TrustonicLogsView = ({ data, onSync, syncing }) => {
  const [filters, setFilters] = useState({ brand: '', model: '', imei1: '' });

  const columns = [
    { key: 'brand', label: 'Marca' },
    { key: 'model', label: 'Modelo' },
    { key: 'imei1', label: 'IMEI1' },
    { key: 'registration_date', label: 'Fecha Registro', type: 'date' },
    { key: 'status', label: 'Status' },
    { key: 'last_active', label: 'Última Fecha Activo', type: 'date' },
    { key: 'operation_type', label: 'Última Operación' },
    { key: 'comment', label: 'Causa | Comentario | Mensaje' }
  ];

  const formatDate = (dateStr) => {
    if (!dateStr) return '---';
    return new Date(dateStr).toLocaleString('es-MX', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const filteredData = data.filter(item => {
    return (
      (item.brand || '').toLowerCase().includes(filters.brand.toLowerCase()) &&
      (item.model || '').toLowerCase().includes(filters.model.toLowerCase()) &&
      (item.imei1 || '').toLowerCase().includes(filters.imei1.toLowerCase())
    );
  });

  return (
    <div className="flex flex-col gap-3 md:gap-5 md:p-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <PageHeader 
        title={t('Auditoría de Dispositivos')} 
        subtitle="Movimientos y operaciones registradas en Trustonic" 
        action={
          <button 
            onClick={onSync} 
            disabled={syncing} 
            className="flex items-center gap-3 bg-blue-600 hover:bg-blue-700 text-white px-8 py-4 rounded-[20px] font-black text-sm uppercase tracking-widest shadow-xl shadow-blue-600/20 transition-all active:scale-95 disabled:opacity-50"
          >
            <RefreshCw size={18} className={syncing ? 'animate-spin' : ''} />
            {syncing ? t('Sincronizando...') : t('Sincronizar Movimientos')}
          </button>
        } 
      />

      {/* Barra de Filtros */}
      <div className="bg-slate-50/50 p-6 rounded-[24px] border border-slate-100 flex flex-wrap gap-6 items-end">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">{t('Buscar por Marca')}</label>
          <div className="relative">
            <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              type="text" 
              placeholder={t('Ej: Samsung...')} 
              value={filters.brand}
              onChange={e => setFilters({...filters, brand: e.target.value})}
              className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>
        </div>
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">{t('Buscar por Modelo')}</label>
          <div className="relative">
            <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              type="text" 
              placeholder={t('Ej: Galaxy A54...')} 
              value={filters.model}
              onChange={e => setFilters({...filters, model: e.target.value})}
              className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>
        </div>
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">{t('Buscar por IMEI1')}</label>
          <div className="relative">
            <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              type="text" 
              placeholder={t('Ingrese IMEI...')} 
              value={filters.imei1}
              onChange={e => setFilters({...filters, imei1: e.target.value})}
              className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>
        </div>
        <button 
          onClick={() => setFilters({ brand: '', model: '', imei1: '' })}
          className="px-6 py-3 text-[11px] font-black uppercase tracking-widest text-slate-400 hover:text-rose-600 transition-colors"
        >
          {t('Limpiar')}
        </button>
      </div>

      <div className="bg-white rounded-[32px] border-2 border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50">
                {columns.map(col => (
                  <th key={col.key} className="px-6 py-5 text-[11px] font-black uppercase tracking-widest text-slate-400 border-b-2 border-slate-100">
                    {t(col.label)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-slate-50">
              {filteredData.map((row, idx) => (
                <tr key={idx} className="hover:bg-blue-50/30 transition-colors group">
                  <td className="px-6 py-5">
                    <span className="font-bold text-slate-900">{row.brand || '---'}</span>
                  </td>
                  <td className="px-6 py-5 text-slate-600 font-medium">{row.model || '---'}</td>
                  <td className="px-6 py-5 font-mono text-[13px] text-blue-600 font-bold">{row.imei1}</td>
                  <td className="px-6 py-5 text-slate-500 text-sm">{formatDate(row.registration_date)}</td>
                  <td className="px-6 py-5">
                    <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-tighter ${
                      row.status === 'Activo' ? 'bg-emerald-100 text-emerald-700' : 
                      row.status === 'Bloqueado' ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {row.status}
                    </span>
                  </td>
                  <td className="px-6 py-5 text-slate-500 text-sm">{formatDate(row.last_active)}</td>
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-blue-500" />
                      <span className="text-slate-900 font-bold text-sm">{row.operation_type}</span>
                    </div>
                  </td>
                  <td className="px-6 py-5 text-slate-500 italic text-sm">{row.comment}</td>
                </tr>
              ))}
              {filteredData.length === 0 && (
                <tr>
                  <td colSpan={columns.length} className="px-6 py-20 text-center text-slate-400 font-medium italic">
                    {data.length === 0 ? t('No se han registrado movimientos todavía.') : t('No se encontraron resultados para los filtros aplicados.')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
