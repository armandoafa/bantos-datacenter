import { useEffect, useRef } from 'react';
import SignaturePad from 'signature_pad';
import { ShieldCheck, RefreshCw, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { t } from '../../shared/t';

export const SignatureModal = ({ isOpen, onClose, contract, onSave }) => {
  const canvasRef = useRef(null);
  const signaturePadRef = useRef(null);

  useEffect(() => {
    if (isOpen && canvasRef.current) {
      signaturePadRef.current = new SignaturePad(canvasRef.current, {
        backgroundColor: 'rgba(255, 255, 255, 0)',
        penColor: 'rgb(15, 23, 42)'
      });

      const resizeCanvas = () => {
        const ratio = Math.max(window.devicePixelRatio || 1, 1);
        canvasRef.current.width = canvasRef.current.offsetWidth * ratio;
        canvasRef.current.height = canvasRef.current.offsetHeight * ratio;
        canvasRef.current.getContext("2d").scale(ratio, ratio);
        signaturePadRef.current.clear();
      };

      window.addEventListener("resize", resizeCanvas);
      resizeCanvas();
      return () => window.removeEventListener("resize", resizeCanvas);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleClear = () => signaturePadRef.current?.clear();
  
  const handleSign = () => {
    if (signaturePadRef.current?.isEmpty()) {
      alert('Por favor, dibuja tu firma antes de continuar.');
      return;
    }
    const signatureData = signaturePadRef.current.toDataURL('image/png');
    onSave(signatureData);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-0 md:p-6">
      <motion.div initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} className="bg-white rounded-[40px] shadow-2xl w-full max-w-2xl border border-slate-100 overflow-hidden">
        <div className="p-5 md:p-8 border-b border-slate-50 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-black text-slate-800 tracking-tight">{t('Firmar Contrato')}</h2>
            <p className="text-sm font-bold text-slate-400 uppercase tracking-widest mt-1">{t('Ref:')} {contract?.contract_number || contract?.upya_id}</p>
          </div>
          <button onClick={onClose} className="p-3 bg-slate-50 rounded-2xl text-slate-400 hover:text-slate-600 transition-all"><X size={20} /></button>
        </div>

        <div className="p-10 space-y-8 text-center">
          <div className="space-y-3">
            <h3 className="text-base font-black text-slate-800 uppercase tracking-widest">{t('Dibuja tu firma en el recuadro')}</h3>
            <p className="text-sm text-slate-400 font-bold max-w-sm mx-auto">{t('Al firmar este documento, aceptas los términos y condiciones del contrato de crédito de Bantos.')}</p>
          </div>

          <div className="relative group">
            <div className="absolute inset-0 bg-blue-600/5 rounded-3xl blur-xl group-hover:bg-blue-600/10 transition-all" />
            <div className="relative bg-white border-2 border-slate-100 rounded-[32px] p-2 shadow-inner">
              <canvas ref={canvasRef} className="w-full h-64 cursor-crosshair touch-none" />
              <button 
                onClick={handleClear}
                className="absolute bottom-6 right-6 p-3 bg-slate-900 text-white rounded-2xl hover:bg-black transition-all shadow-lg active:scale-95"
                title={t('Limpiar firma')}
              >
                <RefreshCw size={16} />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3 justify-center text-[12px] font-black text-slate-400 uppercase tracking-widest">
            <ShieldCheck size={14} className="text-emerald-500" />
            <span>{t('Firma digital segura y encriptada')}</span>
          </div>
        </div>

        <div className="p-5 md:p-8 border-t border-slate-50 bg-slate-50/50 flex justify-end gap-4">
          <button onClick={onClose} className="px-8 py-4 rounded-2xl font-black text-sm uppercase tracking-widest text-slate-400 hover:text-slate-600 transition-all">{t('Cancelar')}</button>
          <button onClick={handleSign} className="px-10 py-4 bg-blue-600 text-white rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-blue-700 hover:shadow-xl transition-all active:scale-95 shadow-lg shadow-blue-600/20">{t('Confirmar Firma')}</button>
        </div>
      </motion.div>
    </div>
  );
};
