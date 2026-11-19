import { useState, useEffect } from 'react';
import { LogOut, Plus, ClipboardCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import { t } from '../../shared/t';

// --- MODAL DE COLECCIÓN DE DATOS ---
export const DataCollectionModal = ({ isOpen, onClose, collection, onSave }) => {
  const [formData, setFormData] = useState({
    name: '', category: 'onboarding', questions: [], ...collection
  });
  useEffect(() => {
    if (collection) setFormData({ ...collection, questions: collection.questions_json || [] });
    else setFormData({ name: '', category: 'onboarding', questions: [] });
  }, [collection]);
  if (!isOpen) return null;

  const addQuestion = () => setFormData({...formData, questions: [...formData.questions, { id: `q${Date.now()}`, text: '', type: 'text', required: false }]});
  const updateQuestion = (idx, q) => {
    const next = [...formData.questions];
    next[idx] = q;
    setFormData({...formData, questions: next});
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-0 md:p-6">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-white w-full h-full md:h-auto md:max-w-4xl rounded-none md:rounded-[40px] shadow-2xl overflow-hidden flex flex-col max-h-[100dvh] md:max-h-[90vh]">
        <div className="p-5 md:p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-emerald-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-emerald-600/20"><ClipboardCheck size={24} /></div>
            <div>
              <h3 className="text-xl font-black text-slate-900 tracking-tighter">{collection ? t('Editar Flujo') : t('Nuevo Flujo de Datos')}</h3>
              <p className="text-slate-400 text-[12px] font-bold uppercase tracking-widest mt-0.5">{t('Configuración de Captura Dinámica')}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-3 hover:bg-white rounded-2xl transition-all text-slate-400"><LogOut size={20} /></button>
        </div>
        
        <div className="p-5 md:p-8 overflow-y-auto space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Nombre del Formulario')}</label>
              <input className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Categoría / Tipo')}</label>
              <select className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base appearance-none" value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})}>
                <option value="onboarding">{t('Onboarding')}</option>
                <option value="standalone">{t('Standalone')}</option>
                <option value="client-linked">{t('Client-linked')}</option>
              </select>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <p className="text-[12px] font-black text-slate-400 uppercase tracking-[0.2em]">{t('Estructura de Preguntas (')}{formData.questions.length})</p>
              <button onClick={addQuestion} className="flex items-center gap-2 text-blue-600 text-[12px] font-black uppercase tracking-widest hover:bg-blue-50 px-3 py-2 rounded-lg transition-all"><Plus size={14} /> {t('Añadir Campo')}</button>
            </div>
            
            <div className="space-y-3">
              {formData.questions.map((q, i) => (
                <div key={q.id} className="p-5 bg-slate-50 rounded-2xl border border-slate-100 flex gap-4 items-center">
                  <div className="flex-1 space-y-1">
                    <input placeholder={t('Texto de la pregunta')} className="w-full bg-transparent font-bold text-slate-800 outline-none text-base" value={q.text} onChange={e => updateQuestion(i, {...q, text: e.target.value})} />
                  </div>
                  <select className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-sm font-bold text-slate-600 outline-none" value={q.type} onChange={e => updateQuestion(i, {...q, type: e.target.value})}>
                    <option value="text">{t('Texto')}</option>
                    <option value="number">{t('Número')}</option>
                    <option value="date">{t('Fecha')}</option>
                    <option value="select">{t('Selección')}</option>
                  </select>
                  <button onClick={() => setFormData({...formData, questions: formData.questions.filter((_, idx) => idx !== i)})} className="p-2 text-slate-300 hover:text-red-500 transition-all"><LogOut size={16} /></button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="p-5 md:p-8 bg-slate-50 border-t border-slate-100 flex gap-4">
          <button onClick={onClose} className="px-10 py-4 rounded-2xl font-black uppercase tracking-widest text-[12px] text-slate-400 hover:text-slate-600 transition-all">{t('Cancelar')}</button>
          <div className="flex-1" /><button onClick={() => onSave(formData)} className="px-14 bg-emerald-600 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-[12px] shadow-xl shadow-emerald-600/30 hover:scale-[1.02] active:scale-95 transition-all">{collection ? t('Guardar Cambios') : t('Crear Flujo de Datos')}</button>
        </div>
      </motion.div>
    </div>
  );
};
