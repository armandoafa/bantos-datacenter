import { useState, useEffect } from 'react';
import { Smartphone, ShieldCheck, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { t } from '../../shared/t';

export const TrustonicDeviceModal = ({ isOpen, onClose, device, onSave }) => {
  const [formData, setFormData] = useState({ imei1: '', imei2: '', service: 'Prepago', status: 'Inactivo', brand: '', model: '', expiration_date: '' });
  
  useEffect(() => {
    if (device) {
      setFormData({ 
        ...device, 
        expiration_date: device.expiration_date ? new Date(device.expiration_date).toISOString().split('T')[0] : '' 
      });
    } else {
      setFormData({ imei1: '', imei2: '', service: 'Prepago', status: 'Inactivo', brand: '', model: '', expiration_date: '' });
    }
  }, [device]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-0 md:p-6">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-white w-full h-full md:h-auto md:max-w-4xl rounded-none md:rounded-[40px] shadow-2xl overflow-hidden flex flex-col max-h-[100dvh] md:max-h-[95vh]">
        <div className="p-5 md:p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-600/20"><Smartphone size={24} /></div>
            <div>
              <h3 className="text-xl font-black text-slate-900 tracking-tighter">{device ? t('Editar Dispositivo') : t('Nuevo Dispositivo')}</h3>
              <p className="text-slate-400 text-[12px] font-bold uppercase tracking-widest mt-0.5">{t('Portal de Gestión Trustonic')}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-3 hover:bg-white rounded-2xl transition-all text-slate-400"><X size={20} /></button>
        </div>
        
        <div className="p-10 overflow-y-auto flex-1 grid grid-cols-3 gap-10">
          <div className="col-span-2 space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[12px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('IMEI 1 (*)')}</label>
                <input type="text" disabled={!!device} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 px-6 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all disabled:opacity-50 text-base" value={formData.imei1} onChange={e => setFormData({...formData, imei1: e.target.value})} placeholder="3524..." />
              </div>
              <div className="space-y-2">
                <label className="text-[12px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('IMEI 2')}</label>
                <input type="text" disabled={!!device} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 px-6 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all disabled:opacity-50 text-base" value={formData.imei2} onChange={e => setFormData({...formData, imei2: e.target.value})} placeholder={t('Opcional')} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[12px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Servicio')}</label>
                <select className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 px-6 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" value={formData.service} onChange={e => setFormData({...formData, service: e.target.value})}>
                  <option>{t('Prepago')}</option><option>{t('Pospago')}</option><option>{t('Inventario')}</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-[12px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Estado')}</label>
                <select className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 px-6 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" value={formData.status} onChange={e => setFormData({...formData, status: e.target.value})}>
                  <option>{t('Inactivo')}</option><option>{t('Listo para su uso')}</option><option>{t('Activo')}</option><option>{t('Bloqueado')}</option><option>{t('Liberado')}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-6">
              <div className="space-y-2">
                <label className="text-[12px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Marca')}</label>
                <input type="text" className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 px-6 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" value={formData.brand} onChange={e => setFormData({...formData, brand: e.target.value})} placeholder={t('Samsung')} />
              </div>
              <div className="space-y-2">
                <label className="text-[12px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Modelo')}</label>
                <input type="text" className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 px-6 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" value={formData.model} onChange={e => setFormData({...formData, model: e.target.value})} placeholder="A14" />
              </div>
              <div className="space-y-2">
                <label className="text-[12px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Expiración')}</label>
                <input type="date" className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 px-6 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" value={formData.expiration_date} onChange={e => setFormData({...formData, expiration_date: e.target.value})} />
              </div>
            </div>
          </div>

          {/* Información de Control Interno */}
          <div className="bg-slate-50 rounded-[32px] p-5 md:p-8 space-y-6 border border-slate-100">
            <div>
              <p className="text-[11px] font-black text-blue-600 uppercase tracking-[0.2em] mb-4">{t('Control Interno')}</p>
              <div className="space-y-5">
                <div>
                  <label className="block text-[12px] font-black text-slate-400 uppercase tracking-widest mb-1">{t('ID del Dispositivo')}</label>
                  <p className="font-mono text-base font-bold text-slate-600">{device?.id || t('Nuevo')}</p>
                </div>
                <div>
                  <label className="block text-[12px] font-black text-slate-400 uppercase tracking-widest mb-1">{t('Visto por primera vez')}</label>
                  <p className="text-base font-bold text-slate-600">{device?.created_at ? new Date(device.created_at).toLocaleString() : '—'}</p>
                </div>
                <div>
                  <label className="block text-[12px] font-black text-slate-400 uppercase tracking-widest mb-1">{t('Último cambio')}</label>
                  <p className="text-base font-bold text-slate-600">{device?.last_change ? new Date(device.last_change).toLocaleString() : '—'}</p>
                </div>
                <div>
                  <label className="block text-[12px] font-black text-slate-400 uppercase tracking-widest mb-1">{t('Última conexión')}</label>
                  <p className="text-base font-bold text-slate-600">{device?.last_connection ? new Date(device.last_connection).toLocaleString() : '—'}</p>
                </div>
              </div>
            </div>
            <div className="pt-6 border-t border-slate-200">
              <div className="flex items-center gap-2 text-slate-400">
                <ShieldCheck size={14} />
                <p className="text-[11px] font-bold uppercase tracking-widest">{t('Datos Automáticos')}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="p-5 md:p-8 bg-white border-t border-slate-100 flex justify-end gap-4">
          <button onClick={onClose} className="px-8 py-4 font-black uppercase tracking-widest text-[11px] text-slate-400 hover:text-slate-600 transition-all">{t('Cancelar')}</button>
          <button onClick={() => onSave(formData)} className="px-10 py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-black uppercase tracking-widest text-[11px] shadow-xl shadow-blue-600/20 transition-all active:scale-95">{t('Guardar Cambios')}</button>
        </div>
      </motion.div>
    </div>
  );
};
