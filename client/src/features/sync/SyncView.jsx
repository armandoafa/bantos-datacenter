import { RefreshCw } from 'lucide-react';
import { t } from '../../shared/t';
import { PageHeader } from '../../shared/ui/PageHeader';

export const SyncView = ({ onSync, loading }) => (
  <div className="space-y-8">
    <PageHeader title={t('Sincronización')} subtitle="Puente de Datos Upya ↔ Bantos" />
    <div className="bg-white p-16 rounded-[40px] border border-slate-100 shadow-sm text-center">
      <div className="w-20 h-20 bg-blue-50 rounded-[28px] flex items-center justify-center mx-auto mb-8"><RefreshCw size={40} className={`text-blue-600 ${loading ? 'animate-spin' : ''}`} /></div>
      <h3 className="text-2xl font-black text-slate-900 tracking-tighter mb-3">{t('Sincronización Maestra')}</h3>
      <p className="text-slate-400 font-medium mb-10 max-w-md mx-auto">{t('Descarga en cascada de Clientes, Contratos, Inventario y Formularios desde el entorno de producción Upya.')}</p>
      <button onClick={onSync} disabled={loading} className="bg-blue-600 text-white px-14 py-5 rounded-2xl font-black uppercase tracking-widest text-[11px] shadow-xl shadow-blue-600/30 hover:scale-105 active:scale-95 transition-all disabled:opacity-50">{loading ? t('Descargando datos...') : t('Iniciar Sincronización')}</button>
    </div>
  </div>
);
