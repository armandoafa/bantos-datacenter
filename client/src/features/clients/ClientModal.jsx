import { useState, useEffect, useRef } from 'react';
import { Users, FileText, Smartphone, X, Trash2, Check, Camera, Copy, QrCode } from 'lucide-react';
import { motion } from 'framer-motion';
import axios from 'axios';
import { API } from '../../api/config';
import { compressImageFile } from '../scanner/compressImageFile';
import { t } from '../../shared/t';

export const ClientModal = ({ isOpen, onClose, client, onSave, onGenerateWallet, orgStructure = [] }) => {
  const fileFrontRef = useRef(null);
  const fileProofRef = useRef(null);
  const fileSelfieRef = useRef(null);
  const [generating, setGenerating] = useState(false);
  const [activeTab, setActiveTab] = useState('info'); // 'info' | 'docs' | 'wallet'
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [scanSessionId, setScanSessionId] = useState(null);
  const [scanDeepLink, setScanDeepLink] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [showScanModal, setShowScanModal] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    reference_contact: '',
    reference_phone: '',
    client_number: '',
    external_id: '',
    entity: '',
    agent: '',
    status: 'Signed',
    signing_date: '',
    client_id_front: '',
    client_proof_address: '',
    client_selfie: ''
  });
  const [saving, setSaving] = useState(false);

  // Filter nodes from Organization module (Shop / Tienda)
  const shopNodes = (orgStructure || []).filter(n => n.type === 'Manager');

  // Find subordinate agents for the selected shop
  const getSubordinateAgents = () => {
    if (!formData.entity) return [];

    const selectedShop = shopNodes.find(s => s.name === formData.entity);
    if (!selectedShop) return [];

    const getChildren = (parentId) => {
      const direct = (orgStructure || []).filter(n => String(n.parent_id) === String(parentId) || n.parent_id === parentId);
      let list = [...direct];
      direct.forEach(child => {
        list = list.concat(getChildren(child.id || child.upya_id));
      });
      return list;
    };

    const subNodes = getChildren(selectedShop.id || selectedShop.upya_id);
    const agentSet = new Set();

    if (selectedShop.administrator) agentSet.add(selectedShop.administrator);

    subNodes.forEach(n => {
      if (n.type === 'Agente' || n.administrator) {
        if (n.name && n.type === 'Agente') agentSet.add(n.name);
        if (n.administrator) agentSet.add(n.administrator);
      }
    });

    return Array.from(agentSet);
  };

  const agentOptions = getSubordinateAgents();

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

  const handleStartScanSession = async (mode = 'docs') => {
    try {
      const clientName = `${formData.first_name} ${formData.last_name}`.trim() || 'Cliente';
      const res = await axios.post(`${API}/backoffice/scan-session/create`, { clientName });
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
    let interval;
    if (showScanModal && scanSessionId) {
      interval = setInterval(async () => {
        try {
          const res = await axios.get(`${API}/backoffice/scan-session/${scanSessionId}`);
          if (res.data.success && res.data.session) {
            const sess = res.data.session;
            setFormData(prev => ({
              ...prev,
              ...(sess.idFront ? { client_id_front: sess.idFront } : {}),
              ...(sess.proofAddress ? { client_proof_address: sess.proofAddress } : {}),
              ...(sess.selfie ? { client_selfie: sess.selfie } : {})
            }));
          }
        } catch (err) {
          // ignore polling errors
        }
      }, 2500);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [showScanModal, scanSessionId, formData.client_id_front, formData.client_proof_address]);

  useEffect(() => {
    if (client) {
      setFormData({
        name: client.name || '',
        first_name: client.first_name || '',
        last_name: client.last_name || '',
        email: client.email || '',
        phone: client.phone || '',
        reference_contact: client.reference_contact || '',
        reference_phone: client.reference_phone || '',
        client_number: client.client_number || client.upya_id || '',
        external_id: client.external_id || '',
        entity: client.entity || '',
        agent: client.agent || '',
        status: client.status || 'Signed',
        signing_date: client.signing_date ? new Date(client.signing_date).toISOString().substring(0, 10) : '',
        client_id_front: '',
        client_proof_address: '',
        client_selfie: ''
      });
      setActiveTab('info');
      
      const fetchDocs = async () => {
        if (!client.id && !client.upya_id) return;
        setLoadingDocs(true);
        try {
          const tenantId = localStorage.getItem('tenantId') || (window.session || {}).tenantId || 'c-romel';
          const token = localStorage.getItem('token') || (window.session || {}).token;
          const res = await axios.get(`${API}/backoffice/clients/${client.id || client.upya_id}/documents?tenantId=${tenantId}`, {
            headers: token ? { 'Authorization': `Bearer ${token}` } : {}
          });
          setFormData(prev => ({
            ...prev,
            client_id_front: res.data.client_id_front || '',
            client_proof_address: res.data.client_proof_address || '',
            client_selfie: res.data.client_selfie || ''
          }));
        } catch (e) {
          console.error('Error fetching docs', e);
        } finally {
          setLoadingDocs(false);
        }
      };
      fetchDocs();
    } else {
      setFormData({
        name: '',
        first_name: '',
        last_name: '',
        email: '',
        phone: '',
        reference_contact: '',
        reference_phone: '',
        client_number: `C${Math.floor(Math.random() * 1000000000).toString().padStart(9, '0')}`,
        external_id: '',
        entity: '',
        agent: '',
        status: 'Signed',
        signing_date: new Date().toISOString().substring(0, 10),
        client_id_front: '',
        client_proof_address: '',
        client_selfie: ''
      });
      setActiveTab('info');
    }
  }, [client, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const fullName = formData.name.trim() || `${formData.first_name.trim()} ${formData.last_name.trim()}`.trim();
    if (!fullName) return alert('El nombre del cliente es obligatorio');

    setSaving(true);
    try {
      await onSave({
        ...formData,
        name: fullName,
        upya_id: client ? client.upya_id : undefined,
        id: client ? client.id : undefined
      });
    } finally {
      setSaving(false);
    }
  };

  const handleGenerate = async () => {
    if (!client) return;
    setGenerating(true);
    try {
      await onGenerateWallet(client.upya_id);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-0 md:p-6">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-white w-full max-w-2xl rounded-[40px] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="p-5 md:p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white"><Users size={24} /></div>
            <div>
              <h3 className="text-xl font-black text-slate-900">{client ? (client.name || t('Editar Cliente')) : t('Nuevo Cliente')}</h3>
              <p className="text-slate-400 text-[12px] font-bold uppercase tracking-widest mt-0.5">
                {client ? `Nº Cliente: ${client.client_number || client.upya_id}` : t('Registrar nuevo cliente en Bantos LMS')}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-3 hover:bg-white rounded-2xl transition-all text-slate-400"><X size={20} /></button>
        </div>

        {/* Tab Selection */}
        <div className="flex border-b border-slate-100 bg-slate-50/30 px-8 shrink-0">
          <button 
            onClick={() => setActiveTab('info')} 
            className={`py-3.5 px-5 font-black text-xs uppercase tracking-widest border-b-2 transition-all ${activeTab === 'info' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
          >
            {t('Datos Personales')}
          </button>
          <button 
            onClick={() => setActiveTab('docs')} 
            className={`py-3.5 px-5 font-black text-xs uppercase tracking-widest border-b-2 transition-all flex items-center gap-2 ${activeTab === 'docs' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
          >
            {t('Documentos')}
            {loadingDocs && <span className="w-3 h-3 border-2 border-slate-300 border-t-slate-500 rounded-full animate-spin"></span>}
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 md:p-8 overflow-y-auto space-y-6 flex-1">
            <form onSubmit={handleSubmit} className="space-y-5">
              
              <div className={activeTab === 'info' ? 'space-y-5' : 'hidden'}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-black uppercase text-slate-500 tracking-wider mb-2">{t('Nombres *')}</label>
                  <input 
                    type="text" 
                    placeholder={t('Ej. Luz Maria')} 
                    value={formData.first_name} 
                    onChange={(e) => setFormData({ ...formData, first_name: e.target.value, name: `${e.target.value} ${formData.last_name}`.trim() })} 
                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-3.5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all text-sm" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-black uppercase text-slate-500 tracking-wider mb-2">{t('Apellidos *')}</label>
                  <input 
                    type="text" 
                    placeholder={t('Ej. Bautista Santiago')} 
                    value={formData.last_name} 
                    onChange={(e) => setFormData({ ...formData, last_name: e.target.value, name: `${formData.first_name} ${e.target.value}`.trim() })} 
                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-3.5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all text-sm" 
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-black uppercase text-slate-500 tracking-wider mb-2">{t('Nombre Completo *')}</label>
                <input 
                  type="text" 
                  required 
                  placeholder={t('Ej. Luz Maria Bautista Santiago')} 
                  value={formData.name} 
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })} 
                  className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-3.5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all text-sm" 
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-black uppercase text-slate-500 tracking-wider mb-2">{t('Correo Electrónico')}</label>
                  <input 
                    type="email" 
                    placeholder={t('ejemplo@correo.com')} 
                    value={formData.email} 
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })} 
                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-3.5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all text-sm" 
                  />
                </div>

                <div>
                  <label className="block text-xs font-black uppercase text-slate-500 tracking-wider mb-2">{t('Teléfono Móvil (Cobranza)')}</label>
                  <input 
                    type="text" 
                    placeholder={t('Ej. 5631742835')} 
                    value={formData.phone} 
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })} 
                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-3.5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all text-sm" 
                  />
                </div>
              </div>

              {/* Referencia / Aval para crédito */}
              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100 space-y-4">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{t('Contacto de Referencia / Pariente (Cobranza Financiada)')}</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">{t('Nombre Referencia / Aval')}</label>
                    <input 
                      type="text" 
                      placeholder={t('Ej. María Santiago (Madre)')} 
                      value={formData.reference_contact} 
                      onChange={(e) => setFormData({ ...formData, reference_contact: e.target.value })} 
                      className="w-full bg-white border border-slate-200 rounded-xl p-3 font-bold text-slate-800 text-xs outline-none focus:border-blue-600" 
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">{t('Teléfono Referencia')}</label>
                    <input 
                      type="text" 
                      placeholder={t('Ej. 5598765432')} 
                      value={formData.reference_phone} 
                      onChange={(e) => setFormData({ ...formData, reference_phone: e.target.value })} 
                      className="w-full bg-white border border-slate-200 rounded-xl p-3 font-bold text-slate-800 text-xs outline-none focus:border-blue-600" 
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-black uppercase text-slate-500 tracking-wider mb-2">{t('Entidad / Distribuidor')}</label>
                  <select 
                    value={formData.entity} 
                    onChange={(e) => setFormData({ ...formData, entity: e.target.value, agent: '' })} 
                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-3.5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all text-sm" 
                  >
                    <option value="">{t('-- Seleccionar Tienda --')}</option>
                    {formData.entity && !shopNodes.some(s => s.name === formData.entity) && (
                      <option value={formData.entity}>{formData.entity}</option>
                    )}
                    {shopNodes.map(s => (
                      <option key={s.id || s.upya_id} value={s.name}>{s.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-black uppercase text-slate-500 tracking-wider mb-2">{t('Agente Asignado')}</label>
                  <select 
                    value={formData.agent} 
                    onChange={(e) => setFormData({ ...formData, agent: e.target.value })} 
                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-3.5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all text-sm" 
                  >
                    <option value="">{t('-- Seleccionar Agente --')}</option>
                    {formData.agent && !agentOptions.includes(formData.agent) && (
                      <option value={formData.agent}>{formData.agent}</option>
                    )}
                    {agentOptions.map((ag, idx) => (
                      <option key={idx} value={ag}>{ag}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="block text-xs font-black uppercase text-slate-500 tracking-wider mb-2">{t('Nº Cliente')}</label>
                  <input 
                    type="text" 
                    placeholder={t('Ej. C431857491')} 
                    value={formData.client_number} 
                    onChange={(e) => setFormData({ ...formData, client_number: e.target.value })} 
                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-3.5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all text-sm" 
                  />
                </div>
              </div>
              </div>

              <div className={activeTab === 'docs' ? 'space-y-5' : 'hidden'}>
                <input type="file" ref={fileFrontRef} accept="image/*" capture="environment" className="hidden" onChange={e => handleFileChange('client_id_front', e)} />
                <input type="file" ref={fileProofRef} accept="image/*" capture="environment" className="hidden" onChange={e => handleFileChange('client_proof_address', e)} />
                <input type="file" ref={fileSelfieRef} accept="image/*" capture="user" className="hidden" onChange={e => handleFileChange('client_selfie', e)} />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-3">{t('Tipo de Identificación')}</label>
                    <select className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-3.5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all text-sm">
                      <option>{t('INE / IFE')}</option><option>{t('Pasaporte')}</option><option>{t('Cédula Profesional')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-3">{t('Número de Documento')}</label>
                    <input type="text" className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-3.5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all text-sm" placeholder={t('Ej. 0000111122223')} value={formData.external_id} onChange={e => setFormData({...formData, external_id: e.target.value})} />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-3 flex items-center justify-between">
                      <span>{t('Captura Identificación (Frente)')}</span>
                      {formData.client_id_front && <span className="text-emerald-600 font-black text-xs">{t('✓ Capturado')}</span>}
                    </label>
                    {formData.client_id_front ? (
                      <div className="relative w-full h-36 rounded-2xl overflow-hidden border-2 border-emerald-500 bg-black group">
                        <img src={formData.client_id_front} alt={t('Identificación frente')} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2 transition-all">
                          <button type="button" onClick={() => fileFrontRef.current?.click()} className="px-3 py-1.5 bg-blue-600 text-white rounded-xl font-bold text-xs">{t('Cambiar')}</button>
                          <button type="button" onClick={() => setFormData({ ...formData, client_id_front: '' })} className="p-2 bg-rose-600 text-white rounded-xl font-bold text-xs"><Trash2 size={16} /></button>
                        </div>
                      </div>
                    ) : (
                      <div 
                        onClick={() => fileFrontRef.current?.click()} 
                        className="w-full h-36 rounded-2xl border-2 border-dashed border-slate-300 hover:border-blue-500 bg-slate-50/50 hover:bg-blue-50/50 flex flex-col items-center justify-center cursor-pointer transition-all group"
                      >
                        <Camera size={32} className="text-slate-400 group-hover:text-blue-500 mb-2 transition-colors" />
                        <span className="text-xs font-bold text-slate-500 group-hover:text-blue-600 transition-colors">{t('Tomar Foto / Subir ID')}</span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-3 flex items-center justify-between">
                      <span>{t('Captura Comprobante Domicilio')}</span>
                      {formData.client_proof_address && <span className="text-emerald-600 font-black text-xs">{t('✓ Capturado')}</span>}
                    </label>
                    {formData.client_proof_address ? (
                      <div className="relative w-full h-36 rounded-2xl overflow-hidden border-2 border-emerald-500 bg-black group">
                        <img src={formData.client_proof_address} alt={t('Comprobante')} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2 transition-all">
                          <button type="button" onClick={() => fileProofRef.current?.click()} className="px-3 py-1.5 bg-blue-600 text-white rounded-xl font-bold text-xs">{t('Cambiar')}</button>
                          <button type="button" onClick={() => setFormData({ ...formData, client_proof_address: '' })} className="p-2 bg-rose-600 text-white rounded-xl font-bold text-xs"><Trash2 size={16} /></button>
                        </div>
                      </div>
                    ) : (
                      <div 
                        onClick={() => fileProofRef.current?.click()} 
                        className="w-full h-36 rounded-2xl border-2 border-dashed border-slate-300 hover:border-blue-500 bg-slate-50/50 hover:bg-blue-50/50 flex flex-col items-center justify-center cursor-pointer transition-all group"
                      >
                        <FileText size={32} className="text-slate-400 group-hover:text-blue-500 mb-2 transition-colors" />
                        <span className="text-xs font-bold text-slate-500 group-hover:text-blue-600 transition-colors">{t('Tomar Foto / Subir Comprobante')}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-3 flex items-center justify-between">
                    <span>{t('Captura Selfie')}</span>
                    {formData.client_selfie && <span className="text-emerald-600 font-black text-xs">{t('✓ Capturado')}</span>}
                  </label>
                  {formData.client_selfie ? (
                    <div className="relative w-full h-40 rounded-2xl overflow-hidden border-2 border-emerald-500 bg-black group mx-auto md:w-2/3">
                      <img src={formData.client_selfie} alt={t('Selfie')} className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2 transition-all">
                        <button type="button" onClick={() => fileSelfieRef.current?.click()} className="px-3 py-1.5 bg-blue-600 text-white rounded-xl font-bold text-xs">{t('Cambiar')}</button>
                        <button type="button" onClick={() => setFormData({ ...formData, client_selfie: '' })} className="p-2 bg-rose-600 text-white rounded-xl font-bold text-xs"><Trash2 size={16} /></button>
                      </div>
                    </div>
                  ) : (
                    <div 
                      onClick={() => fileSelfieRef.current?.click()} 
                      className="w-full h-40 rounded-2xl border-2 border-dashed border-slate-300 hover:border-blue-500 bg-slate-50/50 hover:bg-blue-50/50 flex flex-col items-center justify-center cursor-pointer transition-all group mx-auto md:w-2/3"
                    >
                      <Camera size={32} className="text-slate-400 group-hover:text-blue-500 mb-2 transition-colors" />
                      <span className="text-xs font-bold text-slate-500 group-hover:text-blue-600 transition-colors">{t('Tomar Foto / Subir Selfie')}</span>
                    </div>
                  )}
                </div>

                <div className="bg-indigo-50/50 p-6 rounded-3xl border border-indigo-100 flex flex-col md:flex-row md:items-center justify-between gap-5 col-span-1 md:col-span-2 mt-4">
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
                    className="shrink-0 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-indigo-600/20 transition-all active:scale-95 flex items-center gap-2 justify-center"
                  >
                    <QrCode size={18} /> {t('Generar QR')}
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex justify-end gap-3">
                <button type="button" onClick={onClose} className="px-6 py-3 font-black text-xs uppercase tracking-widest text-slate-400 hover:text-slate-600">{t('Cancelar')}</button>
                <button 
                  type="submit" 
                  disabled={saving} 
                  className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-8 py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-600/20 transition-all"
                >
                  {saving ? t('Guardando...') : (client ? t('Guardar Cambios') : t('Crear Cliente'))}
                </button>
              </div>
            </form>
        </div>

        {showScanModal && (
          <div className="absolute inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 rounded-[40px]">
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

        <div className="p-5 md:p-8 bg-slate-50/50 border-t border-slate-100 flex justify-end shrink-0">
          <button onClick={onClose} className="px-8 py-3 font-black text-[12px] uppercase tracking-widest text-slate-400 hover:text-slate-600">{t('Cerrar')}</button>
        </div>
      </motion.div>
    </div>
  );
};
