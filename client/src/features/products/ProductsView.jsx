import { useState } from 'react';
import { Settings2, Search, RefreshCw, Plus, Trash2, FileSpreadsheet } from 'lucide-react';
import { SmartExcelImportModal } from './SmartExcelImportModal';
import { t } from '../../shared/t';
import { PageHeader } from '../../shared/ui/PageHeader';
import { Table } from '../../shared/ui/Table';

export const ProductsView = ({ products = [], onEdit, onCreate, onDelete, onImportSuccess, tenantId, user }) => {
  const [filters, setFilters] = useState({
    search: '',
    manufacturer: '',
    model: '',
    variant: '',
    category: '',
    type: ''
  });
  const [quickFilter, setQuickFilter] = useState('all');
  const [importModalOpen, setImportModalOpen] = useState(false);

  const safeProducts = Array.isArray(products) ? products : [];

  // Unique collections for dropdown filters
  const uniqueManufacturers = [...new Set(safeProducts.map(p => p.manufacturer || p.brand).filter(Boolean))].sort();
  const uniqueModels = [...new Set(safeProducts.map(p => p.model).filter(Boolean))].sort();
  const uniqueVariants = [...new Set(safeProducts.map(p => p.variant).filter(Boolean))].sort();
  const uniqueCategories = [...new Set(safeProducts.map(p => p.category).filter(Boolean))].sort();

  // Quick filter count metrics
  const counts = {
    total: safeProducts.length,
    serialized: safeProducts.filter(p => p.is_serialized).length,
    nonSerialized: safeProducts.filter(p => !p.is_serialized).length,
    withVariant: safeProducts.filter(p => p.variant && p.variant.trim() !== '').length,
  };

  const canEdit = user?.role === 'admin' || user?.role === 'superadmin' || user?.role === 'manager' || user?.scopeRole === 'MANAGER' || user?.scope?.role === 'MANAGER' || user?.tenant_id === 'Super Admin Global' || user?.tenantId === 'Super Admin Global';

  const filtered = safeProducts.filter(p => {
    if (!p) return false;

    // Quick tab filter
    if (quickFilter === 'serialized' && !p.is_serialized) return false;
    if (quickFilter === 'non-serialized' && p.is_serialized) return false;
    if (quickFilter === 'with-variant' && (!p.variant || p.variant.trim() === '')) return false;

    // Advanced search filters
    const searchLow = filters.search.toLowerCase();
    const nameMatch = !filters.search || (
      (p.name || '').toLowerCase().includes(searchLow) ||
      (p.reference || p.productReference || '').toLowerCase().includes(searchLow) ||
      (p.model || '').toLowerCase().includes(searchLow) ||
      (p.manufacturer || p.brand || '').toLowerCase().includes(searchLow)
    );

    const mfgMatch = !filters.manufacturer || (p.manufacturer || p.brand || '').toLowerCase() === filters.manufacturer.toLowerCase();
    const modelMatch = !filters.model || (p.model || '').toLowerCase() === filters.model.toLowerCase();
    const variantMatch = !filters.variant || (p.variant || '').toLowerCase() === filters.variant.toLowerCase();
    const categoryMatch = !filters.category || (p.category || '').toLowerCase() === filters.category.toLowerCase();
    const typeMatch = !filters.type || (
      filters.type === 'serialized' ? p.is_serialized :
      filters.type === 'non-serialized' ? !p.is_serialized : true
    );

    return nameMatch && mfgMatch && modelMatch && variantMatch && categoryMatch && typeMatch;
  });

  return (
    <div className="space-y-8">
      <PageHeader 
        title={t('Catálogo de Productos')} 
        subtitle={`${filtered.length} modelos registrados`} 
        action={
          canEdit && (
            <div className="flex gap-3">
              <button 
                onClick={() => setImportModalOpen(true)} 
                className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-emerald-600/20 transition-all active:scale-95"
              >
                <FileSpreadsheet size={16} /> {t('Importar Excel')}
              </button>
              <button 
                onClick={onCreate} 
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-600/20 transition-all active:scale-95"
              >
                <Plus size={16} /> {t('Nuevo Producto')}
              </button>
            </div>
          )
        } 
      />

      {/* Quick Filter Tabs */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => { setQuickFilter('all'); setFilters({ ...filters, type: '' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'all' ? 'bg-slate-900 text-white shadow-lg shadow-slate-900/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Todos los Productos')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>{counts.total}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('serialized'); setFilters({ ...filters, type: 'serialized' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'serialized' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Serializados')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'serialized' ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-700'}`}>{counts.serialized}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('non-serialized'); setFilters({ ...filters, type: 'non-serialized' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'non-serialized' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('No Serializados')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'non-serialized' ? 'bg-white/20 text-white' : 'bg-indigo-50 text-indigo-700'}`}>{counts.nonSerialized}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('with-variant'); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'with-variant' ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Con Variante')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'with-variant' ? 'bg-white/20 text-white' : 'bg-purple-50 text-purple-700'}`}>{counts.withVariant}</span>
        </button>
      </div>

      {/* Advanced Filter Bar Grid */}
      <div className="bg-white p-5 rounded-[28px] border border-slate-100 shadow-sm grid grid-cols-1 md:grid-cols-6 gap-4 items-end">
        <div className="flex flex-col gap-1.5 md:col-span-2">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Búsqueda / SKU / Referencia')}</label>
          <div className="relative">
            <input 
              type="text" 
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all" 
              placeholder={t('Buscar por nombre, SKU o ref...')} 
              value={filters.search} 
              onChange={e => setFilters({...filters, search: e.target.value})} 
            />
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Marca / Fabricante')}</label>
          <select 
            className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
            value={filters.manufacturer} 
            onChange={e => setFilters({...filters, manufacturer: e.target.value})}
          >
            <option value="">{t('Todas las marcas')}</option>
            {uniqueManufacturers.map(m => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Modelo')}</label>
          <select 
            className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
            value={filters.model} 
            onChange={e => setFilters({...filters, model: e.target.value})}
          >
            <option value="">{t('Todos los modelos')}</option>
            {uniqueModels.map(m => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Variante')}</label>
          <select 
            className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
            value={filters.variant} 
            onChange={e => setFilters({...filters, variant: e.target.value})}
          >
            <option value="">{t('Todas las variantes')}</option>
            {uniqueVariants.map(v => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </div>

        <div>
          <button 
            onClick={() => { setQuickFilter('all'); setFilters({ search: '', manufacturer: '', model: '', variant: '', category: '', type: '' }); }}
            className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2"
          >
            <RefreshCw size={14} /> {t('Limpiar Filtros')}
          </button>
        </div>
      </div>

      <Table 
        cols={canEdit ? ['Nombre / Marca', 'Modelo', 'Variante', 'Referencia / SKU', 'Disponibles', 'Categoría', 'Tipo', 'Acciones'] : ['Nombre / Marca', 'Modelo', 'Variante', 'Referencia / SKU', 'Disponibles', 'Categoría', 'Tipo']} 
        rows={filtered} 
        render={p => (
          <>
            <td className="px-8 py-5">
              <p className="font-bold text-slate-800 text-sm">{p.name}</p>
              <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">{p.manufacturer || p.brand || '—'}</p>
            </td>
            <td className="px-8 py-5 text-slate-700 font-bold text-sm">{p.model || <span className="text-slate-300">—</span>}</td>
            <td className="px-8 py-5 text-slate-600 text-sm font-semibold">{p.variant || <span className="text-slate-300">—</span>}</td>
            <td className="px-8 py-5 font-mono text-blue-600 font-bold text-sm">{p.reference || p.productReference || '—'}</td>
            <td className="px-8 py-5">
              <span className={`px-3 py-1 rounded-full text-[12px] font-black ${p.stock_available > 0 ? 'text-emerald-600 bg-emerald-50 border border-emerald-100' : 'text-slate-400 bg-slate-100'}`}>
                {p.stock_available || 0}
              </span>
            </td>
            <td className="px-8 py-5 text-slate-500 font-bold text-xs uppercase tracking-wider">{p.category || t('General')}</td>
            <td className="px-8 py-5">
              <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${p.is_serialized ? 'bg-blue-50 text-blue-600 border border-blue-100' : 'bg-slate-100 text-slate-500'}`}>
                {p.is_serialized ? t('Serializado') : t('No Ser.')}
              </span>
            </td>
            {canEdit && (
              <td className="px-8 py-5">
                <div className="flex items-center gap-2">
                  <button onClick={() => onEdit(p)} className="p-2 hover:bg-blue-50 text-slate-400 hover:text-blue-600 rounded-xl transition-all" title={t('Editar Producto')}><Settings2 size={16} /></button>
                  <button onClick={() => onDelete(p)} className="p-2 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-xl transition-all" title={t('Eliminar Producto')}><Trash2 size={16} /></button>
                </div>
              </td>
            )}
          </>
        )} 
      />

      <SmartExcelImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onImportSuccess={onImportSuccess || (() => {})}
        tenantId={tenantId}
        user={user}
      />
    </div>
  );
};
