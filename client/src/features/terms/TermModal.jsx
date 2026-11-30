import { useState, useEffect } from 'react';
import { Tag, X, AlertCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import { t } from '../../shared/t';

// --- MODAL DE TÉRMINOS ---
export const TermModal = ({ isOpen, onClose, term, onSave, globalSettings, tenantId }) => {
  const currentTenantId = tenantId || (window.session || {}).tenantId || (window.session || {}).tenant_id || localStorage.getItem('tenantId');
  const isCRomel = currentTenantId === 'c-romel';
  const frequencyOptions = isCRomel ? [15] : [7, 15, 30];
  const defaultFrequency = isCRomel ? 15 : 7;

  const [formData, setFormData] = useState({
    type: 'Contado', name: '', status: 'Active', description: '', upfront_percentage: '', interest_percentage: '', frequency_days: defaultFrequency, installments_count: 1, credit_period_months: 12, ...term
  });
  
  useEffect(() => {
    if (term) {
      let tType = term.type;
      if (tType === 'PAYG' || tType === 'Fijo') tType = 'Contado';
      if (tType === 'INSTALMENTS' || tType === 'Abono' || tType === 'CRÉDITO') tType = 'Crédito';
      setFormData({ ...term, type: tType, frequency_days: isCRomel ? 15 : (term.frequency_days || defaultFrequency) });
    }
    else setFormData({ type: 'Contado', name: '', status: 'Active', description: '', upfront_percentage: '', interest_percentage: '', frequency_days: defaultFrequency, installments_count: 1, credit_period_months: 12 });
  }, [term, isCRomel, defaultFrequency]);

  useEffect(() => {
    if (formData.type === 'Crédito' || formData.type === 'INSTALMENTS' || formData.type === 'Abono') {
      let iters = 1;
      const freq = parseInt(formData.frequency_days) || 7;
      const period = parseInt(formData.credit_period_months) || 12;
      if (freq === 7) iters = 52;
      else if (freq === 15) iters = 24;
      else if (freq === 30) iters = 12;
      
      iters = Math.round(iters * (period / 12));

      if (formData.installments_count !== iters) {
        setFormData(prev => ({ ...prev, installments_count: iters }));
      }
    }
  }, [formData.frequency_days, formData.type, formData.credit_period_months]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-0 md:p-6">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-white w-full h-full md:h-auto md:max-w-2xl rounded-none md:rounded-[40px] shadow-2xl overflow-hidden flex flex-col max-h-[100dvh] md:max-h-[90vh]">
        <div className="p-5 md:p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-600/20"><Tag size={24} /></div>
            <div>
              <h3 className="text-xl font-black text-slate-900 tracking-tighter">{term ? t('Editar Término') : t('Nuevo Término')}</h3>
              <p className="text-slate-400 text-[12px] font-bold uppercase tracking-widest mt-0.5">{t('Gestión de Planes')}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-3 hover:bg-white rounded-2xl transition-all text-slate-400"><X size={20} /></button>
        </div>
        <div className="p-8 overflow-y-auto space-y-5">
          <div className="grid grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Tipo de Plan')}</label>
              <select className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base appearance-none" value={formData.type} onChange={e => setFormData({...formData, type: e.target.value})}>
                {['Contado', 'Crédito'].map(opt => <option key={opt} value={opt}>{opt}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Nombre del Plan (*)')}</label>
              <input type="text" className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
            </div>
            
            {formData.type === 'Crédito' && (
              <>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Enganche (')}{globalSettings?.upfront_type === 'Porciento' ? '%' : '$'})</label>
                  <input type="text" className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" value={formData.upfront_percentage} onChange={e => setFormData({...formData, upfront_percentage: e.target.value})} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Interés (')}{globalSettings?.interest_type === 'Monto' ? '$' : '%'})</label>
                  <input type="text" className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" value={formData.interest_percentage || ''} onChange={e => setFormData({...formData, interest_percentage: e.target.value})} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Período (Meses)')}</label>
                  <select className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base appearance-none" value={formData.credit_period_months || 12} onChange={e => setFormData({...formData, credit_period_months: parseInt(e.target.value)})}>
                    {[12, 18].map(m => <option key={m} value={m}>{m} {t('meses')}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Frecuencia (Días)')}</label>
                  <select className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base appearance-none" value={formData.frequency_days || defaultFrequency} onChange={e => setFormData({...formData, frequency_days: parseInt(e.target.value)})}>
                    {frequencyOptions.map(d => <option key={d} value={d}>{d} {t('días')}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('No. de pagos a realizar (Auto)')}</label>
                  <input type="text" disabled className="w-full bg-slate-100 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-500 outline-none transition-all text-base cursor-not-allowed" value={formData.installments_count || 1} />
                </div>
              </>
            )}

            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Estado')}</label>
              <select className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base appearance-none" value={formData.status} onChange={e => setFormData({...formData, status: e.target.value})}>
                {['Active', 'Inactive'].map(opt => <option key={opt} value={opt}>{opt}</option>)}
              </select>
            </div>
          </div>

          {formData.type === 'Crédito' && formData.installments_count > 0 && (
            <div className="bg-blue-50 p-5 rounded-2xl border border-blue-100 flex gap-4 text-sm text-blue-800">
              <AlertCircle size={24} className="shrink-0 text-blue-500" />
              <div>
                <p className="font-bold text-blue-900 mb-1">{t('Funcionamiento del Plan a Crédito')}</p>
                <p className="font-medium text-blue-800/80">
                  {t('Al vender un producto con este plan, la plataforma solicitará automáticamente un enganche inicial de')} <strong>${formData.upfront_percentage || 0}</strong>{t('. El saldo restante será dividido en')} <strong>{formData.installments_count} {t('pagos iguales')}</strong> {t('que el cliente deberá cubrir cada')} <strong>{formData.frequency_days || defaultFrequency} {t('días')}</strong>.
                </p>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Descripción')}</label>
            <textarea rows={3} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 px-6 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all resize-none text-base" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} />
          </div>
        </div>
        <div className="p-5 md:p-8 bg-slate-50 border-t border-slate-100 flex gap-4">
          <button onClick={onClose} className="px-10 py-4 rounded-2xl font-black uppercase tracking-widest text-[12px] text-slate-400 hover:text-slate-600 transition-all">{t('Cancelar')}</button>
          <div className="flex-1" /><button onClick={() => onSave(formData)} className="px-14 bg-blue-600 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-[12px] shadow-xl shadow-blue-600/30 hover:scale-[1.02] active:scale-95 transition-all">{term ? t('Guardar Cambios') : t('Crear Término')}</button>
        </div>
      </motion.div>
    </div>
  );
};
