import { useState, useEffect } from 'react';
import { X, Zap } from 'lucide-react';
import { t } from '../../shared/t';

export const ActionModal = ({ open, onClose, onSave, action = null }) => {
  const [formData, setFormData] = useState({
    description: '',
    type: 'Soporte',
    status: 'Pendiente',
    assigned_to: 'Armando Afa',
    due_date: '',
    client_id: '',
    contract_id: ''
  });

  useEffect(() => {
    if (action) {
      setFormData({
        description: action.description || '',
        type: action.type || 'Soporte',
        status: action.status || 'Pendiente',
        assigned_to: action.assigned_to || '',
        due_date: action.due_date ? new Date(action.due_date).toISOString().split('T')[0] : '',
        client_id: action.client_id || '',
        contract_id: action.contract_id || ''
      });
    } else {
      setFormData({ description: '', type: 'Soporte', status: 'Pendiente', assigned_to: '', due_date: '', client_id: '', contract_id: '' });
    }
  }, [action]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-0 md:p-4">
      <div className="bg-white rounded-[32px] shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-100 flex flex-col max-h-[90vh]">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center text-blue-600"><Zap size={20} /></div>
            <h2 className="text-xl font-black text-slate-800 tracking-tight">{action ? t('Editar Acción') : t('Nueva Acción')}</h2>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:bg-slate-100 rounded-full transition-colors"><X size={20} /></button>
        </div>
        <div className="p-5 md:p-8 overflow-y-auto flex-1 space-y-6">
          <div>
            <label className="block text-sm font-black text-slate-500 uppercase tracking-widest mb-2">{t('Descripción / Asunto')}</label>
            <input type="text" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all font-medium text-slate-800" value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})} placeholder={t('Ej. Revisar instalación...')} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-black text-slate-500 uppercase tracking-widest mb-2">{t('Tipo')}</label>
              <select className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-slate-800" value={formData.type} onChange={(e) => setFormData({...formData, type: e.target.value})}>
                <option>{t('Soporte')}</option><option>{t('Mantenimiento')}</option><option>{t('Cobranza')}</option><option>{t('Instalación')}</option><option>{t('Otro')}</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-black text-slate-500 uppercase tracking-widest mb-2">{t('Estado')}</label>
              <select className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-slate-800" value={formData.status} onChange={(e) => setFormData({...formData, status: e.target.value})}>
                <option>{t('Pendiente')}</option><option>{t('En Proceso')}</option><option>{t('Completado')}</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-black text-slate-500 uppercase tracking-widest mb-2">{t('Asignado a')}</label>
              <input type="text" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-slate-800" value={formData.assigned_to} onChange={(e) => setFormData({...formData, assigned_to: e.target.value})} placeholder={t('Nombre del agente')} />
            </div>
            <div>
              <label className="block text-sm font-black text-slate-500 uppercase tracking-widest mb-2">{t('Fecha Límite')}</label>
              <input type="date" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-slate-800" value={formData.due_date} onChange={(e) => setFormData({...formData, due_date: e.target.value})} />
            </div>
          </div>
        </div>
        <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex justify-end gap-3">
          <button onClick={onClose} className="px-6 py-2.5 text-slate-500 hover:bg-slate-200 font-bold rounded-xl transition-colors">{t('Cancelar')}</button>
          <button onClick={() => { onSave(formData); onClose(); }} className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-colors shadow-md">{t('Guardar Acción')}</button>
        </div>
      </div>
    </div>
  );
};
