import { useState, useEffect, useRef } from 'react';
import SignaturePad from 'signature_pad';
import { Users, FileText, CreditCard, ShieldCheck, RefreshCw, X, Upload, PenTool, Printer, Calendar } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { t } from '../../shared/t';

export const ContractModal = ({ isOpen, onClose, onSave, contract, clients = [], products = [], inventory = [], paymentPlans = [], tenantId, onOpenPayment, payments = [] }) => {
  const [activeMode, setActiveMode] = useState('form'); // 'form' or 'import'
  const [formData, setFormData] = useState({
    status: '', product_name: '', total_value: 0, paid_value: 0, client_id: '', deal_name: ''
  });
  
  const contractPayments = payments?.filter(p => contract && (p.contract_id === contract.contract_number || p.contract_id === contract.upya_id || String(p.contract_id) === String(contract.id))) || [];

  const [selectedFile, setSelectedFile] = useState(null);
  const [signature, setSignature] = useState(null);
  const canvasManualRef = useRef(null);
  const canvasImportRef = useRef(null);
  const signaturePadManualRef = useRef(null);
  const signaturePadImportRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (contract) {
      let client_id = contract.client_id;
      if (!client_id && contract.client_number && clients) {
        const found = clients.find(c => c.client_number === contract.client_number);
        if (found) client_id = found.upya_id;
      }
      setFormData({ ...contract, client_id: client_id || '', document_number: contract.document_number || contract.client_external_id || '' });
    }
    else {
      setFormData({ status: 'Pending', product_name: '', total_value: 0, paid_value: 0, client_id: '', deal_name: '' });
      setSelectedFile(null);
      setSignature(null);
      setActiveMode('form');
    }
  }, [contract, isOpen, clients]);

  useEffect(() => {
    let timer;
    if (isOpen) {
      timer = setTimeout(() => {
        const initPad = (canvas, refName) => {
          try {
            if (!canvas) return;
            if (canvas.offsetWidth === 0) {
              console.warn(`Lienzo ${refName} tiene tamaño 0, reintentando...`);
              return;
            }

            const ratio = Math.max(window.devicePixelRatio || 1, 1);
            canvas.width = canvas.offsetWidth * ratio;
            canvas.height = canvas.offsetHeight * ratio;
            canvas.getContext("2d").scale(ratio, ratio);

            const pad = new SignaturePad(canvas, {
              backgroundColor: 'rgba(255, 255, 255, 0)',
              penColor: 'rgb(30, 64, 175)',
              velocityFilterWeight: 0.7
            });
            
            if (refName === 'manual') signaturePadManualRef.current = pad;
            else signaturePadImportRef.current = pad;
            
            console.log(`Lienzo ${refName} calibrado a ${canvas.width}x${canvas.height}`);
          } catch (err) {
            console.error(`Error en ${refName}:`, err);
          }
        };

        if (activeMode === 'form') initPad(canvasManualRef.current, 'manual');
        else if (activeMode === 'import') initPad(canvasImportRef.current, 'import');
      }, 500);
    }
    return () => {
      clearTimeout(timer);
      signaturePadManualRef.current?.off();
      signaturePadImportRef.current?.off();
    };
  }, [isOpen, activeMode]);

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) setSelectedFile(file);
  };

  const handleClearSignature = () => {
    if (activeMode === 'form') signaturePadManualRef.current?.clear();
    else signaturePadImportRef.current?.clear();
  };

  const handleLocalSave = async () => {
    if (activeMode === 'import') {
      if (!selectedFile) {
        alert('Por favor, selecciona un archivo (.docx o .pdf)');
        return;
      }
      const signatureData = signaturePadImportRef.current?.toDataURL('image/png');
      const client = clients.find(c => c.upya_id === formData.client_id);
      
      const uploadData = new FormData();
      uploadData.append('file', selectedFile);
      uploadData.append('signatureData', signatureData || '');
      uploadData.append('client_id', formData.client_id);
      uploadData.append('client_name', client?.name || '');
      uploadData.append('email', client?.email || '');

      onSave(uploadData, true);
    } else {
      if (signaturePadManualRef.current && !signaturePadManualRef.current.isEmpty()) {
        const signatureData = signaturePadManualRef.current.toDataURL('image/png');
        const client = clients.find(c => c.upya_id === formData.client_id);
        const dataToSave = {
          ...formData,
          client_name: client?.name || '',
          signatureData
        };
        onSave(dataToSave, 'generate');
      } else {
        onSave(formData, false);
      }
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-0 md:p-6">
      <motion.div initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} className="bg-white rounded-[40px] shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col border border-slate-100">
        <div className="p-5 md:p-8 border-b border-slate-50 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-6">
            <div>
              <h2 className="text-2xl font-black text-slate-800 tracking-tight">{contract ? `Editar Contrato` : t('Nuevo Contrato')}</h2>
              <p className="text-sm font-bold text-slate-400 uppercase tracking-widest mt-1">{t('Gestión de Deal / Suscripción')}</p>
            </div>
            
            {!contract && (
              <div className="flex bg-white p-1 rounded-2xl border border-slate-100 ml-4 shadow-sm">
                <button 
                  onClick={() => setActiveMode('form')}
                  className={`px-4 py-2 rounded-xl font-black text-[11px] uppercase tracking-widest transition-all ${activeMode === 'form' ? 'bg-slate-900 text-white' : 'text-slate-400 hover:text-slate-600'}`}
                >
                  {t('Formulario')}
                </button>
                <button 
                  onClick={() => setActiveMode('import')}
                  className={`px-4 py-2 rounded-xl font-black text-[11px] uppercase tracking-widest transition-all ${activeMode === 'import' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-600'}`}
                >
                  {t('Importar & Firmar')}
                </button>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            {contract && (
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => window.open(`/datacenter-api/backoffice/contracts/${contract.upya_id}/pdf?tenantId=${tenantId}`, '_blank')}
                  className="p-3 bg-white rounded-2xl text-blue-600 hover:text-blue-800 hover:shadow-md transition-all border border-blue-100 flex items-center gap-2 font-black text-[12px] uppercase tracking-widest"
                >
                  <Printer size={20} /> {t('Imprimir')}
                </button>
                
                <button 
                  onClick={() => onOpenPayment({ ...contract, ...formData })}
                  className="p-3 bg-emerald-600 text-white rounded-2xl hover:bg-emerald-700 hover:shadow-lg transition-all border border-emerald-500 flex items-center gap-2 font-black text-[12px] uppercase tracking-widest"
                >
                  <CreditCard size={20} /> {t('Pagar')}
                </button>
              </div>
            )}
            <button onClick={onClose} className="p-3 bg-white rounded-2xl text-slate-400 hover:text-slate-600 hover:shadow-md transition-all border border-slate-100"><X size={20} /></button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-10">
          <AnimatePresence mode="wait">
            {activeMode === 'form' ? (
              <motion.div key="form" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-10">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                  <div className="space-y-6">
                    <h3 className="text-[12px] font-black text-blue-600 uppercase tracking-[0.2em] flex items-center gap-2"><Users size={14} /> {t('Información del Cliente')}</h3>
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('CLIENTE')}</label>
                      <select className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" value={formData.client_id || ''} onChange={e => setFormData({...formData, client_id: e.target.value})}>
                        <option value="">{t('Seleccionar cliente...')}</option>
                        {(clients || []).map(c => <option key={c.upya_id || c.id} value={c.upya_id}>{c.name} ({c.client_number || c.upya_id})</option>)}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Número de Documento')}</label>
                      <input type="text" placeholder={t('Ej. 0000111122223')} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" value={formData.document_number || ''} onChange={e => setFormData({...formData, document_number: e.target.value})} />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Estado del Contrato')}</label>
                      <select className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" value={formData.status || ''} onChange={e => setFormData({...formData, status: e.target.value})}>
                        {[
                          { val: 'Signed', lab: 'Signed' },
                          { val: 'Approved', lab: 'Approved' },
                          { val: 'Pending', lab: 'Pending' },
                          { val: 'Rejected', lab: 'Rejected' },
                          { val: 'Locked', lab: 'Pendiente (Locked)' },
                          { val: 'Enabled', lab: 'Enabled' },
                          { val: 'Paidoff', lab: 'Paidoff' }
                        ].map(s => <option key={s.val} value={s.val}>{s.lab}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <h3 className="text-[12px] font-black text-emerald-600 uppercase tracking-[0.2em] flex items-center gap-2"><CreditCard size={14} /> {t('Detalles del Plan & Producto')}</h3>
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('PRODUCTO')}</label>
                      <select className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-emerald-500 outline-none transition-all text-base" value={formData.product_name || ''} onChange={e => setFormData({...formData, product_name: e.target.value})}>
                        <option value="">{t('Seleccionar producto...')}</option>
                        {(products || []).map(p => (
                          <option key={p.id || p.upya_id} value={p.name}>{p.name} ({p.category || t('General')})</option>
                        ))}
                        {formData.product_name && !(products || []).some(p => p.name === formData.product_name) && (
                          <option value={formData.product_name}>{formData.product_name}</option>
                        )}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('PLAN')}</label>
                      <select className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-emerald-500 outline-none transition-all text-base" value={formData.deal_name || ''} onChange={e => setFormData({...formData, deal_name: e.target.value})}>
                        <option value="">{t('Seleccionar plan...')}</option>
                        {(paymentPlans || []).map(p => (
                          <option key={p.upya_id || p.id} value={p.name}>{p.name} ({p.type})</option>
                        ))}
                        {formData.deal_name && !(paymentPlans || []).some(p => p.name === formData.deal_name) && (
                          <option value={formData.deal_name}>{formData.deal_name}</option>
                        )}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50 p-8 rounded-[40px] border border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-5 md:p-8">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Valor Total del Contrato')}</label>
                    <input type="number" className="w-full bg-white border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" value={formData.total_value || 0} onChange={e => setFormData({...formData, total_value: e.target.value})} />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Monto Pagado a la Fecha')}</label>
                    <input type="number" className="w-full bg-white border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" value={formData.paid_value || 0} onChange={e => setFormData({...formData, paid_value: e.target.value})} />
                  </div>
                </div>

                <div className="bg-blue-50/40 p-8 rounded-[40px] border border-blue-100 space-y-5">
                  <h3 className="text-[12px] font-black text-blue-600 uppercase tracking-[0.2em] flex items-center gap-2"><Calendar size={14} /> {t('Calendario de pagos')}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-5">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Fecha de registro')}</label>
                      <input type="date" className="w-full bg-white border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" value={(formData.registration_date || '').slice(0, 10)} onChange={e => setFormData({...formData, registration_date: e.target.value})} />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Enganche')}</label>
                      <input type="number" min="0" className="w-full bg-white border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" value={formData.upfront_payment ?? ''} onChange={e => setFormData({...formData, upfront_payment: e.target.value})} />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Frecuencia de pago (días)')}</label>
                      <input type="number" min="1" className="w-full bg-white border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" value={formData.repayment_frequency ?? ''} onChange={e => setFormData({...formData, repayment_frequency: e.target.value})} />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Cuota por periodo')}</label>
                      <input type="number" min="0" className="w-full bg-white border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" value={formData.repayment_amount ?? ''} onChange={e => setFormData({...formData, repayment_amount: e.target.value})} />
                    </div>
                  </div>
                  <p className="text-[11px] font-bold text-slate-400 ml-1">{t('Al cambiar el plan, la frecuencia, el enganche y la cuota se toman del nuevo plan. Con estos datos se calcula la fecha de próximo pago (calendario fijo desde la fecha de registro).')}</p>
                </div>

                <div className="space-y-6">
                  <h3 className="text-[12px] font-black text-blue-600 uppercase tracking-[0.2em] flex items-center gap-2"><PenTool size={14} /> {t('Firma Digital del Contrato')}</h3>
                  
                  {contract && contract.signature_image ? (
                    <div className="bg-emerald-50 border-2 border-emerald-100 rounded-[32px] p-10 flex flex-col items-center gap-6 relative overflow-hidden">
                      <div className="absolute top-4 right-4 bg-emerald-500 text-white px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest shadow-lg shadow-emerald-500/20">{t('Verificada')}</div>
                      <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-sm border border-emerald-100">
                        <ShieldCheck size={40} className="text-emerald-500" />
                      </div>
                      <div className="text-center space-y-2">
                        <p className="text-sm font-black text-emerald-900 uppercase tracking-tight">{t('Firma Protegida e Inmutable')}</p>
                        <p className="text-[12px] font-bold text-emerald-600/60 uppercase tracking-widest">{t('Registrada digitalmente el')} {new Date(contract.created_at || Date.now()).toLocaleDateString()}</p>
                      </div>
                      <img src={contract.signature_image} alt={t('Firma guardada')} className="max-h-32 opacity-90 mix-blend-multiply transition-all hover:scale-105" />
                      <div className="pt-4 border-t border-emerald-100 w-full text-center">
                        <p className="text-[11px] text-emerald-700/50 font-bold uppercase tracking-widest italic">{t('Esta firma es parte integral del documento y no puede ser modificada')}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="bg-slate-50 border-2 border-slate-100 rounded-[32px] p-2 relative group overflow-hidden">
                        <canvas 
                          ref={canvasManualRef} 
                          className="w-full h-48 cursor-crosshair bg-white rounded-[24px] relative z-[100] border border-blue-200" 
                          style={{ touchAction: 'none', pointerEvents: 'auto' }}
                        />
                        <div className="absolute bottom-6 right-6 flex gap-2 z-[110]">
                          <button 
                            type="button"
                            onClick={handleClearSignature}
                            className="p-3 bg-slate-900 text-white rounded-2xl hover:bg-black transition-all shadow-lg active:scale-95"
                            title={t('Limpiar firma')}
                          >
                            <RefreshCw size={16} />
                          </button>
                        </div>
                      </div>
                      <p className="text-[12px] font-bold text-slate-400 text-center uppercase tracking-widest">
                        {contract ? t('Añade la firma para actualizar el contrato firmado') : t('Al firmar aquí, se generará un documento .docx basado en el formulario')}
                      </p>
                    </div>
                  )}
                </div>
              </motion.div>
            ) : (
              <motion.div key="import" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                  <div className="space-y-6">
                    <h3 className="text-[12px] font-black text-blue-600 uppercase tracking-[0.2em] flex items-center gap-2"><Upload size={14} /> {t('Importación de Documento')}</h3>
                    
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Cliente Asociado')}</label>
                      <select className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base appearance-none" value={formData.client_id || ''} onChange={e => setFormData({...formData, client_id: e.target.value})}>
                        <option value="">{t('Seleccionar cliente...')}</option>
                        {(clients || []).map(c => <option key={c.upya_id} value={c.upya_id}>{c.name} ({c.client_number})</option>)}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Documento (.docx o .pdf)')}</label>
                      <div 
                        onClick={() => fileInputRef.current?.click()}
                        className={`w-full aspect-video border-2 border-dashed rounded-[32px] flex flex-col items-center justify-center gap-4 transition-all cursor-pointer ${selectedFile ? 'border-emerald-200 bg-emerald-50/30' : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50 hover:border-blue-300'}`}
                      >
                        <input type="file" ref={fileInputRef} className="hidden" accept=".docx,.pdf" onChange={handleFileChange} />
                        {selectedFile ? (
                          <>
                            <div className="p-4 bg-emerald-100 text-emerald-600 rounded-2xl shadow-sm"><FileText size={32} /></div>
                            <div className="text-center px-6">
                              <p className="text-base font-black text-slate-800 line-clamp-1">{selectedFile.name}</p>
                              <p className="text-[12px] font-bold text-emerald-600 uppercase tracking-widest mt-1">{t('Archivo Listo')}</p>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="p-4 bg-white text-slate-300 rounded-2xl shadow-sm border border-slate-100"><Upload size={32} /></div>
                            <div className="text-center">
                              <p className="text-base font-black text-slate-800">{t('Seleccionar Documento')}</p>
                              <p className="text-[12px] font-bold text-slate-400 uppercase tracking-widest mt-1">{t('O arrastra el archivo aquí')}</p>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-10">
                    <div className="space-y-6">
                      <h3 className="text-[12px] font-black text-blue-600 uppercase tracking-[0.2em] flex items-center gap-2"><PenTool size={14} /> {t('Firma del Cliente')}</h3>
                      
                      {contract && contract.signature_image ? (
                        <div className="bg-emerald-50 border-2 border-emerald-100 rounded-[32px] p-10 flex flex-col items-center gap-6 relative overflow-hidden">
                          <div className="absolute top-4 right-4 bg-emerald-500 text-white px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest shadow-lg shadow-emerald-500/20">{t('Verificada')}</div>
                          <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-sm border border-emerald-100">
                            <ShieldCheck size={40} className="text-emerald-500" />
                          </div>
                          <div className="text-center space-y-2">
                            <p className="text-sm font-black text-emerald-900 uppercase tracking-tight">{t('Firma Protegida e Inmutable')}</p>
                            <p className="text-[12px] font-bold text-emerald-600/60 uppercase tracking-widest">{t('Vinculada al documento importado')}</p>
                          </div>
                          <img src={contract.signature_image} alt={t('Firma actual')} className="max-h-32 mix-blend-multiply opacity-90 transition-all hover:scale-105" />
                        </div>
                      ) : (
                        <div className="bg-slate-50 border-2 border-slate-100 rounded-[32px] p-2 relative group overflow-hidden">
                          <canvas 
                            ref={canvasImportRef} 
                            className="w-full h-64 cursor-crosshair bg-white rounded-[24px] relative z-[100] border border-blue-200" 
                            style={{ touchAction: 'none', pointerEvents: 'auto' }}
                          />
                          <div className="absolute bottom-6 right-6 flex gap-2 z-[110]">
                            <button 
                              onClick={handleClearSignature}
                              className="p-3 bg-slate-900 text-white rounded-2xl hover:bg-black transition-all shadow-lg active:scale-95"
                              title={t('Limpiar firma')}
                            >
                              <RefreshCw size={16} />
                            </button>
                          </div>
                          <div className="absolute top-6 left-6 pointer-events-none">
                            <p className="text-[11px] font-black text-slate-300 uppercase tracking-widest">{t('Área de firma digital')}</p>
                          </div>
                        </div>
                      )}
                      <div className="flex items-center gap-3 justify-center text-[12px] font-black text-slate-400 uppercase tracking-widest bg-slate-50 py-3 rounded-2xl border border-slate-100">
                        <ShieldCheck size={14} className="text-emerald-500" />
                        <span>{t('Sello digital seguro Bantos Sign')}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          
          {contract && contractPayments.length > 0 && (
            <div className="mt-8 pt-8 border-t border-slate-100">
              <h3 className="text-[12px] font-black text-blue-600 uppercase tracking-[0.2em] mb-4 flex items-center gap-2"><CreditCard size={14} /> {t('Historial de Pagos')}</h3>
              <div className="bg-slate-50 border border-slate-100 rounded-3xl overflow-hidden">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-100/50 text-[10px] uppercase font-black tracking-widest text-slate-400">
                    <tr>
                      <th className="p-4">{t('Fecha')}</th>
                      <th className="p-4">{t('Monto')}</th>
                      <th className="p-4">{t('Método')}</th>
                      <th className="p-4">{t('Estado')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {contractPayments.map((payment, i) => (
                      <tr key={payment.id || i} className="hover:bg-white transition-colors">
                        <td className="p-4 font-bold text-slate-600">
                          {new Date(payment.payment_date || payment.created_at).toLocaleDateString()}
                        </td>
                        <td className="p-4 font-black text-slate-800">
                          ${parseFloat(payment.amount).toLocaleString('en-US', {minimumFractionDigits: 2})}
                        </td>
                        <td className="p-4 text-xs font-bold text-slate-500">
                          {payment.method || 'N/A'}
                        </td>
                        <td className="p-4">
                          <span className={`px-2 py-1 rounded-md text-[10px] font-black uppercase tracking-wider ${
                            payment.status === 'Paid' ? 'bg-emerald-100 text-emerald-700' : 
                            payment.status === 'Failed' ? 'bg-red-100 text-red-700' : 
                            'bg-amber-100 text-amber-700'
                          }`}>
                            {payment.status === 'Paid' ? t('Aprobado') : payment.status === 'Failed' ? t('Fallido') : t('Pendiente')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="p-5 md:p-8 border-t border-slate-50 bg-slate-50/50 flex justify-end gap-4">
          <button onClick={onClose} className="px-8 py-4 rounded-2xl font-black text-sm uppercase tracking-widest text-slate-400 hover:text-slate-600 transition-all">{t('Cancelar')}</button>
          <button 
            onClick={handleLocalSave} 
            className={`px-10 py-4 rounded-2xl font-black text-sm uppercase tracking-widest transition-all active:scale-95 shadow-lg ${activeMode === 'import' ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-blue-600/20' : 'bg-slate-900 text-white hover:bg-black shadow-slate-900/20'}`}
          >
            {activeMode === 'import' ? t('Firmar & Importar') : (contract ? t('Guardar Cambios') : t('Crear Contrato'))}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
