import { useEffect, useRef } from 'react';
import SignaturePad from 'signature_pad';
import { RefreshCw, Check } from 'lucide-react';
import { t } from '../../shared/t';

export const MobileSignaturePad = ({ onSave, uploading }) => {
  const canvasRef = useRef(null);
  const padRef = useRef(null);
  
  useEffect(() => {
    if (canvasRef.current && !padRef.current) {
      padRef.current = new SignaturePad(canvasRef.current, {
        backgroundColor: 'rgba(255, 255, 255, 1)',
        penColor: 'rgb(15, 23, 42)'
      });
    }
  }, []);

  return (
    <div className="w-full flex flex-col items-center">
      <div className="w-full h-40 bg-white relative touch-none">
        <canvas ref={canvasRef} width={400} height={160} className="w-full h-full cursor-crosshair" />
        <button 
          type="button"
          onClick={() => padRef.current?.clear()}
          className="absolute top-2 right-2 text-[10px] font-black bg-slate-100 hover:bg-slate-200 text-slate-500 px-3 py-1.5 rounded-lg"
        >
          {t('Limpiar')}
        </button>
      </div>
      <button 
        type="button"
        disabled={uploading}
        onClick={() => {
          if (padRef.current && !padRef.current.isEmpty()) {
            onSave(padRef.current.toDataURL('image/png'));
          } else {
            alert('Por favor dibuja tu firma antes de enviar.');
          }
        }}
        className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 active:scale-95 text-white font-black text-xs uppercase tracking-widest py-4 rounded-b-2xl text-center cursor-pointer transition-all flex items-center justify-center gap-2"
      >
        {uploading ? <RefreshCw className="animate-spin" size={16} /> : <Check size={16} />}
        <span>{t('Enviar Firma')}</span>
      </button>
    </div>
  );
};
