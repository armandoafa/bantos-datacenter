import { useTranslation } from 'react-i18next';
import { Users, FileText, Clock, Tag, TrendingUp, DollarSign, AlertCircle, Calendar } from 'lucide-react';
import { t } from '../../shared/t';

export const DashboardView = ({ summary, session, data, setView, onNewSale, onNewPayment }) => {
  const { t } = useTranslation();
  const isManager = (session?.scope_role || '').toUpperCase() === 'MANAGER' || session?.role === 'manager';
  const isSeller = (session?.scope_role || '').toUpperCase() === 'STAFF' || session?.role === 'agent' || session?.role === 'seller' || session?.role === 'assistant';
  const isDirector = !isManager && !isSeller;

  // Cálculos rápidos
  const today = new Date().toISOString().split('T')[0];
  
  const myContractsToday = data?.contracts?.filter(c => c.created_at && c.created_at.startsWith(today)) || [];
  const pendingContracts = data?.contracts?.filter(c => (c.status || '').toLowerCase() === 'pending') || [];
  const signedContracts = data?.contracts?.filter(c => (c.status || '').toLowerCase() === 'signed') || [];
  
  const todaySales = myContractsToday.reduce((sum, c) => sum + Number(c.total_value || 0), 0);
  
  // Filter for manager if needed
  const managerStoreId = session?.storeId || session?.store_id || session?.scope?.orgId || session?.org_id;
  const dashboardClients = (isManager && !isDirector && managerStoreId) 
    ? data?.clients?.filter(c => String(c.store_id || c.org_id) === String(managerStoreId) || !c.store_id) 
    : data?.clients;
  const dashboardContracts = (isManager && !isDirector && managerStoreId) 
    ? data?.contracts?.filter(c => String(c.store_id) === String(managerStoreId)) 
    : data?.contracts;
  const dashboardInventory = (isManager && !isDirector && managerStoreId) 
    ? data?.inventory?.filter(c => String(c.store_id) === String(managerStoreId)) 
    : data?.inventory;

  // Para Manager: Inventario bloqueado o bajo, etc.
  const inventoryAvailable = (dashboardInventory || data?.inventory)?.filter(i => (i.status || '').toLowerCase() === 'available').length || 0;
  
  if (isSeller) {
    return (
      <div className="space-y-10">
        <div className="flex justify-between items-end mb-10">
          <div>
            <h2 className="text-4xl font-black text-slate-900 tracking-tighter">{t('Mi Dashboard')}</h2>
            <p className="text-slate-400 font-medium mt-1">{t('Resumen de ventas y metas diarias')}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-8 rounded-[32px] shadow-xl shadow-blue-600/20 flex flex-col gap-8 bg-gradient-to-br from-blue-600 to-indigo-800 text-white">
            <DollarSign size={28} className="text-white opacity-60" />
            <div>
              <p className="text-[12px] font-black uppercase tracking-widest mb-1 text-white opacity-70">{t('Ventas de Hoy')}</p>
              <p className="text-3xl font-black tracking-tighter text-white">${todaySales.toLocaleString()}</p>
            </div>
          </div>
          
          <div className="p-8 rounded-[32px] shadow-sm border border-slate-100/50 flex flex-col gap-8 bg-white">
            <Clock size={28} className="text-amber-500 opacity-50" />
            <div>
              <p className="text-[12px] font-black uppercase tracking-widest mb-1 text-slate-400">{t('Pendientes de Firma')}</p>
              <p className="text-3xl font-black tracking-tighter text-slate-800">{pendingContracts.length}</p>
            </div>
          </div>

          <div className="p-8 rounded-[32px] shadow-sm border border-slate-100/50 flex flex-col gap-8 bg-white">
            <FileText size={28} className="text-emerald-500 opacity-50" />
            <div>
              <p className="text-[12px] font-black uppercase tracking-widest mb-1 text-slate-400">{t('Contratos Firmados')}</p>
              <p className="text-3xl font-black tracking-tighter text-slate-800">{signedContracts.length}</p>
            </div>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
          <button onClick={onNewSale} className="p-6 bg-blue-50 text-blue-700 rounded-3xl font-bold flex items-center justify-between border border-blue-100 hover:bg-blue-600 hover:text-white transition-all group">
            <span className="text-lg">{t('Crear nueva Venta')}</span>
            <FileText size={24} className="group-hover:scale-110 transition-transform" />
          </button>
          
          <button onClick={onNewPayment} className="p-6 bg-emerald-50 text-emerald-700 rounded-3xl font-bold flex items-center justify-between border border-emerald-100 hover:bg-emerald-500 hover:text-white transition-all group">
            <span className="text-lg">{t('Registrar un pago')}</span>
            <DollarSign size={24} className="group-hover:scale-110 transition-transform" />
          </button>
        </div>
      </div>
    );
  }

  if (isManager) {
    return (
      <div className="space-y-10">
        <div className="flex justify-between items-end mb-10">
          <div>
            <h2 className="text-4xl font-black text-slate-900 tracking-tighter">{t('Dashboard Gerencial')}</h2>
            <p className="text-slate-400 font-medium mt-1">{t('Supervisión de sucursal y equipo de ventas')}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="p-8 rounded-[32px] shadow-xl shadow-indigo-600/20 flex flex-col gap-8 bg-gradient-to-br from-indigo-600 to-purple-800 text-white">
            <TrendingUp size={28} className="text-white opacity-60" />
            <div>
              <p className="text-[12px] font-black uppercase tracking-widest mb-1 text-white opacity-70">{t('Recaudación (Sucursal)')}</p>
              <p className="text-3xl font-black tracking-tighter text-white">${Number(summary.totalPaid || 0).toLocaleString()}</p>
            </div>
          </div>
          
          <div className="p-8 rounded-[32px] shadow-sm border border-slate-100/50 flex flex-col gap-8 bg-white">
            <Users size={28} className="text-blue-500 opacity-50" />
            <div>
              <p className="text-[12px] font-black uppercase tracking-widest mb-1 text-slate-400">{t('Clientes Totales')}</p>
              <p className="text-3xl font-black tracking-tighter text-slate-800">{dashboardClients?.length || 0}</p>
            </div>
          </div>

          <div className="p-8 rounded-[32px] shadow-sm border border-slate-100/50 flex flex-col gap-8 bg-white">
            <FileText size={28} className="text-emerald-500 opacity-50" />
            <div>
              <p className="text-[12px] font-black uppercase tracking-widest mb-1 text-slate-400">{t('Contratos Activos')}</p>
              <p className="text-3xl font-black tracking-tighter text-slate-800">{dashboardContracts?.length || 0}</p>
            </div>
          </div>
          
          <div className="p-8 rounded-[32px] shadow-sm border border-slate-100/50 flex flex-col gap-8 bg-white">
            <Tag size={28} className="text-amber-500 opacity-50" />
            <div>
              <p className="text-[12px] font-black uppercase tracking-widest mb-1 text-slate-400">{t('Inventario Disponible')}</p>
              <p className="text-3xl font-black tracking-tighter text-slate-800">{inventoryAvailable}</p>
            </div>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
          <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100/50">
             <h3 className="text-lg font-black text-slate-800 mb-4 flex items-center gap-2"><Calendar size={20} className="text-slate-400"/> {t('Resumen de Vendedores')}</h3>
             <p className="text-slate-500 text-sm">{t('Gestiona el rendimiento de tu equipo. Revisa la tabla de usuarios para detalles de ventas por agente.')}</p>
             <button onClick={() => setView('manage-users')} className="mt-4 text-blue-600 font-bold text-sm hover:underline">{t('Ver Equipo')}</button>
          </div>
          
          <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100/50">
             <h3 className="text-lg font-black text-slate-800 mb-4 flex items-center gap-2"><AlertCircle size={20} className="text-slate-400"/> {t('Alertas de Tienda')}</h3>
             <p className="text-slate-500 text-sm">{t('Contratos pendientes o problemas de inventario aparecerán aquí.')}</p>
             <div className="mt-4 flex gap-2 flex-wrap">
                 {pendingContracts.length > 0 && <span className="px-3 py-1 bg-amber-50 text-amber-700 text-xs font-bold rounded-full">{pendingContracts.length} {t('Contratos pendientes')}</span>}
                 {inventoryAvailable < 5 && <span className="px-3 py-1 bg-rose-50 text-rose-700 text-xs font-bold rounded-full">{t('Stock bajo (')}{inventoryAvailable})</span>}
             </div>
          </div>
        </div>
      </div>
    );
  }

  // Fallback (Director / Admin global)
  return (
    <div className="space-y-10">
      <div className="flex justify-between items-end mb-10">
        <div>
          <h2 className="text-4xl font-black text-slate-900 tracking-tighter">{t('Dashboard General')}</h2>
          <p className="text-slate-400 font-medium mt-1">{t('Inteligencia operativa macro (Tenant)')}</p>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {[
          { label: t('Recaudación Total'), value: `$${Number(summary.totalPaid || 0).toLocaleString()}`, icon: DollarSign, bg: 'from-blue-600 to-indigo-800', white: true },
          { label: t('Clientes Activos'), value: summary.totalClients || 0, icon: Users, bg: 'bg-white' },
          { label: t('Contratos'), value: summary.totalContracts || 0, icon: FileText, bg: 'bg-white' },
          { label: t('Productos'), value: summary.totalProducts || 0, icon: Tag, bg: 'bg-white' },
        ].map(({ label, value, icon: Icon, bg, white }) => (
          <div key={label} className={`p-8 rounded-[32px] shadow-sm border border-slate-100/50 flex flex-col gap-8 ${white ? `bg-gradient-to-br ${bg} text-white border-0 shadow-xl shadow-blue-600/20` : bg}`}>
            <Icon size={28} className={white ? 'text-white opacity-60' : 'text-blue-600 opacity-50'} />
            <div>
              <p className={`text-[12px] font-black uppercase tracking-widest mb-1 ${white ? 'text-white opacity-70' : 'text-slate-400'}`}>{label}</p>
              <p className={`text-3xl font-black tracking-tighter ${white ? 'text-white' : 'text-slate-800'}`}>{value}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
