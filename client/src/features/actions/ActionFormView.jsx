import { useState, useEffect, useRef } from 'react';
import SignaturePad from 'signature_pad';
import { Users, FileText, Clock, CreditCard, Tag, Smartphone, RefreshCw, Plus, ChevronDown, Edit, X, Trash2, CheckSquare, Printer, Check, Camera, Copy, QrCode } from 'lucide-react';
import { generateContractHTML, generateVoucherHTML } from '../../utils/pdf-templates.js';
import { API } from '../../api/config';
import { PaymentFormContent } from '../payments/PaymentFormContent';
import { compressImageFile } from '../scanner/compressImageFile';
import { matchesProduct } from '../../shared/catalogHelpers';
import { t } from '../../shared/t';
import { api } from '../../api/http.js';
import { getSession } from '../../api/session.js';

export const ActionFormView = ({ actionType, prefillData, onBack, onSaveDraft, onDeleteDraft, onSaveSaleRecord, deals, products, inventory, clients, onOpenClientModal, onSaveContract, onSavePayment, session, globalSettings }) => {
  const isCompleted = !!prefillData?.contract_id;
  const [selectedDeal, setSelectedDeal] = useState(prefillData?.dealId || '');
  const [selectedProductId, setSelectedProductId] = useState(() => {
    if (prefillData?.selectedProductId) return prefillData.selectedProductId;
    if (prefillData?.device && products) {
      const match = products.find(p => matchesProduct(prefillData.device, p.name));
      return match ? match.upya_id : '';
    }
    return '';
  });
  const [productSearch, setProductSearch] = useState('');
  const initialStep = prefillData?.status ? (parseInt(prefillData.status.match(/\d+/)?.[0]) || 1) : 1;
  const [currentStep, setCurrentStep] = useState(initialStep);
  const [firstName, setFirstName] = useState(prefillData?.firstName || prefillData?.clientName?.split(' ')[0] || '');
  const [lastName, setLastName] = useState(prefillData?.lastName || prefillData?.clientName?.split(' ').slice(1).join(' ') || '');
  
  const [formData, setFormData] = useState({
    clientId: prefillData?.clientId || '',
    serialNumber: prefillData?.serialNumber || '',
    birthDate: prefillData?.birthDate || '',
    gender: prefillData?.gender || 'Femenino',
    email: prefillData?.email || '',
    username: prefillData?.username || '',
    phoneMain: prefillData?.phoneMain || '',
    referenceName: prefillData?.referenceName || '',
    phoneEmergency: prefillData?.phoneEmergency || '',
    address: prefillData?.address || '',
    idType: (!prefillData?.idType || prefillData.idType === 'INE / IFE') ? 'INE' : prefillData.idType,
    idNumber: prefillData?.idNumber || '',
    signatureName: prefillData?.signatureName || '',
    idFront: prefillData?.idFront || '',
    proofAddress: prefillData?.proofAddress || '',
    selfie: prefillData?.selfie || '',
    signature: prefillData?.signature || ''
  });

  const [paymentFormData, setPaymentFormData] = useState({
    amount: 0, method: 'Transferencia', status: 'Pending', contract_id: '', client_id: '',
    payment_date: new Date().toISOString().split('T')[0],
    account_number: '', card_holder: '', is_recurring: false, recurring_dates: [],
    repayment_frequency: null, repayment_amount: null
  });
  
  const [iframeLoading, setIframeLoading] = useState(false);
  const [iframeError, setIframeError] = useState(null);
  const [dynamicoreSuccess, setDynamicoreSuccess] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [savedData, setSavedData] = useState(null);

  const fileFrontRef = useRef(null);
  const fileProofRef = useRef(null);
  const fileSelfieRef = useRef(null);
  const salesSignaturePadRef = useRef(null);
  const salesCanvasRef = useRef(null);
  const [scanSessionId, setScanSessionId] = useState(null);
  const [scanDeepLink, setScanDeepLink] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [showScanModal, setShowScanModal] = useState(false);
  const docsRequestRef = useRef(null);

  // Trae INE y selfie guardados del cliente seleccionado para mostrarlos en el paso 4 (Documentos)
  const loadClientDocuments = async (client) => {
    const id = client?.id || client?.upya_id;
    docsRequestRef.current = id || null;
    if (!id) return;
    try {
      const tenantId = client.tenant_id || session?.tenantId || getSession()?.tenantId;
      const res = await api.get(`/backoffice/clients/${id}/documents`, { params: { tenantId } });
      if (docsRequestRef.current !== id) return; // el usuario ya eligió otro cliente
      setFormData(prev => ({
        ...prev,
        // Solo rellena lo que esté vacío: no pisa capturas hechas en esta venta
        idFront: prev.idFront || res.data?.client_id_front || '',
        selfie: prev.selfie || res.data?.client_selfie || ''
      }));
    } catch (err) {
      console.error('Error cargando documentos del cliente', err);
    }
  };

  // Al retomar un borrador con cliente seleccionado y sin capturas propias, se traen las guardadas del cliente
  const draftDocsLoadedRef = useRef(false);
  useEffect(() => {
    if (draftDocsLoadedRef.current || !prefillData?.clientId || prefillData?.idFront || prefillData?.selfie) return;
    const client = clients?.find(c => c.id == prefillData.clientId || c.upya_id == prefillData.clientId);
    if (client) { draftDocsLoadedRef.current = true; loadClientDocuments(client); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillData?.clientId, clients?.length]);

  const handleStartScanSession = async (mode = 'docs') => {
    try {
      const clientName = `${firstName} ${lastName}`.trim() || 'Cliente';
      const res = await api.post(`/backoffice/scan-session/create`, { clientName });
      if (res.data.success) {
        const sid = res.data.sessionId;
        setScanSessionId(sid);
        const link = `${window.location.origin}${window.location.pathname}?scanSession=${sid}&scanMode=${mode}`;
        setScanDeepLink(link);
        setShowScanModal(true);
      }
    } catch (err) {
      alert('Error al generar la sesión de escaneo móvil');
    }
  };

  useEffect(() => {
    if (firstName && formData.phoneMain) {
      const fInitial = firstName.charAt(0).toLowerCase();
      // Only use the first word of the last name if available
      const lName = (lastName || '').split(' ')[0].toLowerCase();
      // Ensure phone is at least 4 digits long
      const phoneStr = formData.phoneMain.replace(/\D/g, '');
      const pDigits = phoneStr.length >= 4 ? phoneStr.slice(-4) : phoneStr;
      
      const newUsername = `${fInitial}${lName}${pDigits}`;
      if (formData.username !== newUsername) {
        setFormData(prev => ({ ...prev, username: newUsername }));
      }
    } else if (!firstName || !formData.phoneMain) {
      if (formData.username !== '') {
        setFormData(prev => ({ ...prev, username: '' }));
      }
    }
  }, [firstName, lastName, formData.phoneMain]);

  useEffect(() => {
    let interval;
    if (showScanModal && scanSessionId) {
      interval = setInterval(async () => {
        try {
          const res = await api.get(`/backoffice/scan-session/${scanSessionId}`);
          if (res.data.success && res.data.session) {
            const sess = res.data.session;
            setFormData(prev => ({
              ...prev,
              ...(sess.idFront ? { idFront: sess.idFront } : {}),
              ...(sess.proofAddress ? { proofAddress: sess.proofAddress } : {}),
              ...(sess.selfie ? { selfie: sess.selfie } : {}),
              ...(sess.signature ? { signature: sess.signature } : {})
            }));
            if (sess.signature && salesSignaturePadRef.current && salesSignaturePadRef.current.isEmpty()) {
              salesSignaturePadRef.current.fromDataURL(sess.signature);
            }
          }
        } catch (err) {
          // ignore polling errors
        }
      }, 2500);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [showScanModal, scanSessionId, formData.idFront, formData.proofAddress]);

  useEffect(() => {
    if (currentStep === 6 && salesCanvasRef.current) {
      if (salesSignaturePadRef.current) {
        salesSignaturePadRef.current.off();
      }
      salesSignaturePadRef.current = new SignaturePad(salesCanvasRef.current, {
        backgroundColor: 'rgba(255, 255, 255, 1)',
        penColor: 'rgb(15, 23, 42)'
      });
      if (formData.signature) {
        salesSignaturePadRef.current.fromDataURL(formData.signature);
      }
      salesSignaturePadRef.current.onEnd = () => {
        setFormData(prev => ({ ...prev, signature: salesSignaturePadRef.current.toDataURL('image/png') }));
      };
    }
  }, [currentStep]);

  useEffect(() => {
    if (selectedProductId && products) {
      const product = products.find(p => p.upya_id == selectedProductId);
      if (product) {
        const totalCost = parseFloat(product.base_value) || parseFloat(product.precio) || 0;
        let upfront = totalCost;
        console.log("🚀 ~ DEBUG ~ useEffect:", { selectedDeal, deals });
        
        if (selectedDeal && deals) {
          const deal = deals.find(d => String(d.name) === String(selectedDeal));
          console.log("🚀 ~ DEBUG ~ deal encontrado:", deal);
          const dealType = deal?.type?.trim().toUpperCase() || '';
          if (deal) {
            const rawUpfront = deal.upfront_percentage;
            const parsedUpfront = rawUpfront !== null && rawUpfront !== '' ? parseFloat(rawUpfront) : NaN;
            if (!isNaN(parsedUpfront)) {
              upfront = parsedUpfront;
            } else {
              upfront = ['INSTALMENTS', 'ABONO', 'CRÉDITO', 'CREDITO'].includes(dealType) ? 0 : totalCost;
            }

            // Auto-seleccionar Tarjeta de Débito y Recurrencia para planes a plazos
            const isFinancing = ['INSTALMENTS', 'ABONO', 'CRÉDITO', 'CREDITO'].includes(dealType);
            if (isFinancing) {
              const nextDay = new Date();
              nextDay.setDate(nextDay.getDate() + 1);
              setPaymentFormData(prev => ({
                ...prev,
                amount: upfront,
                method: 'Tarjeta Débito',
                is_recurring: true,
                recurring_dates: [String(nextDay.getDate()).padStart(2, '0')],
                repayment_frequency: deal.frequency_days ? parseInt(deal.frequency_days) : null
              }));
              return; // Salimos temprano si configuramos pagos recurrentes
            }
          }
        }
        setPaymentFormData(prev => ({ ...prev, amount: upfront }));
      }
    }
  }, [selectedDeal, selectedProductId, products, deals]);

  const handleFileChange = async (field, e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const compressedBase64 = await compressImageFile(file, 1280, 1280, 0.75);
      setFormData(prev => ({ ...prev, [field]: compressedBase64 }));
    } catch (err) {
      console.error('Compress error:', err);
    }
  };
  
  const selectedProduct = products?.find(p => p.upya_id == selectedProductId);

  // Payload único del contrato de la venta (pago con tarjeta y botón final). Incluye el cliente seleccionado
  // y todos sus datos para que queden guardados en el módulo de Clientes (sin duplicarlo).
  const buildContractPayload = () => {
    const selectedClient = formData.clientDetails
      || (formData.clientId ? clients?.find(c => c.id == formData.clientId || c.upya_id == formData.clientId) : null);
    const totalCost = parseFloat(selectedProduct?.base_value) || parseFloat(selectedProduct?.precio) || 0;
    return {
      client_id: selectedClient ? (selectedClient.upya_id || String(selectedClient.id)) : undefined,
      client_number: selectedClient?.client_number || formData.idNumber || Date.now().toString(),
      client_name: `${firstName} ${lastName}`.trim(),
      first_name: firstName,
      last_name: lastName,
      email: formData.email,
      phone: formData.phoneMain,
      phone_2: formData.phoneEmergency,
      reference_phone: formData.phoneEmergency,
      referenceName: formData.referenceName,
      address: formData.address,
      idType: formData.idType,
      document_number: formData.idNumber || '',
      idFront: formData.idFront,
      selfie: formData.selfie,
      product_id: selectedProductId,
      product_name: selectedProduct?.name || '',
      deal_id: selectedDeal,
      deal_name: deals?.find(d => String(d.name) === String(selectedDeal))?.name || selectedDeal || '',
      imei: formData.serialNumber || selectedProduct?.imei || '',
      serial_number: formData.serialNumber || selectedProduct?.imei || '',
      total_value: totalCost,
      paid_value: paymentFormData.amount || 0,
      date_created: new Date().toISOString(),
      signatureData: formData.signature,
      signatureName: formData.signatureName,
      gender: formData.gender,
      birthDate: formData.birthDate,
    };
  };
  
  const steps = actionType === 'Detalles del plan' 
    ? ['Selección de Plan', 'Resumen Financiero'] 
    : ['Dispositivos', 'Información personal', 'Contactos', 'Documentos', 'Contrato', 'Firma', 'Pago'];
  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-3 bg-white border border-slate-200 rounded-2xl hover:bg-slate-50 hover:shadow-md transition-all text-slate-500">
            <ChevronDown size={20} className="rotate-90" />
          </button>
          <div>
            <h2 className="text-3xl font-black text-slate-800 tracking-tight">{t('Registro de Ventas')}</h2>
            <p className="text-base font-medium text-slate-500 mt-1">
              {prefillData ? `Cliente: ${prefillData.clientName || 'Sin Nombre'}` : t('Iniciando nueva recolección')}
            </p>
          </div>
        </div>
        {prefillData && (
          <div className="px-4 py-2 bg-amber-50 border border-amber-200 text-amber-700 rounded-xl font-bold text-base flex items-center gap-2">
            <Clock size={16} /> {t('En progreso (Borrador)')}
          </div>
        )}
      </div>

      <div className={`flex flex-col md:flex-row gap-3 md:gap-5 md:p-8 ${isCompleted ? 'pointer-events-none opacity-80' : ''}`}>
        {/* Sidebar: Progress Stepper */}
        <div className="w-full md:w-64 flex-shrink-0 bg-white rounded-[32px] border border-slate-100 shadow-sm p-6 self-start sticky top-5 md:p-8">
          <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-6">{t('Progreso del Formulario')}</h3>
          <div className="flex flex-col">
            {steps.map((step, idx) => (
              <div key={step} className="flex gap-4">
                <div className="relative flex flex-col items-center">
                  <div className={`w-8 h-8 rounded-full flex shrink-0 items-center justify-center font-bold text-base transition-colors ${currentStep > idx + 1 ? 'bg-emerald-500 text-white' : currentStep === idx + 1 ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-100 text-slate-400'}`}>
                    {currentStep > idx + 1 ? <CheckSquare size={14} /> : idx + 1}
                  </div>
                  {idx < steps.length - 1 && <div className={`w-0.5 h-8 my-1 ${currentStep > idx + 1 ? 'bg-emerald-500' : 'bg-slate-100'}`}></div>}
                </div>
                <div className="mt-1 pb-4">
                  <p className={`text-base leading-none mt-1 font-bold ${currentStep === idx + 1 ? 'text-blue-600' : currentStep > idx + 1 ? 'text-slate-800' : 'text-slate-400'}`}>{t(step)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Main Content: Form Inputs */}
        <div className="flex-1 min-w-0 bg-white rounded-[40px] border border-slate-100 shadow-sm p-6 md:p-10 flex flex-col min-h-[600px]">
          <div className="flex-1 space-y-8">
            <h3 className="text-xl font-black text-slate-800 border-b border-slate-100 pb-4">{t(steps[currentStep - 1])}</h3>
            
            {actionType === 'Detalles del plan' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-5 md:p-8">
                {currentStep === 1 && (
                  <div className="col-span-2">
                    <label className="block text-sm font-black text-slate-400 uppercase tracking-widest mb-3">{t('Términos y Condiciones (Deal)')}</label>
                    <select className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-bold text-slate-800" value={selectedDeal} onChange={(e) => setSelectedDeal(e.target.value)}>
                      {deals && deals.length > 0 ? deals.map(d => <option key={d.id || d.name} value={d.name}>{d.name} ({d.type})</option>) : <option>{t('Sin planes disponibles')}</option>}
                    </select>
                  </div>
                )}
                
                {currentStep === 2 && deals && selectedDeal && (
                  <div className="col-span-2 bg-indigo-50/50 p-6 rounded-3xl border border-indigo-100 grid grid-cols-3 gap-6">
                    {(() => {
                      const deal = deals.find(d => String(d.name) === String(selectedDeal));
                      if (!deal) return null;
                      return (
                        <>
                          <div>
                            <p className="text-[12px] font-black text-indigo-400 uppercase tracking-widest mb-1">{t('Costo Total')}</p>
                            <p className="text-2xl font-black text-indigo-900">${deal.total_cost || '0'}</p>
                          </div>
                          <div>
                            <p className="text-[12px] font-black text-indigo-400 uppercase tracking-widest mb-1">{t('Duración (Meses)')}</p>
                            <p className="text-2xl font-black text-indigo-900">{deal.duration_months || 'N/A'}</p>
                          </div>
                          <div>
                            <p className="text-[12px] font-black text-indigo-400 uppercase tracking-widest mb-1">{t('Requiere Depósito')}</p>
                            <p className="text-2xl font-black text-indigo-900">{deal.deposit_required ? t('Sí') : t('No')}</p>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>
            ) : (
              /* Flujo General: 6 Secciones */
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-5 md:p-8">
                {currentStep === 1 && ( /* Dispositivos */
                  <>
                    <div className="col-span-2">
                      <label className="block text-sm font-black text-slate-400 uppercase tracking-widest mb-3">{t('Buscar Dispositivo (Marca / Modelo)')}</label>
                      <input type="text" className="w-full px-5 py-4 mb-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/20 font-bold text-slate-800" placeholder={t('Filtrar por nombre o marca...')} value={productSearch} onChange={e => setProductSearch(e.target.value)} />
                      
                      <select className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/20 font-bold text-slate-800" value={selectedProductId} onChange={e => setSelectedProductId(e.target.value)}>
                        <option value="">{t('-- Selecciona un dispositivo --')}</option>
                        {products && products.filter(p => p.name.toLowerCase().includes(productSearch.toLowerCase()) || p.manufacturer?.toLowerCase().includes(productSearch.toLowerCase())).map(p => (
                          <option key={p.upya_id} value={p.upya_id}>{`${p.manufacturer || ''} ${p.model || p.name || ''} ${p.variant || ''}`.replace(/\s+/g, ' ').trim().toUpperCase()}</option>
                        ))}
                      </select>
                    </div>

                    {selectedProduct && (
                      <div className="col-span-2 bg-emerald-50 p-6 rounded-2xl border border-emerald-100 flex items-center justify-between">
                        <div>
                          <p className="text-[12px] font-black text-emerald-500 uppercase tracking-widest mb-1">{t('Precio del Dispositivo')}</p>
                          <p className="text-3xl font-black text-emerald-900">${parseFloat(selectedProduct.base_value || 0).toFixed(2)}</p>
                        </div>
                        <Tag size={40} className="text-emerald-200" />
                      </div>
                    )}
                    
                    {selectedProduct?.is_serialized ? (() => {
                      const availableInventory = inventory ? inventory.filter(i => {
                        const matchModel = matchesProduct(i.model, selectedProduct.name);
                        const invVariant = (i.variant || '').trim().toLowerCase();
                        const prodVariant = (selectedProduct.variant || '').trim().toLowerCase();
                        const matchVariant = invVariant === prodVariant;
                        const isAdminUser = ['admin', 'superadmin'].includes(String(session?.role || '').toLowerCase());
                        const isAvailableForSale = !i.assigned_to_user_id || isAdminUser || String(i.assigned_to_user_id) === String(session?.id ?? session?.user?.id);
                        return matchModel && matchVariant && isAvailableForSale;
                      }) : [];
                      return (
                        <div className="col-span-2 md:col-span-1">
                          <label className="block text-sm font-black text-slate-400 uppercase tracking-widest mb-3 flex justify-between items-center">
                            {t('Número de Serie en Stock')}
                            {availableInventory.length === 0 && <span className="text-red-500 text-xs">{t('Sin stock disponible')}</span>}
                          </label>
                          <select className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/20 font-bold text-slate-800" value={formData.serialNumber} onChange={e => setFormData({...formData, serialNumber: e.target.value})}>
                            <option value="">{t('-- Selecciona un serial (')}{availableInventory.length} {t('disponibles) --')}</option>
                            {availableInventory.map(i => <option key={i.serial_number} value={i.serial_number}>{i.serial_number}</option>)}
                          </select>
                        </div>
                      );
                    })() : (
                      <div className="col-span-2 md:col-span-1">
                        <label className="block text-sm font-black text-slate-400 uppercase tracking-widest mb-3">{t('Número de Serie o Token PayG')}</label>
                        <input type="text" className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/20 font-bold text-slate-800" placeholder={t('Ej. A1B2C3D4E5')} value={formData.serialNumber} onChange={e => setFormData({...formData, serialNumber: e.target.value})} />
                      </div>
                    )}
                    
                    <div className="col-span-2">
                      <div className="px-6 py-4 bg-blue-50 border border-blue-100 rounded-2xl flex items-center gap-4 text-blue-800">
                        <Smartphone size={24} />
                        <span className="font-bold text-base">{t('Escanea el código de barras en el empaque para autocompletar la serie.')}</span>
                      </div>
                    </div>
                  </>
                )}
                {currentStep === 2 && ( /* Información personal */
                  <>
                    <div className="col-span-2 space-y-6">
                      <div className="bg-blue-50/50 p-6 rounded-3xl border border-blue-100 flex flex-col md:flex-row items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-blue-100 rounded-2xl flex items-center justify-center text-blue-600">
                            <Users size={24} />
                          </div>
                          <div>
                            <h4 className="font-black text-slate-800 text-lg">{t('Selección de Cliente')}</h4>
                            <p className="text-sm font-medium text-slate-500">{t('Asocia un cliente existente o registra uno nuevo.')}</p>
                          </div>
                        </div>
                        <button 
                          onClick={(e) => { e.preventDefault(); onOpenClientModal(); }}
                          className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-2xl font-bold transition-all shadow-md flex items-center gap-2 whitespace-nowrap"
                        >
                          <Plus size={18} /> {t('Crear Nuevo Cliente')}
                        </button>
                      </div>

                      <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
                        <label className="block text-sm font-black text-slate-400 uppercase tracking-widest mb-3">{t('Cliente Existente')}</label>
                        <select 
                          className="w-full px-5 py-4 bg-white border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/20 font-bold text-slate-800" 
                          value={formData.clientId || ''} 
                          onChange={e => {
                            const clientId = e.target.value;
                            const client = clients?.find(c => c.id == clientId || c.upya_id == clientId);
                            
                            setFormData(prev => ({
                              ...prev, 
                              clientId: clientId, 
                              clientDetails: client,
                              phoneMain: client?.phone || '',
                              referenceName: client?.reference_contact || '',
                              phoneEmergency: client?.reference_phone || '',
                              email: client?.email || '',
                              address: client?.address_one || client?.address || '',
                              // Documentos del cliente anterior no deben quedarse; se recargan abajo
                              idNumber: client?.external_id || '',
                              idFront: '',
                              selfie: ''
                            }));
                            
                            if (client) {
                              setFirstName(client.first_name || client.name?.split(' ')[0] || '');
                              setLastName(client.last_name || client.name?.split(' ').slice(1).join(' ') || '');
                            }
                            loadClientDocuments(client);
                          }}
                        >
                          <option value="">{t('-- Seleccionar cliente --')}</option>
                          {clients && clients.map(c => (
                            <option key={c.id || c.upya_id} value={c.id || c.upya_id}>
                              {c.first_name ? `${c.first_name} ${c.last_name || ''}` : c.name} - {c.client_number || c.upya_id || t('Sin ID')}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="col-span-2 md:col-span-1">
                      <label className="block text-sm font-black text-slate-400 uppercase tracking-widest mb-3">{t('Nombre(s) del Titular')}</label>
                      <input type="text" className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/20 font-bold text-slate-800" value={firstName} onChange={e => setFirstName(e.target.value)} placeholder={t('Ej. Juan')} />
                    </div>
                    <div className="col-span-2 md:col-span-1">
                      <label className="block text-sm font-black text-slate-400 uppercase tracking-widest mb-3">{t('Apellidos del Titular')}</label>
                      <input type="text" className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/20 font-bold text-slate-800" value={lastName} onChange={e => setLastName(e.target.value)} placeholder={t('Ej. Lora')} />
                    </div>
                    <div className="col-span-2 md:col-span-1">
                      <label className="block text-sm font-black text-slate-400 uppercase tracking-widest mb-3">{t('Correo Electrónico')}</label>
                      <input type="email" className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/20 font-bold text-slate-800" placeholder={t('correo@ejemplo.com')} value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
                    </div>
                    <div className="col-span-2 md:col-span-1">
                      <label className="block text-sm font-black text-slate-400 uppercase tracking-widest mb-3">{t('Teléfono Principal (Móvil)')}</label>
                      <input type="tel" className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/20 font-bold text-slate-800" placeholder="+52 ..." value={formData.phoneMain} onChange={e => setFormData({...formData, phoneMain: e.target.value})} />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-sm font-black text-slate-400 uppercase tracking-widest mb-3">{t('Usuario (Autogenerado)')}</label>
                      <input type="text" disabled className="w-full px-5 py-4 bg-slate-100 border border-slate-200 rounded-2xl font-bold text-slate-500 cursor-not-allowed" placeholder={t('Ej. Jlora1234')} value={formData.username} />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-sm font-black text-slate-400 uppercase tracking-widest mb-3">{t('Dirección de Residencia')}</label>
                      <textarea className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/20 font-bold text-slate-800 min-h-[100px]" placeholder={t('Calle, Número, Colonia, Ciudad, Estado, C.P.')} value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})}></textarea>
                    </div>
                  </>
                )}
                {currentStep === 3 && ( /* Contactos */
                  <>
                    <div className="col-span-2 md:col-span-1">
                      <label className="block text-sm font-black text-slate-400 uppercase tracking-widest mb-3">{t('Nombre Referencia/Aval')}</label>
                      <input type="text" className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/20 font-bold text-slate-800" placeholder={t('Nombre completo')} value={formData.referenceName} onChange={e => setFormData({...formData, referenceName: e.target.value})} />
                    </div>
                    <div className="col-span-2 md:col-span-1">
                      <label className="block text-sm font-black text-slate-400 uppercase tracking-widest mb-3">{t('Teléfono Referencia')}</label>
                      <input type="tel" className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/20 font-bold text-slate-800" placeholder="+52 ..." value={formData.phoneEmergency} onChange={e => setFormData({...formData, phoneEmergency: e.target.value})} />
                    </div>
                  </>
                )}
                {currentStep === 4 && ( /* Documentos */
                  <>
                    <input type="file" ref={fileFrontRef} accept="image/*" capture="environment" className="hidden" onChange={e => handleFileChange('idFront', e)} />
                    <input type="file" ref={fileProofRef} accept="image/*" capture="environment" className="hidden" onChange={e => handleFileChange('proofAddress', e)} />
                    <input type="file" ref={fileSelfieRef} accept="image/*" capture="user" className="hidden" onChange={e => handleFileChange('selfie', e)} />

                    <div className="col-span-2 md:col-span-1">
                      <label className="block text-sm font-black text-slate-400 uppercase tracking-widest mb-3">{t('Tipo de Identificación')}</label>
                      <select className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/20 font-bold text-slate-800" value={formData.idType} onChange={e => setFormData({...formData, idType: e.target.value})}>
                        <option>{t('INE')}</option><option>{t('Pasaporte')}</option><option>{t('Cédula Profesional')}</option>
                      </select>
                    </div>
                    <div className="col-span-2 md:col-span-1">
                      <label className="block text-sm font-black text-slate-400 uppercase tracking-widest mb-3">{t('Número de Documento')}</label>
                      <input type="text" className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/20 font-bold text-slate-800" placeholder={t('Ej. 0000111122223')} value={formData.idNumber} onChange={e => setFormData({...formData, idNumber: e.target.value})} />
                    </div>

                    <div className="col-span-2 md:col-span-1">
                      <label className="block text-sm font-black text-slate-400 uppercase tracking-widest mb-3 flex items-center justify-between">
                        <span>{t('Captura Identificación (Frente)')}</span>
                        {formData.idFront && <span className="text-emerald-600 font-black text-xs">{t('✓ Capturado')}</span>}
                      </label>
                      {formData.idFront ? (
                        <div className="relative w-full h-36 rounded-2xl overflow-hidden border-2 border-emerald-500 bg-black group">
                          <img src={formData.idFront} alt={t('Identificación frente')} className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2 transition-all">
                            <button type="button" onClick={() => fileFrontRef.current?.click()} className="px-3 py-1.5 bg-blue-600 text-white rounded-xl font-bold text-xs">{t('Cambiar')}</button>
                            <button type="button" onClick={() => setFormData({ ...formData, idFront: '' })} className="p-2 bg-rose-600 text-white rounded-xl font-bold text-xs"><Trash2 size={16} /></button>
                          </div>
                        </div>
                      ) : (
                        <div 
                          onClick={() => fileFrontRef.current?.click()} 
                          className="w-full h-36 border-2 border-dashed border-slate-300 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-500 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-600 transition-colors cursor-pointer"
                        >
                          <div className="text-center">
                            <Camera size={24} className="mx-auto mb-2 text-blue-600" />
                            <span className="text-base font-bold">{t('Tomar Foto / Subir ID')}</span>
                          </div>
                        </div>
                      )}
                    </div>



                    <div className="col-span-2 md:col-span-1">
                      <label className="block text-sm font-black text-slate-400 uppercase tracking-widest mb-3 flex items-center justify-between">
                        <span>{t('Captura Selfie')}</span>
                        {formData.selfie && <span className="text-emerald-600 font-black text-xs">{t('✓ Capturado')}</span>}
                      </label>
                      {formData.selfie ? (
                        <div className="relative w-full h-36 rounded-2xl overflow-hidden border-2 border-emerald-500 bg-black group">
                          <img src={formData.selfie} alt={t('Selfie')} className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2 transition-all">
                            <button type="button" onClick={() => fileSelfieRef.current?.click()} className="px-3 py-1.5 bg-blue-600 text-white rounded-xl font-bold text-xs">{t('Cambiar')}</button>
                            <button type="button" onClick={() => setFormData({ ...formData, selfie: '' })} className="p-2 bg-rose-600 text-white rounded-xl font-bold text-xs"><Trash2 size={16} /></button>
                          </div>
                        </div>
                      ) : (
                        <div 
                          onClick={() => fileSelfieRef.current?.click()} 
                          className="w-full h-36 border-2 border-dashed border-slate-300 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-500 hover:bg-amber-50 hover:border-amber-300 hover:text-amber-600 transition-colors cursor-pointer"
                        >
                          <div className="text-center">
                            <Camera size={24} className="mx-auto mb-2 text-amber-600" />
                            <span className="text-base font-bold">{t('Tomar Foto / Subir Selfie')}</span>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="col-span-2 bg-gradient-to-r from-indigo-50 via-blue-50 to-slate-50 p-6 rounded-3xl border border-indigo-100 flex flex-col md:flex-row items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-indigo-600/30 shrink-0">
                          <Smartphone size={24} />
                        </div>
                        <div>
                          <h4 className="font-black text-indigo-950 text-base">{t('Escanear desde Teléfono Celular')}</h4>
                          <p className="text-xs font-bold text-indigo-700/80">{t('Genera un enlace o código QR para tomar las fotos directamente con la cámara de tu celular y sincronizarlas en vivo.')}</p>
                        </div>
                      </div>
                      <button 
                        type="button"
                        onClick={() => handleStartScanSession('docs')}
                        className="shrink-0 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-indigo-600/20 transition-all active:scale-95 flex items-center gap-2"
                      >
                        <QrCode size={18} /> {t('Generar QR')}
                      </button>
                    </div>
                  </>
                )}
                {currentStep === 5 && ( /* Contrato */
                  <>
                    <div className="col-span-2">
                      <label className="block text-sm font-black text-slate-400 uppercase tracking-widest mb-3">{t('Términos de Pago Asociados')}</label>
                      <select className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/20 font-bold text-slate-800" value={selectedDeal} onChange={(e) => setSelectedDeal(e.target.value)}>
                        <option value="">{t('-- Selecciona un plan --')}</option>
                        {deals && deals.length > 0 ? deals.map(d => <option key={d.id || d.name} value={d.name}>{d.name} ({d.type})</option>) : <option>{t('Sin planes')}</option>}
                      </select>
                    </div>

                    {selectedDeal && selectedProduct && (() => {
                      const deal = deals.find(d => String(d.name) === String(selectedDeal));
                      if (!deal) return null;
                      const totalCost = parseFloat(selectedProduct.base_value) || parseFloat(selectedProduct.precio) || 0;
                      
                      const dealType = deal.type?.trim().toUpperCase() || '';
                      
                      let upfront = totalCost;
                      const rawUpfront = deal.upfront_percentage;
                      const parsedUpfront = rawUpfront !== null && rawUpfront !== '' ? parseFloat(rawUpfront) : NaN;
                      // En tests el tipo $/% viene de cada término; otros tenants usan el ajuste general
                      const isTestsTenant = session?.tenantId === 'tests';
                      const upfrontTypeEff = isTestsTenant ? (deal.upfront_type || 'Monto') : globalSettings?.upfront_type;
                      const interestTypeEff = isTestsTenant ? (deal.interest_type || 'Monto') : (globalSettings?.interest_type || 'Porciento');
                      if (!isNaN(parsedUpfront)) {
                        if (upfrontTypeEff === 'Porciento') {
                          upfront = totalCost * (parsedUpfront / 100);
                        } else {
                          upfront = parsedUpfront;
                        }
                      } else {
                        upfront = ['INSTALMENTS', 'ABONO', 'CRÉDITO', 'CREDITO'].includes(dealType) ? 0 : totalCost;
                      }

                      if (['INSTALMENTS', 'ABONO', 'CRÉDITO', 'CREDITO'].includes(dealType)) {
                        if (isTestsTenant) upfront = Math.min(upfront, totalCost);
                        const baseBalance = totalCost - upfront;
                        const interestPercentage = parseFloat(deal.interest_percentage) || 0;
                        
                        let interestAmount = 0;
                        if (interestTypeEff === 'Monto') {
                          interestAmount = interestPercentage;
                        } else if (isTestsTenant) {
                          interestAmount = totalCost * (interestPercentage / 100);
                        } else {
                          interestAmount = baseBalance * (interestPercentage / 100);
                        }
                        
                        const balance = baseBalance + interestAmount;
                        
                        const installments = parseInt(deal.installments_count) || 1;
                        const perPayment = balance / installments;
                        
                        return (
                          <div className="col-span-2 bg-blue-50 p-6 rounded-2xl border border-blue-100 space-y-4">
                            <h4 className="font-black text-blue-900 text-lg flex items-center gap-2"><CreditCard size={20} /> {t('Resumen Financiero')}</h4>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                              <div>
                                <p className="text-[11px] font-black uppercase tracking-widest text-blue-400 mb-1">{t('Enganche')}</p>
                                <p className="text-2xl font-black text-blue-700">${upfront.toFixed(2)}</p>
                              </div>
                              <div>
                                <p className="text-[11px] font-black uppercase tracking-widest text-blue-400 mb-1">{t('Saldo a Financiar')}</p>
                                <p className="text-2xl font-black text-blue-700">${balance.toFixed(2)}</p>
                                {interestPercentage > 0 && (
                                  <p className="text-xs font-bold text-blue-500 mt-1">
                                    {t('(Incl.')} {interestTypeEff === 'Monto' ? `$${interestPercentage}` : `${interestPercentage}%`} {t('de interés)')}
                                  </p>
                                )}
                              </div>
                              <div>
                                <p className="text-[11px] font-black uppercase tracking-widest text-blue-400 mb-1">{t('Pago cada')} {deal.frequency_days || 7} {t('días')}</p>
                                <p className="text-2xl font-black text-blue-700">${perPayment.toFixed(2)}</p>
                                <p className="text-xs font-bold text-blue-500 mt-1">({installments} {t('pagos)')}</p>
                              </div>
                            </div>
                          </div>
                        );
                      } else {
                        return (
                          <div className="col-span-2 bg-emerald-50 p-6 rounded-2xl border border-emerald-100 flex items-center justify-between">
                            <div>
                              <p className="text-[11px] font-black uppercase tracking-widest text-emerald-500 mb-1">{t('Venta de Contado')}</p>
                              <p className="text-3xl font-black text-emerald-800">${totalCost.toFixed(2)}</p>
                            </div>
                            <CheckSquare size={40} className="text-emerald-200" />
                          </div>
                        );
                      }
                    })()}

                    <div className="col-span-2 p-6 bg-slate-50 border border-slate-200 rounded-2xl flex items-start gap-4">
                      <input type="checkbox" className="mt-1 w-5 h-5 rounded text-blue-600 focus:ring-blue-500 border-slate-300" defaultChecked />
                      <div>
                        <p className="font-bold text-slate-800">{t('Aceptación de Contrato')}</p>
                        <p className="text-base text-slate-500">{t('Confirmo que he explicado al cliente los términos de pago, penalizaciones por mora y condiciones de uso del servicio. El cliente acepta continuar.')}</p>
                      </div>
                    </div>
                  </>
                )}
                {currentStep === 6 && ( /* Firma */
                  <div className="col-span-2 space-y-6 text-center">
                    <p className="text-base font-bold text-slate-600 uppercase tracking-widest">{t('Firma Digital del Cliente')}</p>
                    <div className="w-full relative bg-white border-2 border-slate-300 rounded-3xl overflow-hidden shadow-sm">
                      <canvas 
                        ref={salesCanvasRef} 
                        width={600} 
                        height={250} 
                        className="w-full h-[250px] cursor-crosshair touch-none"
                      />
                      {!formData.signature && (
                        <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center text-slate-300">
                          <Edit size={32} className="mb-2 opacity-50" />
                          <span className="font-bold">{t('El cliente debe firmar aquí')}</span>
                        </div>
                      )}
                      <button 
                        type="button"
                        onClick={() => {
                          salesSignaturePadRef.current?.clear();
                          setFormData(prev => ({ ...prev, signature: '' }));
                        }}
                        className="absolute bottom-4 right-4 text-xs font-black bg-slate-100 hover:bg-slate-200 text-slate-500 px-4 py-2 rounded-xl"
                      >
                        {t('Limpiar Firma')}
                      </button>
                    </div>
                    <div>
                      <input type="text" className="w-64 mx-auto px-5 py-4 bg-white border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/20 font-bold text-slate-800 text-center" placeholder={t('Aclaración de firma')} value={formData.signatureName || `${firstName} ${lastName}`.trim()} onChange={e => setFormData({...formData, signatureName: e.target.value})} />
                    </div>

                    {/* DeepLink for Signature Scanner */}
                    <div className="mt-8 bg-indigo-50/50 p-6 rounded-3xl border border-indigo-100/50 flex flex-col sm:flex-row items-center justify-between gap-6">
                      <div className="flex items-center gap-4 text-left">
                        <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-indigo-600/30 shrink-0">
                          <Smartphone size={24} />
                        </div>
                        <div>
                          <h4 className="font-black text-indigo-950 text-base">{t('Escanear desde Teléfono Celular')}</h4>
                          <p className="text-xs font-bold text-indigo-700/80">{t('Genera un enlace o código QR para recabar la firma del cliente desde su propio celular.')}</p>
                        </div>
                      </div>
                      <button 
                        type="button"
                        onClick={handleStartScanSession}
                        className="shrink-0 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-indigo-600/20 transition-all flex items-center gap-2"
                      >
                        <QrCode size={18} /> {t('Generar QR')}
                      </button>
                    </div>

                    <div className="mt-6 flex justify-center">
                      <button 
                        type="button"
                        onClick={() => {
                          const totalCost = parseFloat(selectedProduct?.base_value) || parseFloat(selectedProduct?.precio) || 0;
                          const html = generateContractHTML({
                            fullName: `${firstName} ${lastName}`.trim(),
                            address: formData.address,
                            phoneNumber: formData.phoneMain,
                            personId: formData.idNumber,
                            brand: selectedProduct?.manufacturer || selectedProduct?.marca || selectedProduct?.brand || '',
                            model: selectedProduct?.name,
                            imei: formData.serialNumber || selectedProduct?.imei || '',
                            serialNumber: selectedProduct?.serialNumber,
                            upfrontpayment: paymentFormData.amount,
                            totalcost: totalCost,
                            terms: paymentFormData.method,
                            repayment: '...', 
                            signature: formData.signature || (salesSignaturePadRef.current && !salesSignaturePadRef.current.isEmpty() ? salesSignaturePadRef.current.toDataURL('image/png') : null),
                            date: new Date().toISOString()
                          });
                          const win = window.open('', '_blank');
                          if(win) {
                            win.document.write(html);
                            win.document.close();
                            setTimeout(() => win.print(), 1000);
                          }
                        }}
                        type="button"
                        className="bg-slate-100 hover:bg-slate-200 border-2 border-slate-200 text-slate-700 px-8 py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all flex items-center gap-2"
                      >
                        <Printer size={18} /> {t('Imprimir Vista Previa del Contrato')}
                      </button>
                    </div>
                  </div>
                )}
                {currentStep === 7 && ( /* Pago */
                  <div className="col-span-2 -mt-4">
                    {/* El contrato se guarda solo al pulsar "Finalizar"; ahí el pago con tarjeta
                        (identificado por transaction_id) queda vinculado al contrato nuevo. */}
                    <PaymentFormContent
                      formData={paymentFormData} setFormData={setPaymentFormData} isReadOnly={false} contracts={[]}
                      clients={clients} selectedDeal={selectedDeal} deals={deals} onOpenClientModal={onOpenClientModal}
                      iframeError={iframeError} setIframeError={setIframeError} dynamicoreSuccess={dynamicoreSuccess}
                      setDynamicoreSuccess={setDynamicoreSuccess} iframeLoading={iframeLoading} setIframeLoading={setIframeLoading}
                      showSchedule={showSchedule} setShowSchedule={setShowSchedule} iframeId="dynamicore-inline-iframe"
                      isWizardMode={true} wizardFormData={{...formData, firstName, lastName}}
                      tenantId={session?.tenantId}
                    />
                    
                    {/* Botones de Vista Previa */}
                    <div className="mt-8 pt-6 border-t border-slate-100 flex flex-wrap gap-4 justify-center">
                      <button 
                        type="button"
                        onClick={() => {
                          const totalCost = parseFloat(selectedProduct?.base_value) || parseFloat(selectedProduct?.precio) || 0;
                          const html = generateContractHTML({
                            fullName: `${firstName} ${lastName}`.trim(),
                            address: formData.address,
                            phoneNumber: formData.phoneMain,
                            personId: formData.idNumber,
                            brand: selectedProduct?.manufacturer || selectedProduct?.marca || selectedProduct?.brand || '',
                            model: selectedProduct?.name,
                            imei: formData.serialNumber || selectedProduct?.imei || '',
                            serialNumber: selectedProduct?.serialNumber,
                            upfrontpayment: paymentFormData.amount,
                            totalcost: totalCost,
                            terms: paymentFormData.method,
                            repayment: '...', 
                            signature: formData.signature || (salesSignaturePadRef.current && !salesSignaturePadRef.current.isEmpty() ? salesSignaturePadRef.current.toDataURL('image/png') : null),
                            date: new Date().toISOString()
                          });
                          const win = window.open('', '_blank');
                          if(win) {
                            win.document.write(html);
                            win.document.close();
                            setTimeout(() => win.print(), 1000);
                          }
                        }}
                        className="bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 px-6 py-3 rounded-2xl font-bold text-[11px] uppercase tracking-widest transition-all flex items-center gap-2"
                      >
                        <Printer size={16} /> {t('Vista Previa Contrato')}
                      </button>

                      <button 
                        type="button"
                        disabled={(paymentFormData.method === 'Tarjeta Crédito' || paymentFormData.method === 'Tarjeta Débito') && !dynamicoreSuccess}
                        onClick={() => {
                          const html = generateVoucherHTML({
                            clientName: `${firstName} ${lastName}`.trim(),
                            clientNumber: formData.idNumber || 'S/N',
                            amount: paymentFormData.amount || 0,
                            method: paymentFormData.method || 'Efectivo',
                            status: 'PAID', // Simulado para vista previa
                            paymentDate: new Date().toISOString(),
                            contractNumber: '--- (Vista Previa)',
                            transactionId: '--- (Vista Previa)',
                            tenantName: 'Bantos'
                          });
                          const win = window.open('', '_blank');
                          if(win) {
                            win.document.write(html);
                            win.document.close();
                            setTimeout(() => win.print(), 1000);
                          }
                        }}
                        className={`px-6 py-3 rounded-2xl font-bold text-[11px] uppercase tracking-widest transition-all flex items-center gap-2 ${((paymentFormData.method === 'Tarjeta Crédito' || paymentFormData.method === 'Tarjeta Débito') && !dynamicoreSuccess) ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700'}`}
                      >
                        <FileText size={16} /> {t('Vista Previa Voucher')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {showScanModal && (
            <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-white w-full max-w-lg rounded-[36px] shadow-2xl p-8 border border-slate-100 relative text-center space-y-6">
                <button type="button" onClick={() => setShowScanModal(false)} className="absolute top-6 right-6 p-2 text-slate-400 hover:text-slate-600">
                  <X size={20} />
                </button>

                <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center text-white mx-auto shadow-lg shadow-indigo-600/30">
                  <Smartphone size={28} />
                </div>

                <div>
                  <h3 className="text-xl font-black text-slate-900">{t('Escanear Documentos desde Móvil')}</h3>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">{t('Escanea el QR o copia el enlace')}</p>
                </div>

                <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 space-y-4">
                  <img 
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(scanDeepLink)}`} 
                    alt={t('QR DeepLink')} 
                    className="w-48 h-48 rounded-2xl border-4 border-white shadow-md mx-auto" 
                  />
                  <div className="flex items-center justify-center gap-2 text-xs font-bold text-slate-500">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>{t('Sincronización en vivo activa...')}</span>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-2 bg-slate-100 p-2.5 rounded-2xl border border-slate-200">
                    <input 
                      type="text" 
                      readOnly 
                      value={scanDeepLink} 
                      className="w-full bg-transparent text-xs font-mono font-bold text-slate-700 px-2 outline-none truncate" 
                    />
                    <button 
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(scanDeepLink);
                        setCopiedLink(true);
                        setTimeout(() => setCopiedLink(false), 2500);
                      }}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black text-[11px] uppercase tracking-widest shrink-0 transition-all flex items-center gap-1.5"
                    >
                      {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                      <span>{copiedLink ? t('¡Copiado!') : t('Copiar')}</span>
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-400 font-bold">
                    {t('Abre la cámara de tu celular, apunta al código QR o pega el enlace en el navegador de tu teléfono.')}
                  </p>
                </div>

                <button 
                  type="button" 
                  onClick={() => setShowScanModal(false)}
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest transition-all"
                >
                  {t('Entendido / Listo')}
                </button>
              </div>
            </div>
          )}

          <div className="pt-8 mt-8 border-t border-slate-100 flex justify-between items-center">
            {!(currentStep === 7 && dynamicoreSuccess) ? (
              <button onClick={() => onSaveDraft({ 
                id: prefillData?.id || Date.now().toString(), 
                firstName,
                lastName,
                clientName: `${firstName} ${lastName}`.trim(), 
                device: selectedProduct?.name || '', 
                status: `Paso ${currentStep}: ${steps[currentStep-1]}`,
                selectedProductId,
                dealId: selectedDeal,
                ...formData,
                signature: currentStep === 6 && salesSignaturePadRef.current && !salesSignaturePadRef.current.isEmpty() ? salesSignaturePadRef.current.toDataURL('image/png') : formData.signature
              })} className="px-6 py-3 text-slate-400 hover:text-slate-600 font-bold transition-colors">{t('Guardar Borrador y Salir')}</button>
            ) : <div />}
            <div className="flex gap-4">
              {currentStep > 1 && !(currentStep === 7 && dynamicoreSuccess) && (
                <button onClick={() => setCurrentStep(currentStep - 1)} disabled={isSubmitting} className="px-8 py-4 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-2xl transition-colors disabled:opacity-50">{t('Atrás')}</button>
              )}
              {currentStep < steps.length ? (
                <button onClick={() => {
                  if (currentStep === 1) {
                    if (!selectedProductId || !formData.serialNumber) {
                      alert('Por favor selecciona un dispositivo y proporciona un número de serie.');
                      return;
                    }
                    if (!/^\d{14,16}$/.test(String(formData.serialNumber).replace(/[\s-]/g, ''))) {
                      alert('El IMEI del dispositivo es obligatorio y debe contener de 14 a 16 dígitos.');
                      return;
                    }
                  }
                  if (currentStep === 2) {
                    if (!firstName || !lastName || !formData.email || !formData.phoneMain || !formData.address) {
                      alert('Por favor completa todos los campos requeridos en esta sección (Nombre, Apellidos, Correo, Teléfono y Dirección).');
                      return;
                    }
                  }
                  if (currentStep === 3) {
                    if (!formData.referenceName || !formData.phoneEmergency) {
                      alert('Por favor completa todos los campos requeridos en esta sección (Nombre y Teléfono de Referencia).');
                      return;
                    }
                  }
                  if (currentStep === 4) {
                    if (!formData.idType || !formData.idNumber || !formData.idFront || !formData.selfie) {
                      alert('Por favor completa los datos de identificación y captura la identificación (frente) y la selfie.');
                      return;
                    }
                  }
                  if (currentStep === 5) {
                    if (!selectedDeal) {
                      alert('Por favor selecciona un plan de pago.');
                      return;
                    }
                  }
                  if (currentStep === 6) {
                    if (salesSignaturePadRef.current && !salesSignaturePadRef.current.isEmpty()) {
                      setFormData(prev => ({ ...prev, signature: salesSignaturePadRef.current.toDataURL('image/png') }));
                    } else if (!formData.signature) {
                      alert('Por favor recaba la firma del cliente antes de continuar.');
                      return;
                    }
                  }
                  setCurrentStep(currentStep + 1);
                }} disabled={isSubmitting} className="px-8 py-4 bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-600/30 text-white font-bold rounded-2xl transition-all disabled:opacity-50">{t('Siguiente')}</button>
              ) : (
                <>
                  <button 
                    disabled={isSubmitting || ((paymentFormData.method === 'Tarjeta Crédito' || paymentFormData.method === 'Tarjeta Débito') && !dynamicoreSuccess)}
                    onClick={async () => {
                      setIsSubmitting(true);
                      try {
                        // 1. Guardar Contrato (Venta) + datos del cliente en el módulo de Clientes
                        const res = await onSaveContract(buildContractPayload(), 'generate');
                        const newContractId = res?.id || res?.contract?.upya_id || res?.contract?.contract_number;
                        if (!newContractId) {
                          alert('No se pudo guardar el contrato de la venta. Revisa los datos e intenta de nuevo.');
                          return;
                        }

                        // 2. Guardar Pago (cualquier método) ligado al contrato
                        const savedPayment = await onSavePayment({
                          ...paymentFormData,
                          contract_id: newContractId,
                          client_id: res?.client_id || paymentFormData.client_id,
                          selectedDeal
                        });

                        // 3. Registrar la venta completada en "Registros de Ventas" (convierte el borrador si existía)
                        let recordSaved = true;
                        try {
                          if (onSaveSaleRecord) {
                            await onSaveSaleRecord({
                              ...formData,
                              id: prefillData?.id || prefillData?.db_id || Date.now().toString(),
                              firstName,
                              lastName,
                              clientName: `${firstName} ${lastName}`.trim(),
                              clientId: res?.client_id || formData.clientId,
                              device: selectedProduct?.name || '',
                              selectedProductId,
                              dealId: selectedDeal,
                              date: new Date().toLocaleDateString('es-MX'),
                              status: 'Completada',
                              contract_id: newContractId,
                              payment_id: savedPayment?.id || null,
                              paymentMethod: paymentFormData.method,
                              paymentAmount: paymentFormData.amount,
                            });
                          } else if (prefillData?.id && onDeleteDraft) {
                            await onDeleteDraft(prefillData.id);
                          }
                        } catch (recErr) {
                          recordSaved = false;
                          console.error('Error registrando la venta completada:', recErr);
                        }

                        if (!savedPayment) {
                          alert(`La venta se guardó (contrato ${newContractId}), pero el pago NO se pudo registrar. Regístralo desde el módulo de Pagos.`);
                        } else if (!recordSaved) {
                          alert(`Venta y pago guardados (contrato ${newContractId}), pero no se pudo agregar a Registros de Ventas.`);
                        } else {
                          alert('¡Venta y Pago registrados con éxito!');
                        }
                        onBack(); // Cierra el asistente
                      } catch (e) {
                        alert('Error al guardar la venta y el pago: ' + (e?.response?.data?.error || e?.message || ''));
                      } finally {
                        setIsSubmitting(false);
                      }
                    }} 
                    className="px-8 py-4 bg-emerald-500 hover:bg-emerald-600 shadow-lg shadow-emerald-500/30 text-white font-bold rounded-2xl transition-all flex items-center gap-2 disabled:opacity-50"
                  >
                    {isSubmitting ? <RefreshCw size={20} className="animate-spin" /> : <CheckSquare size={20} />} {t('Finalizar Venta y Pago')}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
