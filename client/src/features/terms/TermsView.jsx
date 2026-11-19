import { CreditCard, Tag, Settings2, ShieldCheck, Plus, Trash2 } from 'lucide-react';
import { t } from '../../shared/t';
import { PageHeader } from '../../shared/ui/PageHeader';
import { Table } from '../../shared/ui/Table';

export const TermsView = ({ deals, onEdit, onCreate, onDelete }) => (
  <div className="space-y-8">
    <PageHeader 
      title={t('Términos & Condiciones (Deals)')} 
      subtitle="Gobernanza de planes financieros y términos de venta de Upya" 
    />
    
    <div className="grid grid-cols-3 gap-6 mb-8">
      <div className="bg-white p-5 md:p-8 rounded-[32px] border border-slate-100 shadow-sm flex items-center gap-6">
        <div className="w-14 h-14 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600"><ShieldCheck size={28} /></div>
        <div>
          <p className="text-[12px] font-black text-slate-400 uppercase tracking-widest">{t('Planes de Contado')}</p>
          <p className="text-2xl font-black text-slate-800">{deals.filter(d => d.type === 'Contado' || d.type === 'Fijo' || d.type === 'PAYG').length}</p>
        </div>
      </div>
      <div className="bg-white p-5 md:p-8 rounded-[32px] border border-slate-100 shadow-sm flex items-center gap-6">
        <div className="w-14 h-14 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600"><CreditCard size={28} /></div>
        <div>
          <p className="text-[12px] font-black text-slate-400 uppercase tracking-widest">{t('Planes a Crédito')}</p>
          <p className="text-2xl font-black text-slate-800">{deals.filter(d => d.type === 'Crédito' || d.type === 'Abono' || d.type === 'INSTALMENTS').length}</p>
        </div>
      </div>
      <div className="bg-white p-5 md:p-8 rounded-[32px] border border-slate-100 shadow-sm flex items-center gap-6">
        <div className="w-14 h-14 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-600"><Tag size={28} /></div>
        <div>
          <p className="text-[12px] font-black text-slate-400 uppercase tracking-widest">{t('Total Planes')}</p>
          <p className="text-2xl font-black text-slate-800">{deals.length}</p>
        </div>
      </div>
    </div>

    <div className="bg-white rounded-[40px] border border-slate-100 shadow-sm overflow-hidden">
      <div className="p-5 md:p-8 border-b border-slate-50 bg-slate-50/30 flex justify-between items-center">
        <p className="text-[11px] font-black text-slate-500 uppercase tracking-widest">{t('Listado de Términos (Homologado con Upya)')}</p>
        <button onClick={onCreate} className="flex items-center gap-2 bg-blue-600 text-white px-6 py-2.5 rounded-2xl font-black uppercase tracking-widest text-[11px] shadow-lg shadow-blue-600/20 hover:scale-105 transition-all"><Plus size={14} /> {t('Nuevo Término')}</button>
      </div>
      <Table 
        cols={['Tipo', 'Nombre del Plan', 'Estado', 'Acciones']} 
        rows={deals} 
        render={d => (
          <>
            <td className="px-8 py-5">
              <span className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider ${(d.type === 'PAYG' || d.type === 'Fijo' || d.type === 'Contado') ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600'}`}>{d.type}</span>
            </td>
            <td className="px-8 py-5 font-bold text-slate-800">{d.name}</td>
            <td className="px-8 py-5">
              <div className="flex items-center gap-2 font-black text-[12px] uppercase tracking-wider text-emerald-600">
                <div className="w-2 h-2 rounded-full bg-emerald-500" />
                {d.status || t('Active')}
              </div>
            </td>
            <td className="px-8 py-5">
              <div className="flex items-center gap-2">
                <button onClick={() => onEdit(d)} className="p-2 hover:bg-blue-50 text-slate-300 hover:text-blue-600 rounded-lg transition-all"><Settings2 size={16} /></button>
                <button onClick={() => onDelete(d)} className="p-2 hover:bg-red-50 text-slate-300 hover:text-red-600 rounded-lg transition-all"><Trash2 size={16} /></button>
              </div>
            </td>
          </>
        )} 
        renderMobile={d => (
          <div className="bg-white p-6 rounded-2xl border border-slate-100 flex flex-col gap-4">
            <div className="flex justify-between items-start">
              <div className="space-y-1">
                <p className="font-bold text-slate-800">{d.name}</p>
              </div>
              <span className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider ${(d.type === 'PAYG' || d.type === 'Fijo' || d.type === 'Contado') ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600'}`}>{d.type}</span>
            </div>
            <div className="flex justify-between items-center pt-4 border-t border-slate-50">
              <div className="flex items-center gap-2 font-black text-[11px] uppercase tracking-wider text-emerald-600">
                <div className="w-2 h-2 rounded-full bg-emerald-500" />
                {d.status || t('Active')}
              </div>
              <div className="flex gap-2">
                <button onClick={() => onEdit(d)} className="p-2 hover:bg-blue-50 text-slate-300 hover:text-blue-600 rounded-lg transition-all"><Settings2 size={16} /></button>
                <button onClick={() => onDelete(d)} className="p-2 hover:bg-red-50 text-slate-300 hover:text-red-600 rounded-lg transition-all"><Trash2 size={16} /></button>
              </div>
            </div>
          </div>
        )}
      />
    </div>
  </div>
);
