import { useState } from 'react';
import { Settings2, Plus } from 'lucide-react';
import { t } from '../../shared/t';
import { Badge } from '../../shared/ui/Badge';
import { PageHeader } from '../../shared/ui/PageHeader';
import { Table } from '../../shared/ui/Table';

export const DataCollectionView = ({ collections, onEdit, onCreate }) => {
  const [filter, setFilter] = useState('onboarding');
  const filtered = collections.filter(c => c.category === filter);
  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <PageHeader title={t('Colección de Datos')} subtitle={`${filtered.length} flujos configurados`} />
        <div className="flex gap-2 bg-slate-100 p-1.5 rounded-2xl mb-10">
          {['onboarding', 'standalone', 'client-linked'].map(f => (
            <button key={f} onClick={() => setFilter(f)} className={`px-6 py-2.5 rounded-xl text-[12px] font-black uppercase tracking-widest transition-all ${filter === f ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}>{f.charAt(0).toUpperCase() + f.slice(1)}</button>
          ))}
        </div>
      </div>
      <div className="flex justify-end mb-4"><button onClick={onCreate} className="flex items-center gap-2 bg-emerald-600 text-white px-8 py-4 rounded-2xl font-black uppercase tracking-widest text-[12px] shadow-lg shadow-emerald-600/20 hover:scale-105 transition-all"><Plus size={16} /> {t('Nuevo Formulario')}</button></div>
      <Table cols={['Nombre del Flujo', 'Campos', 'Estado', 'Acciones']} rows={filtered} render={c => (<><td className="px-8 py-5 font-bold text-slate-800">{c.name}</td><td className="px-8 py-5 text-slate-400">{(c.questions_json || []).length} {t('campos')}</td><td className="px-8 py-5"><Badge status={c.status} /></td><td className="px-8 py-5"><button onClick={() => onEdit(c)} className="p-2 hover:bg-emerald-50 text-slate-300 hover:text-emerald-600 rounded-lg transition-all"><Settings2 size={16} /></button></td></>)} />
    </div>
  );
};
