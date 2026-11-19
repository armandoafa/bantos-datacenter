import { useState, useEffect } from 'react';
import { ShieldCheck, RefreshCw, X, Zap, MessageSquare, Lock, Unlock, Ban, CheckCircle2, Bell, KeyRound, ShieldAlert } from 'lucide-react';
import { t } from '../../shared/t';

export const TrustonicActionModal = ({ isOpen, onClose, device, actionType, onConfirm, loading }) => {
  const [comment, setComment] = useState('');
  const [lockMessage, setLockMessage] = useState('Dispositivo bloqueado por falta de pago');
  const [title, setTitle] = useState('Aviso Bantos');
  const [message, setMessage] = useState('Estimado cliente, por favor póngase al día con su cuota.');
  const [reason, setReason] = useState('End of Tenure');
  const [targetTenantId, setTargetTenantId] = useState('');

  useEffect(() => {
    if (isOpen) {
      setComment('');
      setTargetTenantId('');
      if (actionType === 'lock') setLockMessage('Dispositivo bloqueado por falta de pago');
      if (actionType === 'lock_message') setLockMessage('Favor de comunicarse para regularizar su cuenta.');
      if (actionType === 'notificar') {
        setTitle('Aviso Bantos');
        setMessage('Estimado cliente, recuerde realizar su pago a tiempo.');
      }
      if (actionType === 'liberar') setReason('End of Tenure');
    }
  }, [isOpen, actionType]);

  if (!isOpen || !device) return null;

  const getActionMeta = () => {
    switch (actionType) {
      case 'lock': return { name: 'Lock (Bloquear)', icon: Lock, color: 'text-rose-600', bg: 'bg-rose-50' };
      case 'unlock': return { name: 'UnLock (Desbloquear)', icon: Unlock, color: 'text-emerald-600', bg: 'bg-emerald-50' };
      case 'inhabilitar': return { name: 'Inhabilitar Dispositivo', icon: Ban, color: 'text-amber-600', bg: 'bg-amber-50' };
      case 'liberar': return { name: 'Liberar Dispositivo', icon: CheckCircle2, color: 'text-indigo-600', bg: 'bg-indigo-50' };
      case 'notificar': return { name: 'Enviar Notificación', icon: Bell, color: 'text-blue-600', bg: 'bg-blue-50' };
      case 'pin_unlock': return { name: 'PIN Unlock', icon: KeyRound, color: 'text-cyan-600', bg: 'bg-cyan-50' };
      case 'lock_message': return { name: 'Mensaje de Bloqueo', icon: MessageSquare, color: 'text-purple-600', bg: 'bg-purple-50' };
      case 'report_stolen': return { name: 'Reportar Robo (Theft)', icon: ShieldAlert, color: 'text-red-600', bg: 'bg-red-50' };
      case 'transfer_tenant': return { name: 'Transferir a otro Tenant', icon: RefreshCw, color: 'text-violet-600', bg: 'bg-violet-50' };
      case 'activate': return { name: 'Activate (Activar Servicio)', icon: Zap, color: 'text-emerald-600', bg: 'bg-emerald-50' };
      case 'deactivate': return { name: 'Deactivate (Desactivar Servicio)', icon: Ban, color: 'text-amber-600', bg: 'bg-amber-50' };
      default: return { name: 'Ejecutar Acción', icon: ShieldCheck, color: 'text-blue-600', bg: 'bg-blue-50' };
    }
  };

  const meta = getActionMeta();
  const IconComponent = meta.icon;

  const handleSubmit = (e) => {
    e.preventDefault();
    onConfirm({
      action: actionType,
      imei: device.imei1,
      comment,
      lockMessage,
      title,
      message,
      reason,
      targetTenantId
    });
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-[32px] w-full max-w-md shadow-2xl p-8 space-y-6 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex justify-between items-center border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-2xl ${meta.bg} flex items-center justify-center ${meta.color}`}>
              <IconComponent size={20} />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900">{meta.name}</h3>
              <p className="text-xs font-mono font-bold text-slate-400">{t('IMEI:')} {device.imei1}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-700 rounded-xl bg-slate-50"><X size={18} /></button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {(actionType === 'lock' || actionType === 'lock_message') && (
            <div>
              <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">{t('Mensaje en Pantalla del Teléfono')}</label>
              <input 
                type="text" 
                required
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
                value={lockMessage}
                onChange={e => setLockMessage(e.target.value)}
              />
            </div>
          )}

          {actionType === 'notificar' && (
            <>
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">{t('Título Notificación')}</label>
                <input 
                  type="text" 
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">{t('Mensaje Notificación')}</label>
                <textarea 
                  required
                  rows={2}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
                  value={message}
                  onChange={e => setMessage(e.target.value)}
                />
              </div>
            </>
          )}

          {actionType === 'liberar' && (
            <div>
              <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">{t('Motivo de Liberación')}</label>
              <input 
                type="text" 
                required
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
                value={reason}
                onChange={e => setReason(e.target.value)}
              />
            </div>
          )}

          {actionType === 'transfer_tenant' && (
            <div>
              <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">{t('ID del Tenant Destino')}</label>
              <input 
                type="text" 
                required
                placeholder={t('Ejemplo: sotelo, tests, c-romel...')}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
                value={targetTenantId}
                onChange={e => setTargetTenantId(e.target.value)}
              />
            </div>
          )}

          {/* CAMPO DE COMENTARIO OBLIGATORIO PARA TODAS LAS ACCIONES */}
          <div>
            <label className="block text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5 ml-1">
              {t('Comentario / Justificación de la Acción')} <span className="text-red-500">*</span>
            </label>
            <textarea 
              required
              rows={3}
              placeholder={t('Escriba un comentario u observación sobre esta operación...')}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
              value={comment}
              onChange={e => setComment(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button 
              type="button" 
              onClick={onClose} 
              className="px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest text-slate-500 hover:bg-slate-100 transition-all"
            >
              {t('Cancelar')}
            </button>
            <button 
              type="submit" 
              disabled={loading}
              className="px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest bg-blue-600 text-white shadow-lg shadow-blue-600/20 hover:bg-blue-700 transition-all active:scale-95 disabled:opacity-50"
            >
              {loading ? t('Ejecutando...') : t('Confirmar y Ejecutar')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
