import { useState, useEffect, useCallback } from 'react';
import { Box, Smartphone, ShieldCheck, RefreshCw, Edit, Upload, AlertCircle, CheckCircle2, Camera } from 'lucide-react';
import axios from 'axios';
import { API } from '../../api/config';
import { MobileSignaturePad } from './MobileSignaturePad';
import { compressImageFile } from './compressImageFile';
import { t } from '../../shared/t';

export const MobileDocScannerView = ({ sessionId, mode }) => {
  const [sessionData, setSessionData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [uploadingField, setUploadingField] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');

  const fetchSession = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/backoffice/scan-session/${sessionId}`);
      if (res.data.success) {
        setSessionData(res.data.session);
        setError(null);
      }
    } catch (err) {
      setError('La sesión de escaneo es inválida o ha expirado.');
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    fetchSession();
  }, [fetchSession]);

  const handleFileUpload = async (field, e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingField(field);
    setSuccessMsg('');

    try {
      const compressedBase64 = await compressImageFile(file, 1280, 1280, 0.75);

      await axios.post(`${API}/backoffice/scan-session/${sessionId}/upload`, {
        field,
        image: compressedBase64
      });

      if (navigator.vibrate) navigator.vibrate(200);

      setSuccessMsg(`✅ ${field === 'idFront' ? 'Identificación' : 'Comprobante'} guardado y sincronizado`);
      await fetchSession();
    } catch (err) {
      console.error('Upload Error:', err);
      alert('Error al procesar o subir la imagen. Intenta nuevamente.');
    } finally {
      setUploadingField(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-white text-center">
        <RefreshCw className="animate-spin mb-4 text-blue-500" size={40} />
        <p className="font-black text-lg">{t('Iniciando Escáner Móvil Bantos...')}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6 text-white text-center">
        <div className="bg-slate-900 p-8 rounded-3xl max-w-sm border border-slate-800 space-y-4">
          <AlertCircle className="text-rose-500 mx-auto" size={48} />
          <h2 className="text-xl font-black">{t('Sesión No Válida')}</h2>
          <p className="text-sm text-slate-400 font-bold">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8 max-w-lg mx-auto flex flex-col justify-between">
      <div className="space-y-6">
        <div className="bg-slate-900/90 backdrop-blur-md p-6 rounded-3xl border border-slate-800 shadow-2xl text-center space-y-2">
          <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto text-white shadow-lg shadow-blue-600/30">
            <Smartphone size={24} />
          </div>
          <h1 className="text-xl font-black tracking-tight text-white">{t('Escáner Móvil de Documentos')}</h1>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">
            {t('Cliente:')} <span className="text-blue-400 font-black">{sessionData?.clientName || t('Sin Nombre')}</span>
          </p>
        </div>

        {successMsg && (
          <div className="bg-emerald-950/80 border border-emerald-800 text-emerald-300 p-4 rounded-2xl text-xs font-bold flex items-center gap-3">
            <CheckCircle2 size={20} className="text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {(!mode || mode === 'docs') && (
          <>
            <div className="bg-slate-900 p-6 rounded-3xl border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black uppercase tracking-widest text-slate-300 flex items-center gap-2">
                  <Box size={16} className="text-blue-400" /> {t('Identificación (Frente)')}
                </h3>
                {sessionData?.idFront && (
                  <span className="bg-emerald-500/20 text-emerald-400 text-[10px] font-black uppercase px-2.5 py-1 rounded-full border border-emerald-500/30">
                    {t('✓ Recibido')}
                  </span>
                )}
              </div>

              {sessionData?.idFront ? (
                <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-black">
                  <img src={sessionData.idFront} alt={t('Identificación')} className="w-full h-44 object-cover" />
                </div>
              ) : (
                <div className="w-full h-36 border-2 border-dashed border-slate-700 rounded-2xl bg-slate-950/50 flex flex-col items-center justify-center text-slate-500 gap-2">
                  <Camera size={32} className="text-slate-400" />
                  <span className="text-xs font-bold text-slate-400">{t('Toma una foto clara del frente de la ID')}</span>
                </div>
              )}

              <label className="block w-full">
                <input 
                  type="file" 
                  accept="image/*" 
                  capture="environment" 
                  onChange={(e) => handleFileUpload('idFront', e)}
                  className="hidden" 
                />
                <div className="w-full bg-blue-600 hover:bg-blue-500 active:scale-95 text-white font-black text-xs uppercase tracking-widest py-4 rounded-2xl text-center cursor-pointer transition-all shadow-lg shadow-blue-600/20 flex items-center justify-center gap-2">
                  {uploadingField === 'idFront' ? <RefreshCw className="animate-spin" size={16} /> : <Camera size={16} />}
                  <span>{sessionData?.idFront ? t('Volver a Tomar Foto') : t('Tomar Foto / Seleccionar')}</span>
                </div>
              </label>
            </div>


            <div className="bg-slate-900 p-6 rounded-3xl border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black uppercase tracking-widest text-slate-300 flex items-center gap-2">
                  <Camera size={16} className="text-amber-400" /> {t('Selfie del Cliente')}
                </h3>
                {sessionData?.selfie && (
                  <span className="bg-emerald-500/20 text-emerald-400 text-[10px] font-black uppercase px-2.5 py-1 rounded-full border border-emerald-500/30">
                    {t('✓ Recibido')}
                  </span>
                )}
              </div>

              {sessionData?.selfie ? (
                <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-black">
                  <img src={sessionData.selfie} alt={t('Selfie')} className="w-full h-44 object-cover" />
                </div>
              ) : (
                <div className="w-full h-36 border-2 border-dashed border-slate-700 rounded-2xl bg-slate-950/50 flex flex-col items-center justify-center text-slate-500 gap-2">
                  <Camera size={32} className="text-slate-400" />
                  <span className="text-xs font-bold text-slate-400">{t('Toma una foto selfie')}</span>
                </div>
              )}

              <label className="block w-full">
                <input 
                  type="file" 
                  accept="image/*" 
                  capture="user" 
                  onChange={(e) => handleFileUpload('selfie', e)}
                  className="hidden" 
                />
                <div className="w-full bg-amber-600 hover:bg-amber-500 active:scale-95 text-white font-black text-xs uppercase tracking-widest py-4 rounded-2xl text-center cursor-pointer transition-all shadow-lg shadow-amber-600/20 flex items-center justify-center gap-2">
                  {uploadingField === 'selfie' ? <RefreshCw className="animate-spin" size={16} /> : <Camera size={16} />}
                  <span>{sessionData?.selfie ? t('Volver a Tomar Foto') : t('Tomar Foto / Seleccionar')}</span>
                </div>
              </label>
            </div>
          </>
        )}

        {(!mode || mode === 'sig') && (
          <div className="bg-slate-900 p-6 rounded-3xl border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase tracking-widest text-slate-300 flex items-center gap-2">
                <Edit size={16} className="text-indigo-400" /> {t('Firma del Cliente')}
              </h3>
              {sessionData?.signature && (
                <span className="bg-emerald-500/20 text-emerald-400 text-[10px] font-black uppercase px-2.5 py-1 rounded-full border border-emerald-500/30">
                  {t('✓ Recibido')}
                </span>
              )}
            </div>

            {sessionData?.signature ? (
              <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-white p-4">
                <img src={sessionData.signature} alt={t('Firma')} className="w-full h-32 object-contain" />
              </div>
            ) : (
              <div className="relative w-full border-2 border-dashed border-slate-700 rounded-2xl bg-white overflow-hidden">
                {/* We create a small interactive canvas inside the mobile view */}
                <MobileSignaturePad 
                    onSave={async (base64) => {
                      setUploadingField('signature');
                      setSuccessMsg('');
                      try {
                        await axios.post(`${API}/backoffice/scan-session/${sessionId}/upload`, {
                          field: 'signature',
                          image: base64
                        });
                        if (navigator.vibrate) navigator.vibrate(200);
                        setSuccessMsg(`✅ Firma guardada y sincronizada`);
                        await fetchSession();
                      } catch (err) {
                        alert('Error al subir la firma.');
                      } finally {
                        setUploadingField(null);
                      }
                    }} 
                    uploading={uploadingField === 'signature'}
                />
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-8 text-center border-t border-slate-800 pt-4">
        <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest flex items-center justify-center gap-1.5">
          <ShieldCheck size={14} className="text-emerald-500" /> {t('Sincronizado en Tiempo Real con Bantos LMS')}
        </p>
      </div>
    </div>
  );
};
