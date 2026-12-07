import { useState, useEffect } from 'react';
import { Users, Smartphone, ShieldCheck, LogOut, Plus, Package, Edit, X, Upload, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { API } from '../../api/config';
import { getCatalogHistory, matchesProduct, saveToCatalogHistory } from '../../shared/catalogHelpers';
import { t } from '../../shared/t';
import { ProductInput } from '../../shared/ui/ProductInput';
import { SelectableOrCustomInput } from '../../shared/ui/SelectableOrCustomInput';
import { Table } from '../../shared/ui/Table';
import { api } from '../../api/http.js';
import { normalizeProductImage } from './normalizeProductImage';

// --- MODAL DE PRODUCTO ---
export const ProductModal = ({ isOpen, onClose, product, onSave, session, inventory = [], products = [], users = [], structure = [], onAddInventory, onEditInventory, refreshData, activeScope, trustonicDevices = [] }) => {
  const [activeTab, setActiveTab] = useState('general');
  const isAdminUser = ['admin', 'superadmin'].includes(String(session?.role || '').toLowerCase());
  const emptyEnroll = { on: false, idType: 'imei', deviceType: 'smartphone', imei2: '', service: 'financing', paymentMethod: 'prepaid', reloadTime: 15, reloadTimeUnit: 'day' };
  const [enroll, setEnroll] = useState(emptyEnroll);
  const [enrollMsg, setEnrollMsg] = useState('');
  const trustonicStatusOf = (sn) => {
    const d = trustonicDevices.find(t => t.imei1 === sn || t.imei2 === sn);
    if (!d) return { label: t('No enrolado'), cls: 'bg-slate-100 text-slate-500', enrolled: false };
    const st = String(d.status || '').toLowerCase();
    const cls = /bloq|lock/.test(st) ? 'bg-red-50 text-red-600' : /activ|listo|active|ready/.test(st) ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-blue-600';
    return { label: d.status || 'En inventario', cls, enrolled: true };
  };
  const validateEnroll = (imei) => {
    if (!enroll.on) return '';
    if (enroll.idType === 'imei' && !/^\d{14,16}$/.test(imei)) return 'Para enrolar, el IMEI debe tener de 14 a 16 dígitos numéricos';
    if (enroll.imei2 && /[<>|~`^\\=]/.test(enroll.imei2)) return 'IMEI 2 contiene caracteres no permitidos';
    if (enroll.service === 'financing' && enroll.paymentMethod === 'prepaid') {
      const n = Number(enroll.reloadTime);
      if (!Number.isInteger(n) || n < 1 || n > 1095) return 'El tiempo de recarga debe ser un entero entre 1 y 1095';
    }
    return '';
  };
  const doEnroll = async (imei, brand, model) => {
    const body = { tenantId: session.tenantId, devices: [{ deviceUid: imei, idType: enroll.idType, deviceType: enroll.deviceType, imei2: enroll.imei2 || undefined, brand, model, service: enroll.service, ...(enroll.service === 'financing' ? { paymentMethod: enroll.paymentMethod, ...(enroll.paymentMethod === 'prepaid' ? { reloadTime: Number(enroll.reloadTime), reloadTimeUnit: enroll.reloadTimeUnit } : {}) } : {}) }] };
    try {
      const r = await api.post(`/backoffice/trustonic/enroll`, body, { headers: { 'X-Actor-Username': session?.username || '' } });
      const d = r.data?.results?.[0];
      if (d && (d.uploadStatus === 'FAILED' || d.resultCode)) throw new Error(`${d.resultCode || 'Rechazado'}: ${d.resultMessage || ''}`);
      return r.data;
    } catch (e) { throw new Error(e.response?.data?.error || e.message); }
  };
  const [isAddImeiOpen, setIsAddImeiOpen] = useState(false);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [assignSellerId, setAssignSellerId] = useState('');
  const [editingInventoryItem, setEditingInventoryItem] = useState(null);
  const [newImei, setNewImei] = useState('');
  const [newVariant, setNewVariant] = useState('');
  const [imeiError, setImeiError] = useState('');
  const [isSubmittingImei, setIsSubmittingImei] = useState(false);

  const [formData, setFormData] = useState({
    name: '', model: '', variant: '', category: '', productReference: '', lockable: false, manufacturer: '', is_serialized: true, description: '', picture_url: '', tac: '', build: '', default_managed_by: '', base_value: 0, productType: 'Handset', vat_rate: 0, ...product
  });

  // Cargar dinámicamente el catálogo maestro existente (sin guardar teclas parciales en tiempo real)
  useEffect(() => {
    products.forEach(p => {
      if (p.manufacturer) saveToCatalogHistory('bantos_catalog_manufacturers', p.manufacturer);
      if (p.model) saveToCatalogHistory('bantos_catalog_models', p.model);
      if (p.variant) saveToCatalogHistory('bantos_catalog_variants', p.variant);
    });
    inventory.forEach(i => {
      if (i.manufacturer) saveToCatalogHistory('bantos_catalog_manufacturers', i.manufacturer);
      if (i.model) saveToCatalogHistory('bantos_catalog_models', i.model);
      if (i.variant) saveToCatalogHistory('bantos_catalog_variants', i.variant);
      if (i.color) saveToCatalogHistory('bantos_catalog_variants', i.color);
    });
  }, [products, inventory]);

  const [dynamicManufacturers, setDynamicManufacturers] = useState([]);

  useEffect(() => {
    const tenantId = session?.tenant_id || 'undefined';
    api.get(`/backoffice/manufacturers?tenantId=${tenantId}`)
      .then(r => r.data)
      .then(data => {
        if (Array.isArray(data)) setDynamicManufacturers(data);
      })
      .catch(console.error);
  }, [session?.tenant_id]);

  // 1. Opciones de Fabricante (Marca) dinámicas
  const existingManufacturers = dynamicManufacturers;

  const handleAddCustomManufacturer = async (newManufacturerName) => {
    try {
      const res = await api.post(`/backoffice/manufacturers?tenantId=${session.tenant_id}`, { manufacturer: newManufacturerName }).then(r => ({ ok: true, r })).catch(() => ({ ok: false }));
      if (res.ok) {
        setDynamicManufacturers(prev => Array.from(new Set([...prev, newManufacturerName])).sort());
        setFormData(prev => ({ ...prev, manufacturer: newManufacturerName }));
      } else {
        alert("Error al registrar la marca.");
      }
    } catch (e) {
      console.error(e);
      alert("Error de red al registrar marca.");
    }
  };

  const [dynamicModels, setDynamicModels] = useState([]);

  useEffect(() => {
    if (formData.manufacturer) {
      const tenantId = session?.tenant_id || 'undefined';
      api.get(`/backoffice/models/${encodeURIComponent(formData.manufacturer)}?tenantId=${tenantId}`)
        .then(r => r.data)
        .then(data => {
          if (Array.isArray(data)) setDynamicModels(data);
        })
        .catch(console.error);
    } else {
      setDynamicModels([]);
    }
  }, [formData.manufacturer, session?.tenant_id]);

  const handleAddCustomModel = async (newModelName) => {
    if (!formData.manufacturer) {
      alert("Selecciona primero un Fabricante / Marca para agregar el modelo.");
      return;
    }
    try {
      const res = await api.post(`/backoffice/models?tenantId=${session.tenant_id}`, { manufacturer: formData.manufacturer, model: newModelName }).then(r => ({ ok: true, r })).catch(() => ({ ok: false }));
      if (res.ok) {
        setDynamicModels(prev => Array.from(new Set([...prev, newModelName])).sort());
        setFormData(prev => ({ ...prev, model: newModelName }));
      } else {
        alert("Error al registrar el modelo.");
      }
    } catch (e) {
      console.error(e);
      alert("Error de red al registrar modelo.");
    }
  };

  const existingModels = dynamicModels;

  // 3. Opciones de Variante acumuladas y limpias
  const existingVariants = getCatalogHistory('bantos_catalog_variants', [
    ...products.map(p => p.variant),
    ...inventory.map(i => i.variant),
    ...inventory.map(i => i.color),
    product?.variant
  ]);

  useEffect(() => {
    setActiveTab('general');
    if (product) {
      if (product.manufacturer) saveToCatalogHistory('bantos_catalog_manufacturers', product.manufacturer);
      if (product.model) saveToCatalogHistory('bantos_catalog_models', product.model);
      if (product.variant) saveToCatalogHistory('bantos_catalog_variants', product.variant);
      setFormData({ ...product, is_serialized: product.is_serialized !== false, productReference: product.reference || product.productReference, model: product.model || '', variant: product.variant || '' });
    } else {
      setFormData({ name: '', model: '', variant: '', category: 'Smartphone', productReference: Math.floor(100000000 + Math.random() * 900000000).toString(), lockable: false, manufacturer: '', is_serialized: true, description: '', picture_url: '', tac: '', build: '', default_managed_by: '', base_value: 0, productType: 'Handset', vat_rate: 0 });
    }
  }, [product, isOpen]);

  useEffect(() => {
    if (!product && formData.manufacturer && formData.model) {
      setFormData(prev => ({
        ...prev,
        name: `${prev.manufacturer} ${prev.model}`.trim()
      }));
    }
  }, [formData.manufacturer, formData.model, product]);

  const handleSave = () => {
    if (formData.manufacturer) saveToCatalogHistory('bantos_catalog_manufacturers', formData.manufacturer);
    if (formData.model) saveToCatalogHistory('bantos_catalog_models', formData.model);
    if (formData.variant) saveToCatalogHistory('bantos_catalog_variants', formData.variant);
    onSave(formData);
  };

  const handleImageUpload = async (e) => {
    const original = e.target.files[0];
    e.target.value = ''; // permite volver a elegir el mismo archivo
    if (!original) return;
    // Recorta el fondo sobrante y deja la foto en 800×800 WebP para que el dispositivo se vea grande y nítido
    const file = await normalizeProductImage(original);
    const form = new FormData();
    form.append('file', file);
    try {
      const res = await api.post(`/backoffice/upload`, form, { headers: { 'Content-Type': 'multipart/form-data' }});
      if (res.data.url) setFormData({ ...formData, picture_url: res.data.url });
    } catch (err) {
      alert('Error uploading image');
    }
  };

  const handleNumericInput = (field, val) => {
    const cleaned = val.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    setFormData({...formData, [field]: parts[0] + (parts.length > 1 ? '.' + parts[1] : '')});
  };

  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-0 md:p-6">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-white w-full h-full md:h-auto md:max-w-5xl rounded-none md:rounded-[40px] shadow-2xl overflow-hidden flex flex-col max-h-[100dvh] md:max-h-[90vh]">
        <div className="p-5 md:p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-600/20"><Package size={24} /></div>
            <div>
              <h3 className="text-xl font-black text-slate-900 tracking-tighter">{product ? t('Editar Producto') : t('Nuevo Producto')}</h3>
              <p className="text-slate-400 text-[12px] font-bold uppercase tracking-widest mt-0.5">{t('Gestión de Catálogo Maestro')}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-3 hover:bg-white rounded-2xl transition-all text-slate-400"><LogOut size={20} /></button>
        </div>
        <div className="flex border-b border-slate-100 bg-white px-8">
          <button onClick={() => setActiveTab('general')} className={`py-4 px-6 font-bold text-sm tracking-wide border-b-2 transition-colors ${activeTab === 'general' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}>{t('Configuración Comercial')}</button>
          <button onClick={() => setActiveTab('inventory')} className={`py-4 px-6 font-bold text-sm tracking-wide border-b-2 transition-colors ${activeTab === 'inventory' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}>{t('Stock (Dispositivos)')}</button>
        </div>
        <div className="p-8 overflow-y-auto flex-1 max-h-[60vh]">
          {activeTab === 'general' ? (
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 md:gap-5 items-start">
              <div className="col-span-1 md:col-span-3 flex flex-col gap-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
                  <div className="col-span-1 md:col-span-2"><p className="text-[12px] font-black text-blue-600 uppercase tracking-[0.2em] mb-1">{t('Información Técnica')}</p></div>
                  <ProductInput label={t('Nombre del Producto (*)')} value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                  <ProductInput label={t('Referencia')} value={formData.productReference} readOnly />
                  <SelectableOrCustomInput label={t('Fabricante / Marca')} value={formData.manufacturer} options={existingManufacturers} onChange={e => setFormData({...formData, manufacturer: e.target.value})} onAddOption={handleAddCustomManufacturer} />
                  <SelectableOrCustomInput label={t('Modelo')} value={formData.model} options={existingModels} onChange={e => setFormData({...formData, model: e.target.value})} onAddOption={handleAddCustomModel} />
                  <SelectableOrCustomInput label={t('Variante (Especificaciones)')} value={formData.variant} options={existingVariants} onChange={e => setFormData({...formData, variant: e.target.value})} onAddOption={(val) => setFormData({...formData, variant: val})} />

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Categoría')}</label>
                    <select className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base appearance-none" value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})}>
                      <option value="Smartphone">{t('Smartphone')}</option>
                      <option value="Tablet">{t('Tablet')}</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Estatus del Producto')}</label>
                    <select className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base appearance-none" value={formData.is_serialized ? 'true' : 'false'} onChange={e => setFormData({...formData, is_serialized: e.target.value === 'true'})}>
                      <option value="true">{t('Serializado')}</option>
                      <option value="false">{t('No serializado')}</option>
                    </select>
                  </div>
                </div>
                
                <div className="space-y-1.5 mt-2">
                  <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Descripción Detallada')}</label>
                  <textarea rows={3} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 px-6 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all resize-none text-base" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} />
                </div>
              </div>

              <div className="col-span-1 md:col-span-2 space-y-5">
                <div><p className="text-[12px] font-black text-emerald-600 uppercase tracking-[0.2em] mb-3">{t('Configuración & Comercial')}</p></div>
                <div className="bg-slate-50 p-6 rounded-[32px] space-y-5 border border-slate-100">
                  <ProductInput label={t('Precio Base ($)')} value={formData.base_value} onChange={e => handleNumericInput('base_value', e.target.value)} />
                  <ProductInput label={t('Tasa IVA (%)')} value={formData.vat_rate} onChange={e => handleNumericInput('vat_rate', e.target.value)} />
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Foto del dispositivo')}</label>
                    <div className="flex gap-2">
                      <input type="text" className="flex-1 min-w-0 bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" value={formData.picture_url || ''} onChange={e => setFormData({...formData, picture_url: e.target.value})} />
                      <label className="bg-blue-600 text-white rounded-xl px-5 flex items-center justify-center gap-2 cursor-pointer hover:bg-blue-700 transition-all font-bold text-sm whitespace-nowrap shrink-0">
                        <Upload size={18} />
                        {t('Subir Foto')}
                        <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
                      </label>
                    </div>
                  </div>
                  {formData.picture_url && (
                    <div className="mt-4 h-56 w-full bg-white p-3 rounded-2xl shadow-sm border border-slate-200 flex items-center justify-center overflow-hidden">
                      <img src={formData.picture_url} alt={t('Vista previa')} className="max-h-full max-w-full object-contain rounded-xl" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            (() => {
              const matchedInventory = inventory.filter(i => {
                const matchModel = matchesProduct(i.model, product?.name || formData.name);
                const invVariant = (i.variant || '').trim().toLowerCase();
                const prodVariant = (formData.variant || '').trim().toLowerCase();
                return matchModel && invVariant === prodVariant;
              });
              
              return (
                <div className="space-y-4">

                  <div className="flex justify-between items-center mb-6">
                    <div>
                      <h4 className="font-black text-slate-800 text-lg">{t('Dispositivos en Inventario')}</h4>
                      <p className="text-slate-500 text-sm">{matchedInventory.length} {t('unidades en stock')}</p>
                    </div>
                    <button onClick={() => { setEditingInventoryItem(null); setNewImei(''); setNewVariant(formData.variant || ''); setImeiError(''); setEnrollMsg(''); setEnroll(emptyEnroll); setIsAddImeiOpen(true); setIsAssignOpen(false); }} className="px-5 py-2.5 bg-blue-600 text-white font-bold text-sm rounded-xl hover:bg-blue-700 shadow-md transition-all flex items-center gap-2">
                      <Plus size={16}/> {t('Agregar IMEI')}
                    </button>
                  </div>
                  <Table cols={['IMEI', 'Modelo Real', 'Trustonic', 'Asignado a', 'Acciones']} rows={matchedInventory} 
                    render={a => (
                      <>
                        <td className="px-6 py-4 font-mono text-sm font-bold text-slate-800">{a.serial_number}</td>
                        <td className="px-6 py-4 text-xs text-slate-500">{`${formData.manufacturer || ''} ${formData.model || ''} ${a.variant || formData.variant || ''}`.replace(/\s+/g, ' ').trim().toUpperCase()}</td>
                        <td className="px-6 py-4">{(() => { const s = trustonicStatusOf(a.serial_number); return <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${s.cls}`}>{s.label}</span>; })()}</td>
                        <td className="px-6 py-4 text-xs text-slate-500">
                          {a.assigned_to_user_id ? users.find(u => u.id === a.assigned_to_user_id)?.username || a.assigned_to_user_id : t('No Asignado')}
                        </td>
                        <td className="px-6 py-4">
                          {isAdminUser && !trustonicStatusOf(a.serial_number).enrolled && (
                            <button
                              onClick={() => { setEditingInventoryItem(a); setNewImei(a.serial_number || ''); setNewVariant(a.variant || ''); setImeiError(''); setEnrollMsg(''); setEnroll({ ...emptyEnroll, on: true }); setIsAddImeiOpen(true); setIsAssignOpen(false); }}
                              className="px-3 py-1.5 mr-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-xl transition-colors font-bold text-xs"
                              title={t('Enrolar en Trustonic')}
                            >
                              <ShieldCheck size={14} className="inline mr-1" />{t('Enrolar')}
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setEditingInventoryItem(a);
                              setNewImei(a.serial_number || '');
                              setNewVariant(a.variant || '');
                              setImeiError('');
                              setIsAddImeiOpen(true);
                              setIsAssignOpen(false);
                            }}
                            className="px-3 py-1.5 bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-600 rounded-xl transition-colors flex items-center gap-1.5 font-bold text-xs"
                            title={t('Editar IMEI')}
                          >
                            <Edit size={14} /> {t('Editar')}
                          </button>
                          <button
                            onClick={() => {
                              setEditingInventoryItem(a);
                              setAssignSellerId(a.assigned_to_user_id || '');
                              setIsAssignOpen(true);
                              setIsAddImeiOpen(false);
                            }}
                            className="px-3 py-1.5 bg-slate-100 hover:bg-emerald-50 text-slate-600 hover:text-emerald-600 rounded-xl transition-colors flex items-center gap-1.5 font-bold text-xs ml-2"
                            title={t('Asignar a Vendedor')}
                          >
                            <Users size={14} /> {t('Asignar')}
                          </button>
                        </td>
                      </>
                    )}
                    renderMobile={a => (
                      <div className="bg-white p-4 rounded-xl border border-slate-100 flex justify-between items-center">
                        <div className="space-y-1">
                          <p className="font-mono text-sm font-bold text-slate-800">{a.serial_number}</p>
                          <p className="text-slate-500 text-[10px]">{`${formData.manufacturer || ''} ${formData.model || ''} ${a.variant || formData.variant || ''}`.replace(/\s+/g, ' ').trim().toUpperCase()}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => {
                              setEditingInventoryItem(a);
                              setNewImei(a.serial_number || '');
                              setNewVariant(a.variant || '');
                              setImeiError('');
                              setIsAddImeiOpen(true);
                              setIsAssignOpen(false);
                            }}
                            className="p-2 bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-600 rounded-xl transition-colors"
                          >
                            <Edit size={14} />
                          </button>
                          <button
                            onClick={() => {
                              setEditingInventoryItem(a);
                              setAssignSellerId(a.assigned_to_user_id || '');
                              setIsAssignOpen(true);
                              setIsAddImeiOpen(false);
                            }}
                            className="p-2 bg-slate-100 hover:bg-emerald-50 text-slate-600 hover:text-emerald-600 rounded-xl transition-colors"
                          >
                            <Users size={14} />
                          </button>
                        </div>
                      </div>
                    )}
                  />

                  {/* MODAL DIALOG PARA AGREGAR / EDITAR IMEI DE DISPOSITIVO */}
                  <AnimatePresence>
                    {isAddImeiOpen && (
                      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
                        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-6 space-y-5 border border-slate-100 max-h-[calc(100dvh-2rem)] overflow-y-auto">
                          <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center">
                                <Smartphone size={20} />
                              </div>
                              <div>
                                <h4 className="font-black text-slate-900 text-lg">
                                  {editingInventoryItem ? t('Editar IMEI') : t('Agregar IMEI')}
                                </h4>
                                <p className="text-xs text-slate-400 font-bold">{product?.name}</p>
                              </div>
                            </div>
                            <button onClick={() => { setIsAddImeiOpen(false); setEditingInventoryItem(null); setNewImei(''); setNewVariant(''); setImeiError(''); }} className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 transition-colors"><X size={18} /></button>
                          </div>

                          <div className="space-y-2">
                            <label className="text-[11px] font-black uppercase tracking-widest text-slate-500 ml-1">{t('Número de IMEI (15 Dígitos)')}</label>
                            <input 
                              type="text"
                              maxLength={18}
                              placeholder={t('Ej. 358694091234567')}
                              value={newImei}
                              onChange={(e) => {
                                const val = e.target.value.replace(/[^a-zA-Z0-9-]/g, '');
                                setNewImei(val);
                                if (val && val.length < 14) setImeiError('El IMEI debe tener al menos 14 o 15 caracteres');
                                else setImeiError('');
                              }}
                              className="w-full bg-slate-50 border-2 border-slate-200 rounded-2xl py-3.5 px-5 font-mono font-bold text-slate-800 outline-none focus:border-blue-600 transition-all text-base tracking-wider"
                            />
                            {imeiError && (
                              <p className="text-xs text-red-500 font-bold ml-1 flex items-center gap-1">
                                <AlertCircle size={14} /> {imeiError}
                              </p>
                            )}
                          </div>

                          <div className="space-y-2">
                            <label className="text-[11px] font-black uppercase tracking-widest text-slate-500 ml-1">{t('Variante / Capacidad / Color')}</label>
                            <input 
                              type="text"
                              placeholder={t('Ej. 128GB Azul')}
                              value={newVariant}
                              onChange={(e) => setNewVariant(e.target.value)}
                              className="w-full bg-slate-50 border-2 border-slate-200 rounded-2xl py-3.5 px-5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all text-base"
                            />
                          </div>

                          {isAdminUser && (!editingInventoryItem || !trustonicStatusOf(editingInventoryItem.serial_number).enrolled) && (
                            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-3">
                              <label className="flex items-center justify-between cursor-pointer">
                                <span className="text-[11px] font-black uppercase tracking-widest text-indigo-700">{t('Enrolar en Trustonic')}</span>
                                <input type="checkbox" checked={enroll.on} onChange={e => setEnroll({ ...enroll, on: e.target.checked })} className="w-5 h-5 accent-indigo-600" />
                              </label>
                              {enroll.on && (
                                <div className="grid grid-cols-2 gap-3 text-xs font-bold text-slate-600">
                                  <label>{t('Tipo de ID')}
                                    <select value={enroll.idType} onChange={e => setEnroll({ ...enroll, idType: e.target.value })} className="w-full mt-1 bg-white border border-slate-200 rounded-xl p-2"><option value="imei">{t('IMEI')}</option><option value="serialNo">{t('N° de serie')}</option></select>
                                  </label>
                                  <label>{t('Dispositivo')}
                                    <select value={enroll.deviceType} onChange={e => setEnroll({ ...enroll, deviceType: e.target.value })} className="w-full mt-1 bg-white border border-slate-200 rounded-xl p-2"><option value="smartphone">{t('Smartphone')}</option><option value="tablet">{t('Tablet')}</option></select>
                                  </label>
                                  <label className="col-span-2">{t('IMEI 2 (opcional)')}
                                    <input value={enroll.imei2} onChange={e => setEnroll({ ...enroll, imei2: e.target.value.replace(/[^0-9]/g, '') })} className="w-full mt-1 bg-white border border-slate-200 rounded-xl p-2 font-mono" />
                                  </label>
                                  <label className="col-span-2">{t('Servicio')}
                                    <select value={enroll.service} onChange={e => setEnroll({ ...enroll, service: e.target.value })} className="w-full mt-1 bg-white border border-slate-200 rounded-xl p-2"><option value="financing">{t('Financiamiento de dispositivo')}</option><option value="inventory">{t('Solo inventario')}</option></select>
                                  </label>
                                  {enroll.service === 'financing' && (
                                    <label>{t('Modalidad')}
                                      <select value={enroll.paymentMethod} onChange={e => setEnroll({ ...enroll, paymentMethod: e.target.value })} className="w-full mt-1 bg-white border border-slate-200 rounded-xl p-2"><option value="prepaid">{t('Prepago')}</option><option value="postpaid">{t('Pospago')}</option></select>
                                    </label>
                                  )}
                                  {enroll.service === 'financing' && enroll.paymentMethod === 'prepaid' && (
                                    <div className="flex gap-2">
                                      <label className="flex-1">{t('Recarga (1-1095)')}
                                        <input type="number" min="1" max="1095" value={enroll.reloadTime} onChange={e => setEnroll({ ...enroll, reloadTime: e.target.value })} className="w-full mt-1 bg-white border border-slate-200 rounded-xl p-2" />
                                      </label>
                                      <label className="flex-1">{t('Unidad')}
                                        <select value={enroll.reloadTimeUnit} onChange={e => setEnroll({ ...enroll, reloadTimeUnit: e.target.value })} className="w-full mt-1 bg-white border border-slate-200 rounded-xl p-2"><option value="hour">{t('Horas')}</option><option value="day">{t('Días')}</option><option value="week">{t('Semanas')}</option><option value="month">{t('Meses')}</option><option value="year">{t('Años')}</option></select>
                                      </label>
                                    </div>
                                  )}
                                </div>
                              )}
                              {enrollMsg && <p className="text-xs font-bold text-amber-600">{enrollMsg}</p>}
                            </div>
                          )}

                          {/* Botones fijos al fondo para que siempre sean visibles en pantallas bajas */}
                          <div className="sticky -bottom-6 -mx-6 -mb-6 px-6 pb-6 pt-3 bg-white border-t border-slate-100 flex justify-end gap-3">
                            <button 
                              onClick={() => { setIsAddImeiOpen(false); setEditingInventoryItem(null); setNewImei(''); setNewVariant(''); setImeiError(''); }} 
                              className="px-5 py-3 rounded-xl font-black uppercase tracking-widest text-[11px] text-slate-400 hover:text-slate-600 transition-all"
                            >
                              {t('Cancelar')}
                            </button>
                            <button 
                              disabled={!newImei || newImei.trim().length < 5 || isSubmittingImei}
                              onClick={async () => {
                                const trimmed = newImei.trim();
                                if (trimmed.length < 5) {
                                  setImeiError('Ingresa un IMEI válido');
                                  return;
                                }
                                const enrollErr = validateEnroll(trimmed);
                                if (enrollErr) { setImeiError(enrollErr); return; }
                                const dup = inventory.find(i => String(i.serial_number || '').trim() === trimmed
                                  && (!editingInventoryItem || String(i.id) !== String(editingInventoryItem.id)));
                                if (dup) { setImeiError(`El IMEI ${trimmed} ya está registrado en el inventario${dup.model ? ` (${dup.model})` : ''}.`); return; }
                                setIsSubmittingImei(true);
                                try {
                                  if (editingInventoryItem) {
                                    await onEditInventory(editingInventoryItem, trimmed, newVariant.trim());
                                  } else {
                                    const productName = (product?.name || formData.name || '').trim();
                                    if (!productName) throw new Error('Primero captura el nombre del producto en la pestaña General.');
                                    await onAddInventory(productName, trimmed, newVariant.trim());
                                  }
                                  if (enroll.on) {
                                    try {
                                      await doEnroll(trimmed, formData.manufacturer, `${formData.model || ''} ${newVariant.trim()}`.trim());
                                      await refreshData();
                                    } catch (enErr) {
                                      setImeiError(`IMEI guardado, pero el enrolamiento falló: ${enErr.message}`);
                                      return;
                                    }
                                  }
                                  setIsAddImeiOpen(false);
                                  setEditingInventoryItem(null);
                                  setNewImei('');
                                  setNewVariant('');
                                  setImeiError('');
                                } catch (err) {
                                  setImeiError(err.message || 'Error al guardar IMEI');
                                } finally {
                                  setIsSubmittingImei(false);
                                }
                              }}
                              className="px-7 py-3 bg-blue-600 text-white rounded-xl font-black uppercase tracking-widest text-[11px] shadow-lg shadow-blue-600/30 hover:bg-blue-700 disabled:opacity-50 transition-all"
                            >
                              {isSubmittingImei ? t('Guardando...') : (editingInventoryItem ? t('Actualizar IMEI') : t('Guardar IMEI'))}
                            </button>
                          </div>
                        </motion.div>
                      </div>
                    )}
                  </AnimatePresence>

                  {/* MODAL DIALOG PARA ASIGNAR IMEI A VENDEDOR */}
                  <AnimatePresence>
                    {isAssignOpen && editingInventoryItem && (
                      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setIsAssignOpen(false)} />
                        <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="relative bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl space-y-4">
                          <h4 className="font-black text-slate-800">{t('Asignar Inventario')}</h4>
                          <p className="text-xs text-slate-500 font-mono">{editingInventoryItem.serial_number}</p>
                          <div className="space-y-1.5 pt-2">
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Vendedor / Agente')}</label>
                            <select 
                              className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-4 font-bold text-slate-800 focus:border-emerald-600 outline-none transition-all"
                              value={assignSellerId}
                              onChange={e => setAssignSellerId(e.target.value)}
                            >
                              <option value="">{t('-- Quitar Asignación --')}</option>
                              {(() => {
                                const targetStore = activeScope?.orgName === 'Tienda Central' ? null : (activeScope?.orgId || session?.storeId);
                                const getDescendantIds = (nodeId, struct) => {
                                  let ids = [nodeId];
                                  const children = struct.filter(n => n.parent_id == nodeId);
                                  for (const child of children) {
                                    ids = ids.concat(getDescendantIds(child.id, struct));
                                  }
                                  return ids;
                                };
                                const allowedOrgIds = targetStore ? getDescendantIds(targetStore, structure) : null;
                                const availableAgents = [...new Map(users.filter(u => 
                                  (u.global_role === 'agent' || u.global_role === 'agente' || u.global_role === 'seller' || u.scope_role === 'STAFF') &&
                                  (!targetStore || u.store_id == targetStore || (allowedOrgIds && allowedOrgIds.includes(u.org_id)))
                                ).map(u => [u.id, u])).values()];
                                return availableAgents.map(u => (
                                  <option key={u.id} value={u.id}>{u.contact_name || u.username} ({u.global_role || u.scope_role})</option>
                                ));
                              })()}
                            </select>
                          </div>
                          <div className="pt-2 flex justify-end gap-3">
                            <button onClick={() => setIsAssignOpen(false)} className="px-5 py-3 rounded-xl font-bold uppercase text-[11px] text-slate-400">{t('Cancelar')}</button>
                            <button 
                            onClick={async () => {
                              console.log('--- FRONTEND ASSIGN CLICKED ---', {
                                url: `${API}/backoffice/inventory/assign`,
                                payload: {
                                  tenantId: session.tenantId,
                                  storeId: session.storeId,
                                  sellerId: assignSellerId || null,
                                  inventoryIds: [editingInventoryItem.id]
                                }
                              });
                              try {
                                if (!assignSellerId) {
                                  await api.post(`/backoffice/inventory/unassign`, {
                                    tenantId: session.tenantId,
                                    storeId: session.storeId,
                                    inventoryIds: [editingInventoryItem.id]
                                  });
                                } else {
                                  await api.post(`/backoffice/inventory/assign`, {
                                    tenantId: session.tenantId,
                                    storeId: session.storeId,
                                    sellerId: assignSellerId,
                                    inventoryIds: [editingInventoryItem.id]
                                  });
                                }
                                console.log('--- FRONTEND ASSIGN SUCCESS ---');
                                setIsAssignOpen(false);
                                setEditingInventoryItem(null);
                                if (refreshData) refreshData();
                              } catch (e) {
                                console.error('--- FRONTEND ASSIGN ERROR ---', e);
                                alert('Error asignando: ' + e.message);
                              }
                            }}
                              className="px-7 py-3 bg-emerald-600 text-white rounded-xl font-black uppercase tracking-widest text-[11px] shadow-lg shadow-emerald-600/30 hover:bg-emerald-700"
                            >{t('Guardar')}</button>
                          </div>
                        </motion.div>
                      </div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })()
          )}
        </div>
        <div className="p-5 md:p-8 bg-slate-50 border-t border-slate-100 flex gap-4">
          <button onClick={onClose} className="px-10 py-4 rounded-2xl font-black uppercase tracking-widest text-[12px] text-slate-400 hover:text-slate-600 transition-all">{t('Cerrar')}</button>
          {activeTab === 'general' && (
            <><div className="flex-1" /><button onClick={handleSave} className="px-14 bg-blue-600 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-[12px] shadow-xl shadow-blue-600/30 hover:scale-[1.02] active:scale-95 transition-all">{product ? t('Guardar Cambios') : t('Crear Producto Maestro')}</button></>
          )}
        </div>
      </motion.div>
    </div>
  );
};
