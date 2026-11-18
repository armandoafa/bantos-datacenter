import React, { useState, useEffect, useCallback, useRef } from 'react';
import SignaturePad from 'signature_pad';
import { useTranslation } from 'react-i18next';
import { setLanguage } from './i18n';
import {
  LayoutDashboard, Users, FileText, Box, Clock, CreditCard,
  Tag, Mail, Smartphone, Settings2, ShieldCheck, Search,
  LogOut, RefreshCw, TrendingUp, DollarSign, Plus, Package,
  ChevronDown, ChevronRight, Database, Building2, Globe, MapPin, Store, Edit, X, Trash2,
  BookOpen, Zap, CheckSquare, MessageSquare, ListTodo, ClipboardCheck,
  Upload, PenTool, Send, AlertCircle, Printer, Activity, Menu, Calendar,
  FileSpreadsheet, Check, Eye, EyeOff, MoreVertical, Lock, Unlock, Ban, CheckCircle2, Bell, KeyRound, ShieldAlert,
  Camera, Copy, QrCode, ExternalLink, ArrowRightLeft, RotateCcw, ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import SupportAgent from './SupportAgent';
import MessagingSetup from './MessagingSetup';
import ConfigSetup from './ConfigSetup';
import { generateContractHTML, generateVoucherHTML } from './utils/pdf-templates.js';

import i18n from './i18n';
const t = (k, o) => i18n.t(k, o);

if (typeof window !== 'undefined') {
  if (window.location.search.includes('3ds=done')) {
    window.opener?.postMessage('DYNAMICORE_3DS_DONE', '*');
    window.close();
  } else if (window.location.search.includes('3ds=cancel')) {
    window.opener?.postMessage('DYNAMICORE_3DS_CANCEL', '*');
    window.close();
  }
}

const loadXLSXLib = () => {
  return new Promise((resolve, reject) => {
    if (window.XLSX) return resolve(window.XLSX);
    const existingScript = document.getElementById('xlsx-cdn-script');
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(window.XLSX));
      existingScript.addEventListener('error', (e) => reject(e));
      return;
    }
    const script = document.createElement('script');
    script.id = 'xlsx-cdn-script';
    script.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
    script.onload = () => resolve(window.XLSX);
    script.onerror = (err) => reject(new Error('No se pudo cargar la librería de lectura de Excel desde CDN.'));
    document.head.appendChild(script);
  });
};

class ViewErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error("View Error:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 bg-red-50 border border-red-100 rounded-3xl text-red-600 space-y-3 text-center my-6">
          <h3 className="text-lg font-bold">{t('Ocurrió un error al cargar este módulo')}</h3>
          <p className="text-xs font-mono bg-white p-3 rounded-xl border border-red-200">{String(this.state.error)}</p>
          <button onClick={() => this.setState({ hasError: false })} className="px-6 py-2.5 bg-red-600 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-md hover:bg-red-700">{t('Reintentar')}</button>
        </div>
      );
    }
    return this.props.children;
  }
}

const API = import.meta.env.VITE_API_URL || (window.location.hostname === 'localhost' ? 'http://localhost:4000/api' : '/datacenter-api');

// --- Componentes Compartidos ---
const Badge = ({ status }) => {
  const s = (status || '').toUpperCase();
  const ok = ['ACTIVE', 'SIGNED', 'PAID', 'READY', 'ENABLED', 'VALIDATED', 'FIRMADO'].includes(s);
  const pending = ['PENDING', 'PENDIENTE', 'LOCKED'].includes(s);
  const rejected = ['REJECTED', 'NO APROBADO', 'CANCELLED'].includes(s);

  let label = status;
  if (s === 'LOCKED') label = 'PENDIENTE';
  
  let colorClass = 'bg-blue-100 text-blue-700';
  if (ok) colorClass = 'bg-emerald-100 text-emerald-700';
  if (pending) colorClass = 'bg-amber-100 text-amber-700';
  if (rejected) colorClass = 'bg-red-100 text-red-700';

  return (
    <span className={`px-3 py-1.5 rounded-full text-[11px] font-black uppercase tracking-widest ${colorClass}`}>
      {label}
    </span>
  );
};

const Table = ({ cols, rows, render, renderMobile, renderDetail, isExpanded, onToggleRow }) => (
  <>
    <div className={`bg-white rounded-[32px] overflow-hidden border border-slate-100 shadow-sm ${renderMobile ? 'hidden md:block' : ''}`}>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[15px] font-bold text-slate-800 whitespace-nowrap min-w-max">
          <thead className="bg-slate-50 border-b border-slate-100 text-[12px] font-black uppercase tracking-widest text-slate-400">
            <tr>{cols.map(c => <th key={c} className="px-8 py-6">{t(c)}</th>)}</tr>
          </thead>
          <tbody>
            {rows.length === 0
              ? <tr><td colSpan={cols.length} className="px-8 py-16 text-center text-slate-300 font-black uppercase tracking-widest text-[12px]">{t('Sin datos — Ejecuta la Sincronización')}</td></tr>
              : rows.map((row, i) => {
                  const open = renderDetail && isExpanded && isExpanded(row);
                  return (
                    <React.Fragment key={i}>
                      <tr
                        className={`border-b border-slate-50 hover:bg-slate-50 transition-all ${renderDetail ? 'cursor-pointer' : ''} ${open ? 'bg-slate-50' : ''}`}
                        onClick={renderDetail && onToggleRow ? (e) => { if (e.target.closest('button, a')) return; onToggleRow(row); } : undefined}
                      >{render(row)}</tr>
                      {open && (
                        <tr className="border-b border-blue-100 bg-blue-50/40">
                          <td colSpan={cols.length} className="px-8 py-6 whitespace-normal">{renderDetail(row)}</td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
            }
          </tbody>
        </table>
      </div>
    </div>
    {renderMobile && (
      <div className="md:hidden space-y-4 pb-8">
        {rows.length === 0
          ? <div className="p-5 md:p-8 text-center bg-white rounded-2xl border border-slate-100 text-slate-300 font-black uppercase tracking-widest text-[12px]">{t('Sin datos')}</div>
          : rows.map((row, i) => <div key={i}>{renderMobile(row)}</div>)
        }
      </div>
    )}
  </>
);

const PageHeader = ({ title, subtitle, action }) => (
  <div className="flex justify-between items-end mb-10">
    <div>
      <h2 className="text-4xl font-black text-slate-900 tracking-tighter">{title}</h2>
      {subtitle && <p className="text-slate-400 font-medium mt-1">{subtitle}</p>}
    </div>
    {action}
  </div>
);

const matchesProduct = (invModel, prodName) => {
  if (!invModel || !prodName) return false;
  const iM = invModel.toLowerCase();
  const pN = prodName.toLowerCase();
  if (iM === pN) return true;
  if (iM.includes(pN) || pN.includes(iM)) return true;
  
  const extractWords = (str) => str.replace(/[^a-z0-9]/g, ' ').split(/\s+/).filter(w => w.length > 2);
  const iMWords = extractWords(iM);
  const pNWords = extractWords(pN);
  
  const intersection = iMWords.filter(w => pNWords.includes(w));
  return intersection.length >= 2 && intersection.some(w => /\d/.test(w));
};

const ProductInput = ({ label, value, type = 'text', onChange, readOnly }) => (
  <div className="space-y-1.5">
    <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{label}</label>
    <input type={type} className={`w-full ${readOnly ? 'bg-slate-100/50 cursor-not-allowed text-slate-500' : 'bg-slate-50'} border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base`} value={value !== undefined && value !== null ? value : ''} onChange={onChange} readOnly={readOnly} />
  </div>
);

const SelectableOrCustomInput = ({ label, value, options = [], onChange, placeholder = '', onAddOption }) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectOption = (opt) => {
    onChange({ target: { value: opt } });
    setIsOpen(false);
  };

  const handleAddOption = () => {
    if (onAddOption) {
      onAddOption(value);
      setIsOpen(false);
    }
  };

  const allOptions = Array.from(new Set(options.filter(Boolean)));
  const isCustomValue = value && !allOptions.includes(value);

  return (
    <div className="space-y-1.5 relative" ref={containerRef}>
      <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{label}</label>
      <div className="relative">
        <input 
          type="text" 
          placeholder={placeholder || `Seleccionar o escribir ${label.toLowerCase()}...`}
          className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 pl-5 pr-10 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" 
          value={value !== undefined && value !== null ? value : ''} 
          onChange={(e) => {
            onChange(e);
            setIsOpen(true);
          }} 
          onFocus={() => setIsOpen(true)}
        />
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
        >
          <ChevronDown size={18} className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {isOpen && (
        <div className="absolute z-50 left-0 right-0 top-full mt-1 bg-white border-2 border-slate-100 rounded-2xl shadow-xl max-h-52 overflow-y-auto py-2">
          {onAddOption && (
            <div className="border-b border-slate-100 mb-1 pb-1">
              <div
                onClick={() => {
                  if (value && !allOptions.includes(value)) {
                    handleAddOption();
                  } else {
                    const newVal = window.prompt(`Ingrese el nombre para el nuevo ${label}:`);
                    if (newVal && newVal.trim()) {
                      onAddOption(newVal.trim());
                      setIsOpen(false);
                    }
                  }
                }}
                className="px-5 py-2.5 font-bold text-sm cursor-pointer hover:bg-blue-50 text-blue-600 transition-colors flex items-center gap-2"
              >
                <Plus size={16} />
                <span>{value && !allOptions.includes(value) ? `Registrar "${value}"` : `Añadir nuevo...`}</span>
              </div>
            </div>
          )}
          {allOptions.length > 0 ? (
            allOptions.map((opt, idx) => (
              <div
                key={idx}
                onClick={() => handleSelectOption(opt)}
                className={`px-5 py-2.5 font-bold text-sm cursor-pointer hover:bg-blue-50 hover:text-blue-600 transition-colors flex items-center justify-between ${value === opt ? 'bg-blue-50 text-blue-600' : 'text-slate-700'}`}
              >
                <span>{opt}</span>
                {value === opt && <Check size={16} className="text-blue-600" />}
              </div>
            ))
          ) : (
            <div className="px-5 py-3 text-xs text-slate-400 font-bold">
              {value ? `Escribe o usa el botón superior para registrar "${value}" como nuevo ${label.toLowerCase()}` : `No hay ${label.toLowerCase()}s guardados previamente.`}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const cleanHistoryList = (list) => {
  const cleanList = Array.from(new Set(list.filter(Boolean).map(x => typeof x === 'string' ? x.trim() : x)));
  return cleanList.filter(item => {
    // Filtrar caracteres parciales escritos tecla a tecla (ej: "Color N", "Color Ne", "Color Neg")
    const isMidWordPartial = cleanList.some(other => {
      if (other === item || !other.startsWith(item)) return false;
      const remainder = other.slice(item.length);
      return !remainder.startsWith(' ');
    });
    return !isMidWordPartial;
  });
};

const saveToCatalogHistory = (key, val) => {
  if (!val || typeof val !== 'string' || !val.trim()) return;
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    const cleaned = val.trim();
    if (!list.includes(cleaned)) {
      list.push(cleaned);
      localStorage.setItem(key, JSON.stringify(cleanHistoryList(list)));
    }
  } catch (e) {}
};

const getCatalogHistory = (key, initialItems = []) => {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '[]');
    const combined = cleanHistoryList([...saved, ...initialItems]);
    return combined.sort();
  } catch (e) {
    return cleanHistoryList(initialItems).sort();
  }
};

// --- MODAL DE PRODUCTO ---
const ProductModal = ({ isOpen, onClose, product, onSave, session, inventory = [], products = [], users = [], structure = [], onAddInventory, onEditInventory, refreshData, activeScope, trustonicDevices = [] }) => {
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
      const r = await axios.post(`${API}/backoffice/trustonic/enroll`, body, { headers: { 'X-Actor-Username': session?.username || '' } });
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
    fetch(`${API}/backoffice/manufacturers?tenantId=${tenantId}`)
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) setDynamicManufacturers(data);
      })
      .catch(console.error);
  }, [session?.tenant_id]);

  // 1. Opciones de Fabricante (Marca) dinámicas
  const existingManufacturers = dynamicManufacturers;

  const handleAddCustomManufacturer = async (newManufacturerName) => {
    try {
      const res = await fetch(`${API}/backoffice/manufacturers?tenantId=${session.tenant_id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ manufacturer: newManufacturerName })
      });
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
      fetch(`${API}/backoffice/models/${encodeURIComponent(formData.manufacturer)}?tenantId=${tenantId}`)
        .then(r => r.json())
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
      const res = await fetch(`${API}/backoffice/models?tenantId=${session.tenant_id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ manufacturer: formData.manufacturer, model: newModelName })
      });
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
    const file = e.target.files[0];
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    try {
      const res = await axios.post(`${API}/backoffice/upload`, form, { headers: { 'Content-Type': 'multipart/form-data' }});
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
                    <div className="mt-4 flex justify-center">
                      <div className="bg-white p-3 rounded-2xl shadow-sm border border-slate-200 inline-block">
                        <img src={formData.picture_url} alt={t('Vista previa')} className="max-h-48 rounded-xl object-contain" />
                      </div>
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
                        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-6 space-y-5 border border-slate-100">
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

                          <div className="pt-2 flex justify-end gap-3">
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
                                  await axios.post(`${API}/backoffice/inventory/unassign`, {
                                    tenantId: session.tenantId,
                                    storeId: session.storeId,
                                    inventoryIds: [editingInventoryItem.id]
                                  });
                                } else {
                                  await axios.post(`${API}/backoffice/inventory/assign`, {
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

// --- MODAL DE TÉRMINOS ---
const TermModal = ({ isOpen, onClose, term, onSave, globalSettings, tenantId }) => {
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
                {['Contado', 'Crédito'].map(t => <option key={t} value={t}>{t}</option>)}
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
                    {[12, 18].map(t => <option key={t} value={t}>{t} {t('meses')}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Frecuencia (Días)')}</label>
                  <select className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base appearance-none" value={formData.frequency_days || defaultFrequency} onChange={e => setFormData({...formData, frequency_days: parseInt(e.target.value)})}>
                    {frequencyOptions.map(t => <option key={t} value={t}>{t} {t('días')}</option>)}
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
                {['Active', 'Inactive'].map(t => <option key={t} value={t}>{t}</option>)}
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

// --- MODAL DE COLECCIÓN DE DATOS ---
const DataCollectionModal = ({ isOpen, onClose, collection, onSave }) => {
  const [formData, setFormData] = useState({
    name: '', category: 'onboarding', questions: [], ...collection
  });
  useEffect(() => {
    if (collection) setFormData({ ...collection, questions: collection.questions_json || [] });
    else setFormData({ name: '', category: 'onboarding', questions: [] });
  }, [collection]);
  if (!isOpen) return null;

  const addQuestion = () => setFormData({...formData, questions: [...formData.questions, { id: `q${Date.now()}`, text: '', type: 'text', required: false }]});
  const updateQuestion = (idx, q) => {
    const next = [...formData.questions];
    next[idx] = q;
    setFormData({...formData, questions: next});
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-0 md:p-6">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-white w-full h-full md:h-auto md:max-w-4xl rounded-none md:rounded-[40px] shadow-2xl overflow-hidden flex flex-col max-h-[100dvh] md:max-h-[90vh]">
        <div className="p-5 md:p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-emerald-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-emerald-600/20"><ClipboardCheck size={24} /></div>
            <div>
              <h3 className="text-xl font-black text-slate-900 tracking-tighter">{collection ? t('Editar Flujo') : t('Nuevo Flujo de Datos')}</h3>
              <p className="text-slate-400 text-[12px] font-bold uppercase tracking-widest mt-0.5">{t('Configuración de Captura Dinámica')}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-3 hover:bg-white rounded-2xl transition-all text-slate-400"><LogOut size={20} /></button>
        </div>
        
        <div className="p-5 md:p-8 overflow-y-auto space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Nombre del Formulario')}</label>
              <input className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Categoría / Tipo')}</label>
              <select className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base appearance-none" value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})}>
                <option value="onboarding">{t('Onboarding')}</option>
                <option value="standalone">{t('Standalone')}</option>
                <option value="client-linked">{t('Client-linked')}</option>
              </select>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <p className="text-[12px] font-black text-slate-400 uppercase tracking-[0.2em]">{t('Estructura de Preguntas (')}{formData.questions.length})</p>
              <button onClick={addQuestion} className="flex items-center gap-2 text-blue-600 text-[12px] font-black uppercase tracking-widest hover:bg-blue-50 px-3 py-2 rounded-lg transition-all"><Plus size={14} /> {t('Añadir Campo')}</button>
            </div>
            
            <div className="space-y-3">
              {formData.questions.map((q, i) => (
                <div key={q.id} className="p-5 bg-slate-50 rounded-2xl border border-slate-100 flex gap-4 items-center">
                  <div className="flex-1 space-y-1">
                    <input placeholder={t('Texto de la pregunta')} className="w-full bg-transparent font-bold text-slate-800 outline-none text-base" value={q.text} onChange={e => updateQuestion(i, {...q, text: e.target.value})} />
                  </div>
                  <select className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-sm font-bold text-slate-600 outline-none" value={q.type} onChange={e => updateQuestion(i, {...q, type: e.target.value})}>
                    <option value="text">{t('Texto')}</option>
                    <option value="number">{t('Número')}</option>
                    <option value="date">{t('Fecha')}</option>
                    <option value="select">{t('Selección')}</option>
                  </select>
                  <button onClick={() => setFormData({...formData, questions: formData.questions.filter((_, idx) => idx !== i)})} className="p-2 text-slate-300 hover:text-red-500 transition-all"><LogOut size={16} /></button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="p-5 md:p-8 bg-slate-50 border-t border-slate-100 flex gap-4">
          <button onClick={onClose} className="px-10 py-4 rounded-2xl font-black uppercase tracking-widest text-[12px] text-slate-400 hover:text-slate-600 transition-all">{t('Cancelar')}</button>
          <div className="flex-1" /><button onClick={() => onSave(formData)} className="px-14 bg-emerald-600 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-[12px] shadow-xl shadow-emerald-600/30 hover:scale-[1.02] active:scale-95 transition-all">{collection ? t('Guardar Cambios') : t('Crear Flujo de Datos')}</button>
        </div>
      </motion.div>
    </div>
  );
};

// --- VISTAS ---
const LangSwitch = ({ className = '' }) => {
  const { i18n: i18nInst } = useTranslation();
  const cur = i18nInst.language === 'en' ? 'en' : 'es';
  return (
    <div id="lang-switch" role="group" aria-label={t('Language')} className={`inline-flex items-center bg-slate-100 rounded-full p-1 text-[11px] font-black tracking-widest ${className}`}>
      {['es', 'en'].map(l => (
        <button key={l} id={`lang-${l}`} type="button" aria-pressed={cur === l} onClick={() => setLanguage(l)}
          className={`px-3 py-1.5 rounded-full transition-all ${cur === l ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-slate-700'}`}>{l.toUpperCase()}</button>
      ))}
    </div>
  );
};

const DashboardView = ({ summary, session, data, setView, onNewSale, onNewPayment }) => {
  const { t } = useTranslation();
  const isManager = (session?.scope_role || '').toUpperCase() === 'MANAGER' || session?.role === 'manager';
  const isSeller = (session?.scope_role || '').toUpperCase() === 'STAFF' || session?.role === 'agent' || session?.role === 'seller' || session?.role === 'assistant';
  const isDirector = !isManager && !isSeller;

  // Cálculos rápidos
  const today = new Date().toISOString().split('T')[0];
  
  const myContractsToday = data?.contracts?.filter(c => c.created_at && c.created_at.startsWith(today)) || [];
  const pendingContracts = data?.contracts?.filter(c => (c.status || '').toLowerCase() === 'pending') || [];
  const signedContracts = data?.contracts?.filter(c => (c.status || '').toLowerCase() === 'signed') || [];
  
  const todaySales = myContractsToday.reduce((sum, c) => sum + Number(c.total_value || 0), 0);
  
  // Filter for manager if needed
  const managerStoreId = session?.storeId || session?.store_id || session?.scope?.orgId || session?.org_id;
  const dashboardClients = (isManager && !isDirector && managerStoreId) 
    ? data?.clients?.filter(c => String(c.store_id || c.org_id) === String(managerStoreId) || !c.store_id) 
    : data?.clients;
  const dashboardContracts = (isManager && !isDirector && managerStoreId) 
    ? data?.contracts?.filter(c => String(c.store_id) === String(managerStoreId)) 
    : data?.contracts;
  const dashboardInventory = (isManager && !isDirector && managerStoreId) 
    ? data?.inventory?.filter(c => String(c.store_id) === String(managerStoreId)) 
    : data?.inventory;

  // Para Manager: Inventario bloqueado o bajo, etc.
  const inventoryAvailable = (dashboardInventory || data?.inventory)?.filter(i => (i.status || '').toLowerCase() === 'available').length || 0;
  
  if (isSeller) {
    return (
      <div className="space-y-10">
        <div className="flex justify-between items-end mb-10">
          <div>
            <h2 className="text-4xl font-black text-slate-900 tracking-tighter">{t('Mi Dashboard')}</h2>
            <p className="text-slate-400 font-medium mt-1">{t('Resumen de ventas y metas diarias')}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-8 rounded-[32px] shadow-xl shadow-blue-600/20 flex flex-col gap-8 bg-gradient-to-br from-blue-600 to-indigo-800 text-white">
            <DollarSign size={28} className="text-white opacity-60" />
            <div>
              <p className="text-[12px] font-black uppercase tracking-widest mb-1 text-white opacity-70">{t('Ventas de Hoy')}</p>
              <p className="text-3xl font-black tracking-tighter text-white">${todaySales.toLocaleString()}</p>
            </div>
          </div>
          
          <div className="p-8 rounded-[32px] shadow-sm border border-slate-100/50 flex flex-col gap-8 bg-white">
            <Clock size={28} className="text-amber-500 opacity-50" />
            <div>
              <p className="text-[12px] font-black uppercase tracking-widest mb-1 text-slate-400">{t('Pendientes de Firma')}</p>
              <p className="text-3xl font-black tracking-tighter text-slate-800">{pendingContracts.length}</p>
            </div>
          </div>

          <div className="p-8 rounded-[32px] shadow-sm border border-slate-100/50 flex flex-col gap-8 bg-white">
            <FileText size={28} className="text-emerald-500 opacity-50" />
            <div>
              <p className="text-[12px] font-black uppercase tracking-widest mb-1 text-slate-400">{t('Contratos Firmados')}</p>
              <p className="text-3xl font-black tracking-tighter text-slate-800">{signedContracts.length}</p>
            </div>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
          <button onClick={onNewSale} className="p-6 bg-blue-50 text-blue-700 rounded-3xl font-bold flex items-center justify-between border border-blue-100 hover:bg-blue-600 hover:text-white transition-all group">
            <span className="text-lg">{t('Crear nueva Venta')}</span>
            <FileText size={24} className="group-hover:scale-110 transition-transform" />
          </button>
          
          <button onClick={onNewPayment} className="p-6 bg-emerald-50 text-emerald-700 rounded-3xl font-bold flex items-center justify-between border border-emerald-100 hover:bg-emerald-500 hover:text-white transition-all group">
            <span className="text-lg">{t('Registrar un pago')}</span>
            <DollarSign size={24} className="group-hover:scale-110 transition-transform" />
          </button>
        </div>
      </div>
    );
  }

  if (isManager) {
    return (
      <div className="space-y-10">
        <div className="flex justify-between items-end mb-10">
          <div>
            <h2 className="text-4xl font-black text-slate-900 tracking-tighter">{t('Dashboard Gerencial')}</h2>
            <p className="text-slate-400 font-medium mt-1">{t('Supervisión de sucursal y equipo de ventas')}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="p-8 rounded-[32px] shadow-xl shadow-indigo-600/20 flex flex-col gap-8 bg-gradient-to-br from-indigo-600 to-purple-800 text-white">
            <TrendingUp size={28} className="text-white opacity-60" />
            <div>
              <p className="text-[12px] font-black uppercase tracking-widest mb-1 text-white opacity-70">{t('Recaudación (Sucursal)')}</p>
              <p className="text-3xl font-black tracking-tighter text-white">${Number(summary.totalPaid || 0).toLocaleString()}</p>
            </div>
          </div>
          
          <div className="p-8 rounded-[32px] shadow-sm border border-slate-100/50 flex flex-col gap-8 bg-white">
            <Users size={28} className="text-blue-500 opacity-50" />
            <div>
              <p className="text-[12px] font-black uppercase tracking-widest mb-1 text-slate-400">{t('Clientes Totales')}</p>
              <p className="text-3xl font-black tracking-tighter text-slate-800">{dashboardClients?.length || 0}</p>
            </div>
          </div>

          <div className="p-8 rounded-[32px] shadow-sm border border-slate-100/50 flex flex-col gap-8 bg-white">
            <FileText size={28} className="text-emerald-500 opacity-50" />
            <div>
              <p className="text-[12px] font-black uppercase tracking-widest mb-1 text-slate-400">{t('Contratos Activos')}</p>
              <p className="text-3xl font-black tracking-tighter text-slate-800">{dashboardContracts?.length || 0}</p>
            </div>
          </div>
          
          <div className="p-8 rounded-[32px] shadow-sm border border-slate-100/50 flex flex-col gap-8 bg-white">
            <Tag size={28} className="text-amber-500 opacity-50" />
            <div>
              <p className="text-[12px] font-black uppercase tracking-widest mb-1 text-slate-400">{t('Inventario Disponible')}</p>
              <p className="text-3xl font-black tracking-tighter text-slate-800">{inventoryAvailable}</p>
            </div>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
          <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100/50">
             <h3 className="text-lg font-black text-slate-800 mb-4 flex items-center gap-2"><Calendar size={20} className="text-slate-400"/> {t('Resumen de Vendedores')}</h3>
             <p className="text-slate-500 text-sm">{t('Gestiona el rendimiento de tu equipo. Revisa la tabla de usuarios para detalles de ventas por agente.')}</p>
             <button onClick={() => setView('manage-users')} className="mt-4 text-blue-600 font-bold text-sm hover:underline">{t('Ver Equipo')}</button>
          </div>
          
          <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100/50">
             <h3 className="text-lg font-black text-slate-800 mb-4 flex items-center gap-2"><AlertCircle size={20} className="text-slate-400"/> {t('Alertas de Tienda')}</h3>
             <p className="text-slate-500 text-sm">{t('Contratos pendientes o problemas de inventario aparecerán aquí.')}</p>
             <div className="mt-4 flex gap-2 flex-wrap">
                 {pendingContracts.length > 0 && <span className="px-3 py-1 bg-amber-50 text-amber-700 text-xs font-bold rounded-full">{pendingContracts.length} {t('Contratos pendientes')}</span>}
                 {inventoryAvailable < 5 && <span className="px-3 py-1 bg-rose-50 text-rose-700 text-xs font-bold rounded-full">{t('Stock bajo (')}{inventoryAvailable})</span>}
             </div>
          </div>
        </div>
      </div>
    );
  }

  // Fallback (Director / Admin global)
  return (
    <div className="space-y-10">
      <div className="flex justify-between items-end mb-10">
        <div>
          <h2 className="text-4xl font-black text-slate-900 tracking-tighter">{t('Dashboard General')}</h2>
          <p className="text-slate-400 font-medium mt-1">{t('Inteligencia operativa macro (Tenant)')}</p>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {[
          { label: t('Recaudación Total'), value: `$${Number(summary.totalPaid || 0).toLocaleString()}`, icon: DollarSign, bg: 'from-blue-600 to-indigo-800', white: true },
          { label: t('Clientes Activos'), value: summary.totalClients || 0, icon: Users, bg: 'bg-white' },
          { label: t('Contratos'), value: summary.totalContracts || 0, icon: FileText, bg: 'bg-white' },
          { label: t('Productos'), value: summary.totalProducts || 0, icon: Tag, bg: 'bg-white' },
        ].map(({ label, value, icon: Icon, bg, white }) => (
          <div key={label} className={`p-8 rounded-[32px] shadow-sm border border-slate-100/50 flex flex-col gap-8 ${white ? `bg-gradient-to-br ${bg} text-white border-0 shadow-xl shadow-blue-600/20` : bg}`}>
            <Icon size={28} className={white ? 'text-white opacity-60' : 'text-blue-600 opacity-50'} />
            <div>
              <p className={`text-[12px] font-black uppercase tracking-widest mb-1 ${white ? 'text-white opacity-70' : 'text-slate-400'}`}>{label}</p>
              <p className={`text-3xl font-black tracking-tighter ${white ? 'text-white' : 'text-slate-800'}`}>{value}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const ClientsView = ({ clients = [], contracts = [], payments = [], onEdit, onCreate, session, refreshData }) => {
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    walletStatus: '',
    entity: ''
  });
  const [quickFilter, setQuickFilter] = useState('all');

  const safeClients = Array.isArray(clients) ? clients : [];

  const handleDelete = async (c) => {
    if (!confirm(`¿Estás seguro de que deseas eliminar al cliente "${c.name}"? Esta acción no se puede deshacer.`)) return;
    const tenantId = session?.tenantId || session?.tenant_id || localStorage.getItem('tenantId');
    try {
      await axios.delete(`${API}/backoffice/clients/${c.upya_id || c.id}?tenantId=${tenantId}`);
      if (refreshData) refreshData();
    } catch (err) {
      alert('Error al eliminar cliente: ' + (err.response?.data?.error || err.message));
    }
  };

  const counts = {
    total: safeClients.length,
    signed: safeClients.filter(c => (c.status || '').toLowerCase() === 'signed').length,
    approved: safeClients.filter(c => (c.status || '').toLowerCase() === 'approved').length,
    pending: safeClients.filter(c => (c.status || '').toLowerCase() === 'pending').length,
    rejected: safeClients.filter(c => (c.status || '').toLowerCase() === 'rejected').length,
    withWallet: safeClients.filter(c => Boolean(c.clabe)).length,
  };

  const filtered = safeClients.filter(c => {
    if (!c) return false;

    // Quick filter tab
    if (['signed', 'approved', 'pending', 'rejected'].includes(quickFilter) && (c.status || '').toLowerCase() !== quickFilter) return false;
    if (quickFilter === 'withWallet' && !c.clabe) return false;

    // Advanced search filters
    const searchLow = filters.search.toLowerCase();
    const nameMatch = !filters.search || (
      (c.name || '').toLowerCase().includes(searchLow) ||
      (c.first_name || '').toLowerCase().includes(searchLow) ||
      (c.last_name || '').toLowerCase().includes(searchLow) ||
      (c.email || '').toLowerCase().includes(searchLow) ||
      (c.phone || '').toLowerCase().includes(searchLow) ||
      (c.upya_id || '').toLowerCase().includes(searchLow) ||
      (c.client_number || '').toLowerCase().includes(searchLow) ||
      (c.clabe || '').toLowerCase().includes(searchLow)
    );

    const statusMatch = !filters.status || (c.status || '').toLowerCase() === filters.status.toLowerCase();
    const walletMatch = !filters.walletStatus || (
      filters.walletStatus === 'withWallet' ? Boolean(c.clabe) :
      filters.walletStatus === 'withoutWallet' ? !c.clabe : true
    );
    const entityMatch = !filters.entity || (c.entity || '').toLowerCase().includes(filters.entity.toLowerCase());

    return nameMatch && statusMatch && walletMatch && entityMatch;
  });

  return (
    <div className="space-y-8">
      <PageHeader 
        title={t('Clientes')} 
        subtitle={`${filtered.length} identidades registradas`} 
        action={
          <button 
            onClick={onCreate}
            className="flex items-center gap-3 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-600/20 transition-all active:scale-95"
          >
            <Plus size={16} /> {t('Nuevo Cliente')}
          </button>
        }
      />

      {/* Quick Filter Tabs matching Upya */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => { setQuickFilter('all'); setFilters({ ...filters, status: '', walletStatus: '' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'all' ? 'bg-slate-900 text-white shadow-lg shadow-slate-900/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Todos los Clientes')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>{counts.total}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('signed'); setFilters({ ...filters, status: 'signed' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'signed' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Signed')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'signed' ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-700'}`}>{counts.signed}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('approved'); setFilters({ ...filters, status: 'approved' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'approved' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Approved')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'approved' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700'}`}>{counts.approved}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('pending'); setFilters({ ...filters, status: 'pending' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'pending' ? 'bg-amber-500 text-white shadow-lg shadow-amber-500/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Pending')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'pending' ? 'bg-white/20 text-white' : 'bg-amber-50 text-amber-700'}`}>{counts.pending}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('rejected'); setFilters({ ...filters, status: 'rejected' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'rejected' ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Rejected')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'rejected' ? 'bg-white/20 text-white' : 'bg-rose-50 text-rose-700'}`}>{counts.rejected}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('withWallet'); setFilters({ ...filters, walletStatus: 'withWallet' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'withWallet' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Con Wallet STP')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'withWallet' ? 'bg-white/20 text-white' : 'bg-indigo-50 text-indigo-700'}`}>{counts.withWallet}</span>
        </button>
      </div>

      {/* Advanced Filter Bar Grid */}
      <div className="bg-white p-5 rounded-[28px] border border-slate-100 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
        <div className="flex flex-col gap-1.5 md:col-span-2">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Búsqueda por Nombre / ID / Email / Teléfono / CLABE')}</label>
          <div className="relative">
            <input 
              type="text" 
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all" 
              placeholder={t('Buscar cliente...')} 
              value={filters.search} 
              onChange={e => setFilters({...filters, search: e.target.value})} 
            />
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Estado Wallet')}</label>
          <select 
            className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
            value={filters.walletStatus} 
            onChange={e => setFilters({...filters, walletStatus: e.target.value})}
          >
            <option value="">{t('Todos los Estados Wallet')}</option>
            <option value="withWallet">{t('Con Wallet STP (CLABE)')}</option>
            <option value="withoutWallet">{t('Sin Wallet')}</option>
          </select>
        </div>

        <div>
          <button 
            onClick={() => { setQuickFilter('all'); setFilters({ search: '', status: '', walletStatus: '', entity: '' }); }}
            className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2"
          >
            <RefreshCw size={14} /> {t('Limpiar Filtros')}
          </button>
        </div>
      </div>

      <Table 
        cols={['Nº Cliente', 'Cliente / Nombre', 'Entidad', 'Agente', 'Creado por', 'Contacto (Email/Tel)', 'CLABE STP', 'Estado', 'Acciones']} 
        rows={filtered} 
        render={c => (
          <>
            <td className="px-8 py-5 font-mono text-blue-600 font-bold text-sm">{c.client_number || c.upya_id}</td>
            <td className="px-8 py-5">
              <p className="font-bold text-slate-800">{c.name}</p>
              {c.external_id && <p className="text-[10px] font-mono text-slate-400 uppercase">{t('Ext:')} {c.external_id}</p>}
            </td>
            <td className="px-8 py-5 text-slate-700 font-bold text-xs">{c.entity || '—'}</td>
            <td className="px-8 py-5 text-slate-500 font-medium text-xs">{c.agent || '—'}</td>
            <td className="px-8 py-5 text-slate-700 font-medium text-xs">{c.creator_name || '—'}</td>
            <td className="px-8 py-5 text-slate-500 text-xs">
              <p className="font-semibold text-slate-700">{c.email || '—'}</p>
              {c.phone && <p className="font-mono text-slate-400 text-[11px]">{c.phone}</p>}
            </td>
            <td className="px-8 py-5">
              {c.clabe ? (
                <span className="font-mono text-emerald-600 font-bold bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-100">{c.clabe}</span>
              ) : (
                <span className="text-slate-300 italic text-xs">{t('Sin wallet')}</span>
              )}
            </td>
            <td className="px-8 py-5"><Badge status={c.status || 'Active'} /></td>
            <td className="px-8 py-5 text-right">
              {(() => {
                const clientUpyaId = String(c.upya_id || '');
                const clientIdStr = String(c.id || '');
                const clientNum = String(c.client_number || '');

                const hasContracts = (contracts || []).some(ct => 
                  (ct.client_id && (String(ct.client_id) === clientUpyaId || String(ct.client_id) === clientIdStr)) ||
                  (clientNum && ct.client_number && String(ct.client_number) === clientNum)
                );

                const hasPayments = (payments || []).some(p => 
                  (p.client_id && (String(p.client_id) === clientUpyaId || String(p.client_id) === clientIdStr))
                );

                const canDelete = !hasContracts && !hasPayments;

                return (
                  <div className="flex items-center justify-end gap-1">
                    <button 
                      onClick={() => onEdit(c)} 
                      className="p-2 rounded-xl hover:bg-blue-50 text-slate-400 hover:text-blue-600 transition-all font-bold text-xs"
                      title={t('Editar cliente y Wallet')}
                    >
                      <Settings2 size={18} />
                    </button>
                    {canDelete ? (
                      <button 
                        onClick={() => handleDelete(c)}
                        className="p-2 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-all font-bold text-xs"
                        title={t('Eliminar cliente')}
                      >
                        <Trash2 size={18} />
                      </button>
                    ) : (
                      <button 
                        disabled
                        className="p-2 rounded-xl text-slate-200 cursor-not-allowed font-bold text-xs"
                        title={t('No se puede eliminar: tiene contratos o pagos registrados')}
                      >
                        <Trash2 size={18} />
                      </button>
                    )}
                  </div>
                );
              })()}
            </td>
          </>
        )} 
      />
    </div>
  );
};

const ClientModal = ({ isOpen, onClose, client, onSave, onGenerateWallet, orgStructure = [] }) => {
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

const CONTRACT_STATUSES = {
  SIGNED: ['SIGNED', 'FIRMADO', 'ENABLED'],
  APPROVED: ['APPROVED', 'APROBADO', 'ENABLED'],
  PENDING: ['PENDING', 'PENDIENTE', 'LOCKED'],
  REJECTED: ['REJECTED', 'NO APROBADO', 'CANCELLED']
};

const NextPayBadge = ({ c }) => {
  const st = c.next_payment_status;
  if (st === 'paid') return <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-500 text-[11px] font-black uppercase tracking-widest">{t('Liquidado')}</span>;
  if (!c.next_payment_date) return <span className="text-slate-300 font-bold">—</span>;
  const date = new Date(c.next_payment_date + 'T00:00:00').toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
  const styles = {
    ok: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    due_soon: 'bg-amber-50 text-amber-700 border-amber-200',
    overdue: 'bg-red-50 text-red-700 border-red-200',
  };
  const note = st === 'overdue' ? `Vencido ${c.days_overdue} d` : st === 'due_soon' ? 'Por vencer' : 'Al día';
  return (
    <div className="space-y-1">
      <p className="text-[12px] font-black text-slate-800">{date}</p>
      <span className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-black uppercase tracking-widest ${styles[st] || styles.ok}`}>{note}</span>
    </div>
  );
};

const ContractsView = ({ contracts = [], onNew, onEdit, onSign, onSettle, session }) => {
  const [filters, setFilters] = useState({
    search: '',
    status: 'all',
    product: '',
    plan: ''
  });
  const [quickFilter, setQuickFilter] = useState('all');
  const [expandedId, setExpandedId] = useState(null);
  const rowKey = (c) => c.id || c.upya_id;
  const fmtMoney = (v) => `$${Number(v || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}`;
  const fmtDate = (v) => v ? new Date(v).toLocaleDateString('es-MX') : '—';
  const DetailItem = ({ label, value }) => (
    <div>
      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</p>
      <p className="text-sm font-bold text-blue-600 mt-0.5 break-all">{value || '—'}</p>
    </div>
  );


  const safeContracts = Array.isArray(contracts) ? contracts : [];

  const uniqueProducts = [...new Set(safeContracts.map(c => c.product_name || c.device).filter(Boolean))].sort();

  const counts = {
    total: safeContracts.length,
    signed: safeContracts.filter(c => CONTRACT_STATUSES.SIGNED.includes((c.status || '').toUpperCase())).length,
    approved: safeContracts.filter(c => CONTRACT_STATUSES.APPROVED.includes((c.status || '').toUpperCase())).length,
    pending: safeContracts.filter(c => CONTRACT_STATUSES.PENDING.includes((c.status || '').toUpperCase())).length,
    rejected: safeContracts.filter(c => CONTRACT_STATUSES.REJECTED.includes((c.status || '').toUpperCase())).length,
  };

  const filtered = safeContracts.filter(c => {
    if (!c) return false;
    const s = (c.status || '').toUpperCase();

    // Quick tab filter
    if (quickFilter === 'signed' && !CONTRACT_STATUSES.SIGNED.includes(s)) return false;
    if (quickFilter === 'approved' && !CONTRACT_STATUSES.APPROVED.includes(s)) return false;
    if (quickFilter === 'pending' && !CONTRACT_STATUSES.PENDING.includes(s)) return false;
    if (quickFilter === 'rejected' && !CONTRACT_STATUSES.REJECTED.includes(s)) return false;

    // Advanced search filters
    const searchLow = filters.search.toLowerCase();
    const searchMatch = !filters.search || (
      (c.contract_number || '').toLowerCase().includes(searchLow) ||
      (c.client_name || '').toLowerCase().includes(searchLow) ||
      (c.upya_id || '').toLowerCase().includes(searchLow)
    );

    const statusMatch = filters.status === 'all' || 
      (filters.status === 'signed' && CONTRACT_STATUSES.SIGNED.includes(s)) ||
      (filters.status === 'approved' && CONTRACT_STATUSES.APPROVED.includes(s)) ||
      (filters.status === 'pending' && CONTRACT_STATUSES.PENDING.includes(s)) ||
      (filters.status === 'rejected' && CONTRACT_STATUSES.REJECTED.includes(s));

    const productMatch = !filters.product || (c.product_name || c.device || '').toLowerCase() === filters.product.toLowerCase();

    return searchMatch && statusMatch && productMatch;
  });

  return (
    <div className="space-y-8">
      <PageHeader 
        title={t('Contratos')} 
        subtitle={`${filtered.length} deals registrados`} 
      />

      {/* Quick Filter Tabs */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => { setQuickFilter('all'); setFilters({ ...filters, status: 'all' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'all' ? 'bg-slate-900 text-white shadow-lg shadow-slate-900/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Todos los Contratos')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>{counts.total}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('signed'); setFilters({ ...filters, status: 'signed' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'signed' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Firmados')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'signed' ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-700'}`}>{counts.signed}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('approved'); setFilters({ ...filters, status: 'approved' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'approved' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Aprobados')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'approved' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700'}`}>{counts.approved}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('pending'); setFilters({ ...filters, status: 'pending' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'pending' ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Pendientes')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'pending' ? 'bg-white/20 text-white' : 'bg-amber-50 text-amber-700'}`}>{counts.pending}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('rejected'); setFilters({ ...filters, status: 'rejected' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'rejected' ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('No Aprobados')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'rejected' ? 'bg-white/20 text-white' : 'bg-rose-50 text-rose-700'}`}>{counts.rejected}</span>
        </button>
      </div>

      {/* Advanced Filter Bar Grid */}
      <div className="bg-white p-5 rounded-[28px] border border-slate-100 shadow-sm grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
        <div className="flex flex-col gap-1.5 md:col-span-2">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Búsqueda por Contrato / Cliente')}</label>
          <div className="relative">
            <input 
              type="text" 
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all" 
              placeholder={t('Buscar por contrato o cliente...')} 
              value={filters.search} 
              onChange={e => setFilters({...filters, search: e.target.value})} 
            />
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Estado de Contrato')}</label>
          <select 
            className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
            value={filters.status} 
            onChange={e => setFilters({...filters, status: e.target.value})}
          >
            <option value="all">{t('Todos los estados')}</option>
            <option value="signed">{t('Firmados')}</option>
            <option value="approved">{t('Aprobados')}</option>
            <option value="pending">{t('Pendientes')}</option>
            <option value="rejected">{t('No Aprobados')}</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Producto')}</label>
          <select 
            className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
            value={filters.product} 
            onChange={e => setFilters({...filters, product: e.target.value})}
          >
            <option value="">{t('Todos los productos')}</option>
            {uniqueProducts.map(p => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>

        <div>
          <button 
            onClick={() => { setQuickFilter('all'); setFilters({ search: '', status: 'all', product: '', plan: '' }); }}
            className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2"
          >
            <RefreshCw size={14} /> {t('Limpiar Filtros')}
          </button>
        </div>
      </div>

      <Table 
        cols={['Contrato', 'Cliente', 'Producto', 'Plan', 'Creado por', 'Progreso', 'Próximo pago', 'Estado', 'Acciones']} 
        rows={filtered} 
        isExpanded={c => expandedId === rowKey(c)}
        onToggleRow={c => setExpandedId(expandedId === rowKey(c) ? null : rowKey(c))}
        renderDetail={c => (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            <DetailItem label={t('Contrato')} value={c.contract_number || c.upya_id} />
            <DetailItem label={t('Cliente')} value={c.client_name} />
            <DetailItem label={t('No. Cliente')} value={c.client_number} />
            <DetailItem label={t('Tipo de identificación')} value={c.id_type} />
            <DetailItem label={t('Número de documento')} value={c.document_number || c.client_external_id} />
            <DetailItem label={t('Correo')} value={c.email} />
            <DetailItem label={t('Producto')} value={c.product_name} />
            <DetailItem label={t('Plan')} value={c.deal_name} />
            <DetailItem label={t('Próximo pago')} value={c.next_payment_date ? fmtDate(c.next_payment_date + 'T00:00:00') : (c.next_payment_status === 'paid' ? 'Liquidado' : '')} />
            <DetailItem label={t('Fecha de inicio del contrato')} value={c.registration_date ? fmtDate(c.registration_date + 'T00:00:00') : ''} />
            <DetailItem label={t('Fecha de vencimiento del contrato')} value={c.contract_end_date ? fmtDate(c.contract_end_date + 'T00:00:00') : ''} />
            <DetailItem label={t('Núm. de pago')} value={c.next_installment_number ? `Pago ${c.next_installment_number}${c.installments_total ? ` de ${c.installments_total}` : ''} (${c.installments_covered || 0} cubiertos)` : (c.next_payment_status === 'paid' ? 'Liquidado' : '')} />
            <DetailItem label={t('Monto de la quincena')} value={c.repayment_amount ? fmtMoney(c.repayment_amount) : ''} />
            <DetailItem label={t('Estatus del celular')} value={(() => { const s = String(c.device_status || '').toLowerCase(); if (!s) return c.imei ? 'Sin datos en Trustonic' : 'Sin IMEI'; if (s.includes('bloq') || s.includes('lock')) return 'Bloqueado'; if (s.includes('activ')) return 'Activo'; return c.device_status; })()} />
            <DetailItem label={t('Frecuencia / Cuota')} value={c.repayment_frequency ? `${c.repayment_frequency} días · ${fmtMoney(c.repayment_amount)}` : ''} />
            <DetailItem label={t('IMEI')} value={c.imei} />
            <DetailItem label={t('Estado')} value={c.status} />
            <DetailItem label={t('Valor total')} value={fmtMoney(c.total_value)} />
            <DetailItem label={t('Pagado')} value={fmtMoney(c.paid_value)} />
            <DetailItem label={t('Saldo')} value={fmtMoney(Number(c.total_value || 0) - Number(c.paid_value || 0))} />
            <DetailItem label={t('Creado por')} value={c.creator_name} />
            <DetailItem label={t('Última sincronización')} value={fmtDate(c.synced_at)} />
          </div>
        )}
        render={c => (
          <>
            <td className="px-8 py-5">
              <p className="font-black text-slate-900 tracking-tight">{c.contract_number || c.upya_id}</p>
              <p className="text-[12px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">ID: {c.id || c.upya_id || '—'}</p>
            </td>
            <td className="px-8 py-5">
              <p className="font-bold text-slate-800">{c.client_name || '—'}</p>
              <p className="text-[12px] text-blue-600 font-black uppercase tracking-widest mt-0.5">{c.client_number || 'S/N'}</p>
            </td>
            <td className="px-8 py-5">
              <p className="font-black text-slate-900 text-sm">{c.product_name || 'N/A'}</p>
            </td>
            <td className="px-8 py-5">
              <p className="text-[11px] text-slate-500 font-bold">{c.deal_name || t('Plan Estándar')}</p>
            </td>
            <td className="px-8 py-5">
              <p className="text-[11px] text-slate-700 font-bold">{c.creator_name || '—'}</p>
            </td>
            <td className="px-8 py-5 w-48">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[12px] font-black text-slate-400 uppercase tracking-widest">
                  <span>{t('Pago: $')}{Number(c.paid_value || 0).toLocaleString()}</span>
                  <span>{Math.round((Number(c.paid_value || 0) / Number(c.total_value || 1)) * 100)}%</span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-600 rounded-full transition-all duration-700" style={{ width: `${(Number(c.paid_value || 0) / Number(c.total_value || 1)) * 100}%` }} />
                </div>
              </div>
            </td>
            <td className="px-8 py-5">
              <NextPayBadge c={c} />
            </td>
            <td className="px-8 py-5">
              <Badge status={c.status} />
            </td>
            <td className="px-8 py-5 flex items-center gap-2">
              <button 
                onClick={() => onEdit(c)} 
                className="p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-all"
                title={t('Editar contrato')}
              >
                <Settings2 size={16} />
              </button>
              <button 
                onClick={() => onSettle && onSettle(c)}
                className="px-2.5 py-1 bg-amber-50 text-amber-700 rounded-lg font-bold text-[11px] hover:bg-amber-600 hover:text-white transition-all border border-amber-200"
                title={t('Finiquitar / Liquidar Crédito Anticipadamente')}
              >
                {t('Finiquitar')}
              </button>
              {(CONTRACT_STATUSES.SIGNED.includes((c.status || '').toUpperCase()) || c.signature_image || c.signature_data) && (
                <a 
                  href={c.contract_number && c.contract_number.endsWith('.pdf') ? `https://bantos.cloud/signed-contracts/${c.contract_number}` : `/datacenter-api/backoffice/contracts/${c.upya_id}/pdf?tenantId=${session?.tenantId}`} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="p-2 rounded-lg hover:bg-emerald-50 text-emerald-500 hover:text-emerald-700 transition-all"
                  title={t('Ver documento firmado')}
                >
                  <FileText size={16} />
                </a>
              )}
              
              {!CONTRACT_STATUSES.SIGNED.includes((c.status || '').toUpperCase()) && !c.signature_image && !c.signature_data && (
                <button 
                  onClick={() => onSign(c)}
                  className="px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg font-black text-[11px] uppercase tracking-widest hover:bg-blue-600 hover:text-white transition-all border border-blue-100"
                >
                  {t('Firmar')}
                </button>
              )}
            </td>
          </>
        )}
        renderMobile={c => (
          <div className="bg-white p-6 rounded-2xl border border-slate-100 space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <p className="font-black text-slate-900 tracking-tight">{c.contract_number || c.upya_id}</p>
                <p className="text-[12px] text-slate-400 font-bold uppercase tracking-widest">{c.client_name || '—'}</p>
              </div>
              <Badge status={c.status} />
            </div>
            <div className="pt-4 border-t border-slate-50 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-slate-400 font-bold">{t('Producto:')}</span>
                <span className="font-black text-slate-800">{c.product_name || 'N/A'}</span>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-black text-slate-400 uppercase tracking-widest">
                  <span>{t('Pago: $')}{Number(c.paid_value || 0).toLocaleString()}</span>
                  <span>{Math.round((Number(c.paid_value || 0) / Number(c.total_value || 1)) * 100)}%</span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-600 rounded-full" style={{ width: `${(Number(c.paid_value || 0) / Number(c.total_value || 1)) * 100}%` }} />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button onClick={() => onEdit(c)} className="p-2.5 rounded-lg bg-slate-50 text-slate-400 hover:text-slate-600"><Settings2 size={16} /></button>
                {(CONTRACT_STATUSES.SIGNED.includes((c.status || '').toUpperCase()) || c.signature_image || c.signature_data) && (
                  <a href={c.contract_number && c.contract_number.endsWith('.pdf') ? `https://bantos.cloud/signed-contracts/${c.contract_number}` : `/datacenter-api/backoffice/contracts/${c.upya_id}/pdf?tenantId=${session?.tenantId}`} target="_blank" rel="noopener noreferrer" className="p-2.5 rounded-lg bg-emerald-50 text-emerald-500 hover:bg-emerald-100 transition-all" title={t('Ver documento firmado')}><FileText size={16} /></a>
                )}
                {!CONTRACT_STATUSES.SIGNED.includes((c.status || '').toUpperCase()) && !c.signature_image && !c.signature_data && (
                  <button onClick={() => onSign(c)} className="px-4 py-2 bg-blue-50 text-blue-600 rounded-lg font-black text-[11px] uppercase tracking-widest border border-blue-100">{t('Firmar')}</button>
                )}
              </div>
            </div>
          </div>
        )}
      />
    </div>
  );
};

const ContractModal = ({ isOpen, onClose, onSave, contract, clients = [], products = [], inventory = [], paymentPlans = [], tenantId, onOpenPayment, payments = [] }) => {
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

const SignatureModal = ({ isOpen, onClose, contract, onSave }) => {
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



const ACCEPTED_STATUSES = ['PAID', 'VALIDATED', 'ACCEPTED', 'ACEPTADO', 'PAGADO', 'VALIDADO'];
const FAILED_STATUSES = ['FAILED', 'FALLADO', 'REJECTED', 'CANCELED', 'RECHAZADO', 'CANCELADO', 'REVERSED'];
const UNASSIGNED_STATUSES = ['UNASSIGNED', 'NO ASIGNADO', 'PENDING_ASSIGNMENT', 'PENDIENTE', 'UNASSIGNED_PAYMENT'];
const FINAL_STATUSES = [...ACCEPTED_STATUSES]; // Solo los aceptados son finales/bloqueados ahora

const normalizeMethod = (method) => {
  if (!method) return 'Transferencia';
  const upper = method.toUpperCase();
  if (upper.includes('TARJETA') || upper.includes('CREDIT') || upper.includes('DEBIT')) return 'Tarjeta Crédito';
  if (upper === 'CASH') return 'Efectivo';
  if (upper === 'TRANSFER') return 'Transferencia';
  if (upper === 'CHEQUE') return 'Cheque';
  if (['Transferencia', 'Tarjeta Crédito', 'Tarjeta Débito', 'Efectivo', 'Cheque', 'CLABE'].includes(method)) return method;
  return 'Transferencia';
};

const PaymentsView = ({ payments = [], onEdit, onCreate, session }) => {
  const [filters, setFilters] = useState({
    search: '',
    status: 'all',
    method: ''
  });
  const [quickFilter, setQuickFilter] = useState('all');
  const [expandedId, setExpandedId] = useState(null);
  const rowKey = (p) => p.id || p.upya_id;
  const fmtMoney = (v) => `$${Number(v || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}`;
  const fmtDay = (v) => { if (!v) return '—'; const s = String(v); const d = new Date(s.endsWith('Z') ? s.slice(0, -1) : s); return isNaN(d) ? '—' : d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }); };
  const fmtDateTime = (v) => { if (!v) return '—'; const s = String(v); const d = new Date(s.endsWith('Z') ? s.slice(0, -1) : s); return isNaN(d) ? '—' : d.toLocaleString('es-MX', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  const DetailItem = ({ label, value }) => (
    <div>
      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</p>
      <p className="text-sm font-bold text-blue-600 mt-0.5 break-all">{value || '—'}</p>
    </div>
  );

  const safePayments = Array.isArray(payments) ? payments : [];

  const uniqueMethods = [...new Set(safePayments.map(p => normalizeMethod(p.payment_method || p.method)))].sort();

  const counts = {
    total: safePayments.length,
    accepted: safePayments.filter(p => ACCEPTED_STATUSES.includes((p.status || '').toUpperCase())).length,
    unassigned: safePayments.filter(p => UNASSIGNED_STATUSES.includes((p.status || '').toUpperCase())).length,
    failed: safePayments.filter(p => FAILED_STATUSES.includes((p.status || '').toUpperCase())).length,
  };

  const filtered = safePayments.filter(p => {
    if (!p) return false;
    const s = (p.status || '').toUpperCase();

    // Quick tab filter
    if (quickFilter === 'accepted' && !ACCEPTED_STATUSES.includes(s)) return false;
    if (quickFilter === 'unassigned' && !UNASSIGNED_STATUSES.includes(s)) return false;
    if (quickFilter === 'failed' && !FAILED_STATUSES.includes(s)) return false;

    // Advanced search filters
    const searchLow = filters.search.toLowerCase();
    const searchMatch = !filters.search || (
      (p.client_name || '').toLowerCase().includes(searchLow) ||
      (p.contract_id || '').toLowerCase().includes(searchLow) ||
      (p.id || '').toString().toLowerCase().includes(searchLow) ||
      (p.reference || '').toLowerCase().includes(searchLow)
    );

    const statusMatch = filters.status === 'all' || 
      (filters.status === 'accepted' && ACCEPTED_STATUSES.includes(s)) ||
      (filters.status === 'unassigned' && UNASSIGNED_STATUSES.includes(s)) ||
      (filters.status === 'failed' && FAILED_STATUSES.includes(s));

    const methodMatch = !filters.method || normalizeMethod(p.payment_method || p.method).toLowerCase() === filters.method.toLowerCase();

    return searchMatch && statusMatch && methodMatch;
  });

  return (
    <div className="space-y-8">
      <PageHeader 
        title={t('Pagos')} 
        subtitle={`${filtered.length} transacciones registradas`} 
        action={
          <button 
            onClick={onCreate} 
            className="flex items-center gap-3 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-600/20 transition-all active:scale-95"
          >
            <Plus size={16} /> {t('Nuevo Pago')}
          </button>
        }
      />

      {/* Quick Filter Tabs */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => { setQuickFilter('all'); setFilters({ ...filters, status: 'all' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'all' ? 'bg-slate-900 text-white shadow-lg shadow-slate-900/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Todos los Pagos')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>{counts.total}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('accepted'); setFilters({ ...filters, status: 'accepted' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'accepted' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Aceptados')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'accepted' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700'}`}>{counts.accepted}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('unassigned'); setFilters({ ...filters, status: 'unassigned' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'unassigned' ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('No Asignados')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'unassigned' ? 'bg-white/20 text-white' : 'bg-amber-50 text-amber-700'}`}>{counts.unassigned}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('failed'); setFilters({ ...filters, status: 'failed' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'failed' ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Fallados')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'failed' ? 'bg-white/20 text-white' : 'bg-rose-50 text-rose-700'}`}>{counts.failed}</span>
        </button>
      </div>

      {/* Advanced Filter Bar Grid */}
      <div className="bg-white p-5 rounded-[28px] border border-slate-100 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
        <div className="flex flex-col gap-1.5 md:col-span-2">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Búsqueda por Cliente / Contrato / ID')}</label>
          <div className="relative">
            <input 
              type="text" 
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all" 
              placeholder={t('Buscar pago...')} 
              value={filters.search} 
              onChange={e => setFilters({...filters, search: e.target.value})} 
            />
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Estado de Pago')}</label>
          <select 
            className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
            value={filters.status} 
            onChange={e => setFilters({...filters, status: e.target.value})}
          >
            <option value="all">{t('Todos los estados')}</option>
            <option value="accepted">{t('Aceptados')}</option>
            <option value="unassigned">{t('No Asignados')}</option>
            <option value="failed">{t('Fallados')}</option>
          </select>
        </div>

        <div>
          <button 
            onClick={() => { setQuickFilter('all'); setFilters({ search: '', status: 'all', method: '' }); }}
            className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2"
          >
            <RefreshCw size={14} /> {t('Limpiar Filtros')}
          </button>
        </div>
      </div>

      <Table 
        cols={['Fecha', 'Contrato', 'Cliente', 'Monto', 'Método', 'Registrado por', 'Estado', 'Acciones']} 
        rows={filtered} 
        isExpanded={p => expandedId === rowKey(p)}
        onToggleRow={p => setExpandedId(expandedId === rowKey(p) ? null : rowKey(p))}
        renderDetail={p => (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            <DetailItem label={t('ID de pago')} value={p.upya_id || p.id} />
            <DetailItem label={t('ID de transacción')} value={p.transaction_id} />
            <DetailItem label={t('Fecha y hora')} value={fmtDateTime(p.payment_date)} />
            <DetailItem label={t('Número de pago')} value={p.payment_number == null ? '' : (p.payment_number === 0 ? `Enganche / abono previo (0${p.payment_total ? `/${p.payment_total}` : ''})` : `${p.payment_number}${p.payment_total ? `/${p.payment_total}` : ''}`)} />
            <DetailItem label={t('Monto')} value={fmtMoney(p.amount)} />
            <DetailItem label={t('Método')} value={normalizeMethod(p.payment_method || p.method)} />
            <DetailItem label={t('Estado')} value={p.status} />
            <DetailItem label={t('Tipo')} value={p.is_settlement == 1 ? 'Finiquito' : (p.is_recurring == 1 ? 'Automático (recurrente)' : 'Pago normal')} />
            <DetailItem label={t('Descuento')} value={Number(p.discount_amount || 0) > 0 ? fmtMoney(p.discount_amount) : ''} />
            <DetailItem label={t('Contrato')} value={p.contract_id} />
            <DetailItem label={t('Cliente')} value={p.client_name} />
            <DetailItem label={t('No. Cliente')} value={p.client_number} />
            <DetailItem label={t('Correo')} value={p.email} />
            <DetailItem label={t('Producto')} value={p.product_name} />
            <DetailItem label={t('Plan')} value={p.contract_deal_name} />
            <DetailItem label={t('IMEI')} value={p.contract_imei} />
            <DetailItem label={t('Estado del contrato')} value={p.contract_status} />
            <DetailItem label={t('Valor total del contrato')} value={p.contract_total_value != null ? fmtMoney(p.contract_total_value) : ''} />
            <DetailItem label={t('Pagado del contrato')} value={p.contract_paid_value != null ? fmtMoney(p.contract_paid_value) : ''} />
            <DetailItem label={t('Saldo')} value={p.contract_total_value != null ? fmtMoney(Number(p.contract_total_value || 0) - Number(p.contract_paid_value || 0)) : ''} />
            <DetailItem label={t('Cuota / Frecuencia')} value={p.repayment_amount ? `${fmtMoney(p.repayment_amount)} · ${p.repayment_frequency || 15} días` : ''} />
            <DetailItem label={t('Próximo pago del contrato')} value={p.contract_next_payment_date ? fmtDay(p.contract_next_payment_date) : ''} />
            <DetailItem label={t('Registrado por')} value={p.creator_name} />
          </div>
        )}
        render={p => (
          <>
            <td className="px-8 py-5">
              <p className="font-bold text-slate-800">{p.payment_date ? new Date(p.payment_date.endsWith('Z') ? p.payment_date.slice(0, -1) : p.payment_date).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</p>
              <p className="text-[12px] text-slate-400 font-medium">{p.payment_date ? new Date(p.payment_date.endsWith('Z') ? p.payment_date.slice(0, -1) : p.payment_date).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }) : ''}</p>
            </td>
            <td className="px-8 py-5">
              <span className="text-[11px] bg-slate-100 text-slate-600 px-2 py-1 rounded-lg font-black tracking-wider uppercase border border-slate-200">{p.contract_id || '—'}</span>
            </td>
            <td className="px-8 py-5">
              <p className="font-black text-slate-900 leading-tight">{p.client_name || '—'}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[11px] bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded font-black tracking-widest uppercase">{p.client_number || 'S/N'}</span>
                {p.product_name && <span className="text-[12px] text-slate-400 font-bold">{p.product_name}</span>}
              </div>
            </td>
            <td className="px-8 py-5 font-black text-slate-900">${Number(p.amount || 0).toLocaleString()}</td>
            <td className="px-8 py-5">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-lg w-max">
                  <CreditCard size={14} className="text-slate-400" />
                  <span className="text-slate-600 text-xs font-bold">{normalizeMethod(p.payment_method || p.method)}</span>
                </div>
                {(p.is_recurring == 1 || normalizeMethod(p.payment_method || p.method) === 'Tarjeta Automática') && (
                  <div className="flex items-center gap-1 bg-purple-50 text-purple-600 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest w-max mt-0.5 border border-purple-100">
                    <RefreshCw size={10} /> {t('Automático')}
                  </div>
                )}
              </div>
            </td>
            <td className="px-8 py-5 font-bold text-slate-700 text-xs">{p.creator_name || '—'}</td>
            <td className="px-8 py-5"><Badge status={p.status} /></td>
            <td className="px-8 py-5 flex items-center gap-2">
              <button 
                onClick={() => window.open(`/datacenter-api/backoffice/payments/${p.id}/pdf?tenantId=${session?.tenantId}`, '_blank')}
                className="p-3 bg-slate-50 text-blue-600 rounded-xl hover:bg-blue-600 hover:text-white transition-all shadow-sm active:scale-95"
                title={t('Imprimir Voucher')}
              >
                <Printer size={16} />
              </button>
              
              
              <button 
                onClick={() => onEdit(p)} 
                className={`p-3 rounded-xl transition-all ${FINAL_STATUSES.includes((p.status || '').toUpperCase()) ? 'bg-slate-50 text-slate-400 hover:bg-slate-200 shadow-sm active:scale-95' : 'bg-slate-50 text-slate-400 hover:bg-blue-600 hover:text-white shadow-sm active:scale-95'}`}
                title={FINAL_STATUSES.includes((p.status || '').toUpperCase()) ? t('Ver detalle de pago') : t('Editar pago')}
              >
                <Settings2 size={16} />
              </button>
            </td>
          </>
        )}
        renderMobile={p => (
          <div className="bg-white p-6 rounded-2xl border border-slate-100 space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <p className="font-black text-slate-900 text-lg">${Number(p.amount || 0).toLocaleString()}</p>
                <p className="text-[11px] text-slate-400 font-bold uppercase tracking-widest mt-1">{p.payment_date ? new Date(p.payment_date.endsWith('Z') ? p.payment_date.slice(0, -1) : p.payment_date).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</p>
              </div>
              <Badge status={p.status} />
            </div>
            <div className="pt-4 border-t border-slate-50 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-400 font-bold">{t('Cliente:')}</span>
                <span className="font-black text-slate-800 text-right">{p.client_name || '—'}<br/><span className="text-blue-600 text-[10px] uppercase">{p.client_number || 'S/N'}</span></span>
              </div>
              <div className="flex justify-between text-sm items-center">
                <span className="text-slate-400 font-bold">{t('Método:')}</span>
                <div className="flex flex-col items-end gap-1">
                  <div className="flex items-center gap-1.5 text-slate-600 font-medium"><CreditCard size={14} /> {p.method || '—'}</div>
                  {(p.is_recurring == 1 || normalizeMethod(p.payment_method || p.method) === 'Tarjeta Automática') && (
                    <div className="flex items-center gap-1 bg-purple-50 text-purple-600 px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-widest">
                      <RefreshCw size={10} /> {t('Automático')}
                    </div>
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button onClick={() => window.open(`/datacenter-api/backoffice/payments/${p.id}/pdf?tenantId=${session?.tenantId}`, '_blank')} className="p-2.5 bg-slate-50 text-blue-600 rounded-xl"><Printer size={16} /></button>
                <button onClick={() => onEdit(p)} className={`p-2.5 rounded-xl ${FINAL_STATUSES.includes((p.status || '').toUpperCase()) ? 'bg-slate-50 text-slate-200' : 'bg-slate-50 text-slate-400'}`}><Settings2 size={16} /></button>
              </div>
            </div>
          </div>
        )}
      />
    </div>
  );
};

const SettlementModal = ({ isOpen, onClose, contract, session, onSettled }) => {
  const [quote, setQuote] = useState(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [method, setMethod] = useState('Transferencia SPEI');
  const [notes, setNotes] = useState('');
  const [iframeLoading, setIframeLoading] = useState(false);
  const [iframeError, setIframeError] = useState(null);
  const [dynamicoreSuccess, setDynamicoreSuccess] = useState(false);

  useEffect(() => {
    if (isOpen && contract) {
      setDynamicoreSuccess(false);
      setIframeError(null);
      setIframeLoading(false);
      setMethod('Transferencia SPEI');
      fetchQuote();
    } else {
      setQuote(null);
      setDiscountAmount(0);
      setNotes('');
      setDynamicoreSuccess(false);
      setIframeError(null);
      setIframeLoading(false);
    }
  }, [isOpen, contract]);

  const fetchQuote = async () => {
    setLoadingQuote(true);
    try {
      const res = await axios.get(`${API}/backoffice/contracts/${contract.upya_id || contract.contract_number}/settlement-quote?tenantId=${session?.tenantId}`);
      setQuote(res.data);
    } catch (e) {
      alert('Error al cotizar el finiquito: ' + (e.response?.data?.error || e.message));
      onClose();
    } finally {
      setLoadingQuote(false);
    }
  };

  if (!isOpen || !contract) return null;

  const remaining = quote ? quote.remaining_balance : 0;
  const finalAmount = Math.max(0, remaining - parseFloat(discountAmount || 0));

  const handleSettle = async (e, token = null) => {
    if (e) e.preventDefault();
    if (finalAmount <= 0 && remaining > 0 && !confirm('El monto a pagar es $0. ¿Seguro que deseas condonar/finiquitar el 100% restante?')) {
      return;
    }
    setSubmitting(true);
    try {
      const res = await axios.post(`${API}/backoffice/contracts/${contract.upya_id || contract.contract_number}/settle`, {
        tenantId: session?.tenantId,
        userId: session?.id,
        orgId: session?.scope?.orgId,
        amount: finalAmount,
        discount_amount: parseFloat(discountAmount || 0),
        method,
        notes: token ? `Pago procesado con tarjeta (Token: ${token.substring(0,6)}...) \n${notes}` : notes
      });
      alert(res.data.message || 'Finiquito procesado exitosamente.');
      if (onSettled) onSettled();
      onClose();
    } catch (err) {
      alert('Error al finiquitar el crédito: ' + (err.response?.data?.error || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-6">
        <div className="flex justify-between items-center border-b pb-4">
          <div>
            <h3 className="text-lg font-black text-slate-900">{t('Finiquitar Crédito Anticipadamente')}</h3>
            <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">{t('Contrato:')} {contract.contract_number || contract.upya_id}</p>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-lg"><X size={20} /></button>
        </div>

        {loadingQuote ? (
          <div className="py-12 text-center text-slate-500 font-bold">{t('Calculando desglose del finiquito...')}</div>
        ) : quote ? (
          <form onSubmit={handleSettle} className="space-y-4">
            <div className="bg-slate-50 p-4 rounded-xl space-y-2 border border-slate-100 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">{t('Cliente:')}</span>
                <span className="font-bold text-slate-800">{quote.client_name || 'N/A'} ({quote.client_number || '—'})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">{t('Monto Total Financiado:')}</span>
                <span className="font-bold text-slate-800">${Number(quote.total_value).toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">{t('Abonado hasta el momento:')}</span>
                <span className="font-bold text-emerald-600">${Number(quote.paid_amount).toLocaleString()}</span>
              </div>
              <div className="flex justify-between border-t pt-2 font-black">
                <span className="text-slate-700">{t('Saldo Restante Insoluto:')}</span>
                <span className="text-amber-600 text-base">${Number(quote.remaining_balance).toLocaleString()}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-black uppercase text-slate-500 tracking-wider mb-1">{t('Descuento por Pronto Pago / Ajuste ($)')}</label>
              <input 
                type="number" 
                step="0.01"
                min="0"
                max={quote.remaining_balance}
                value={discountAmount} 
                onChange={e => setDiscountAmount(e.target.value)}
                className="w-full px-3 py-2 border rounded-xl font-bold text-slate-800 focus:ring-2 focus:ring-amber-500"
                placeholder="0.00"
              />
            </div>

            <div className="p-4 bg-amber-50 rounded-xl border border-amber-200">
              <span className="text-xs font-black text-amber-800 uppercase tracking-widest block mb-1">{t('Monto Neto a Pagar para Finiquitar')}</span>
              <span className="text-2xl font-black text-amber-900">${finalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>

            <div>
              <label className="block text-xs font-black uppercase text-slate-500 tracking-wider mb-1">{t('Método de Pago')}</label>
              <select 
                value={method} 
                onChange={e => setMethod(e.target.value)} 
                className="w-full px-3 py-2 border rounded-xl font-bold text-slate-800"
              >
                <option value="Transferencia SPEI">{t('Transferencia SPEI')}</option>
                <option value="Efectivo / Ventanilla">{t('Efectivo / Ventanilla')}</option>
                <option value="Tarjeta de Débito/Crédito">{t('Tarjeta de Débito/Crédito')}</option>
                <option value="Condonación Total">{t('Condonación Total')}</option>
              </select>
            </div>

            {method === 'Tarjeta de Débito/Crédito' && (
              <div className="bg-slate-50 p-5 rounded-xl border border-slate-100 flex flex-col space-y-4 relative">
                {iframeError && (
                  <div className="bg-red-50 text-red-600 p-3 rounded-xl flex items-start text-sm border border-red-100">
                    <AlertCircle className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5" />
                    <span>{iframeError}</span>
                  </div>
                )}
                {dynamicoreSuccess ? (
                  <div className="flex flex-col items-center justify-center p-6 text-center animate-in fade-in zoom-in">
                    <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mb-4 text-emerald-600"><CheckSquare size={32} /></div>
                    <h3 className="text-xl font-bold text-slate-800">{t('¡Pago Validado!')}</h3>
                    <p className="text-slate-500 mt-2">{t('La tarjeta fue procesada con éxito y el finiquito se ha registrado.')}</p>
                  </div>
                ) : (
                  <>
                    <DynamicoreIframeContainer 
                      iframeId="dynamicore-action-iframe"
                      amount={finalAmount} 
                      clientId={quote?.client_id || contract?.client_id}
                      initialClientData={{
                        name: quote?.client_name || contract?.client_name,
                        client_id: quote?.client_id || contract?.client_id
                      }}
                      isRecurring={false}
                      recurringDates={[]} 
                      recurringFrequency="mensual"
                      isSettlement={true}
                      discountAmount={parseFloat(discountAmount || 0)}
                      tenantId={session?.tenantId}
                      onSuccess={(token) => {
                        setDynamicoreSuccess(true);
                        setTimeout(() => {
                          if (onSettled) onSettled();
                          onClose();
                        }, 2000);
                      }} 
                      onError={setIframeError} 
                      onLoading={setIframeLoading} 
                    />
                    {iframeLoading && (
                      <div className="absolute inset-0 bg-white/50 flex items-center justify-center backdrop-blur-sm z-10 rounded-xl">
                        <RefreshCw className="animate-spin text-blue-600 w-8 h-8" />
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-black uppercase text-slate-500 tracking-wider mb-1">{t('Notas / Justificación del Finiquito')}</label>
              <textarea 
                rows="2" 
                value={notes} 
                onChange={e => setNotes(e.target.value)} 
                className="w-full px-3 py-2 border rounded-xl text-xs text-slate-800" 
                placeholder={t('Ej. Cliente liquida por pronto pago con bonificación acordada...')}
              />
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t">
              <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl font-bold text-slate-500 hover:bg-slate-100 text-xs uppercase tracking-wider">{t('Cancelar')}</button>
              
              {method === 'Tarjeta de Débito/Crédito' && !dynamicoreSuccess ? (
                <button 
                  type="button"
                  disabled={iframeLoading || finalAmount <= 0}
                  onClick={() => {
                    setIframeError(null);
                    setIframeLoading(true);
                    const iframe = document.getElementById('dynamicore-action-iframe');
                    if (window.DynamicoreHelper && typeof window.DynamicoreHelper.submit === 'function') {
                      window.DynamicoreHelper.submit();
                    } else if (iframe && iframe.contentWindow) {
                      iframe.contentWindow.postMessage({ type: 'SUBMIT_FORM', action: 'tokenize' }, '*');
                    } else {
                      setTimeout(() => { setIframeError('No se pudo conectar con el formulario de pagos.'); setIframeLoading(false); }, 1000);
                    }
                  }} 
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs uppercase tracking-wider shadow-lg shadow-emerald-600/30 flex items-center gap-2"
                >
                  {iframeLoading ? <RefreshCw className="animate-spin" size={16} /> : <Lock size={16} />}
                  {t('Procesar Tarjeta Segura')}
                </button>
              ) : method === 'Tarjeta de Débito/Crédito' && !dynamicoreSuccess ? (
                <button 
                  type="button"
                  disabled={finalAmount <= 0}
                  onClick={() => handleSettle(null, 'test_tok_bypass_' + Math.random().toString(36).substring(7))} 
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-black text-xs uppercase tracking-wider shadow-lg shadow-blue-600/30 flex items-center gap-2"
                >
                  <Lock size={14} />
                  {t('Procesar Tarjeta')}
                </button>
              ) : (
                <button type="submit" disabled={submitting} className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-black text-xs uppercase tracking-wider shadow-lg shadow-amber-600/30">
                  {submitting ? t('Procesando...') : t('Confirmar Finiquito')}
                </button>
              )}
            </div>
          </form>
        ) : null}
      </div>
    </div>
  );
};

const DynamicoreIframeContainer = ({ amount, clientId, isRecurring, recurringDates, recurringFrequency, onSuccess, onError, onLoading, iframeId = 'dynamicore-iframe', initialClientData = null, onBeforeTransaction, isSettlement = false, discountAmount = 0, tenantId = 'c-romel', imei = null }) => {
  const dynamicorePublicKey = import.meta.env.VITE_DYNAMICORE_PUBLIC_KEY || 'REEMPLAZAR_PUBLIC_KEY';
  const dynamicoreKeyId = import.meta.env.VITE_DYNAMICORE_KEY_ID || 'REEMPLAZAR_KEY_ID';

  const [customerCreated, setCustomerCreated] = useState(false);
  const [dynamicoreCustomerId, setDynamicoreCustomerId] = useState(null);
  const [customerForm, setCustomerForm] = useState({
    first_name: '', last_name: '', email: '', phone: '',
    address_one: '', city: '', state: '', zipcode: '',
    country: 'México', date_of_birth: '', last4ssn: '', username: ''
  });

  useEffect(() => {
    if (initialClientData && !customerCreated) {
      const parts = (initialClientData.name || '').trim().split(' ');
      setCustomerForm(prev => ({
        ...prev,
        first_name: initialClientData.first_name || parts[0] || '',
        last_name: initialClientData.last_name || (parts.length > 1 ? parts.slice(1).join(' ') : ''),
        email: initialClientData.email || '',
        phone: initialClientData.phone || '',
        address_one: initialClientData.address || '',
        username: initialClientData.username || initialClientData.email || initialClientData.client_id || clientId || '',
      }));
    }
  }, [initialClientData, customerCreated, clientId]);

  const handleCreateCustomer = async (e) => {
    e.preventDefault();
    onLoading(true);
    onError(null);
    try {
      const payload = {
        ...customerForm,
        is_recurrent: isRecurring,
        source: 'datacenter'
      };
      
      console.info(`[DYNAMICORE - Paso 1] Creando cliente (recurrent: ${isRecurring})...`, payload);
      
      const res = await axios.post(`${API}/webview/card-payments/create-customer`, payload);
      
      console.info(`[DYNAMICORE - Paso 1] Respuesta cliente creado:`, res.data);

      if (res.data.success && res.data.customer_id) {
        setDynamicoreCustomerId(res.data.customer_id);
        setCustomerCreated(true);
      } else {
        onError(res.data.message || 'Error al registrar cliente');
      }
    } catch (err) {
      console.error(err);
      onError(err.response?.data?.message || err.response?.data?.error || 'Error al registrar cliente en Dynamicore');
    } finally {
      onLoading(false);
    }
  };

  useEffect(() => {
    const handleMessage = async (event) => {
      if (!event.data) return;
      let tokenId = null;
      if (typeof event.data === 'object' && event.data.type === 'DYNAMICORE_TOKEN') {
        tokenId = event.data.token_id || event.data.token;
      } else if (typeof event.data === 'string' && event.data.includes('TOKEN:')) {
        const match = event.data.match(/TOKEN:\s*([a-zA-Z0-9-]+)/);
        if (match) tokenId = match[1];
      }
      if (tokenId) {
        console.info(`[DYNAMICORE - Paso 2] Token recibido desde Iframe: ${tokenId}`);
        processPayment(tokenId);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [amount, clientId, isRecurring, recurringDates, recurringFrequency, onSuccess, onError, onLoading, dynamicoreCustomerId, customerCreated, onBeforeTransaction, isSettlement, discountAmount, tenantId]);

  const pollPaymentStatus = (transactionId, paymentMethodId) => {
    let attempts = 0;
    const maxAttempts = 23; // ~46 segundos (23 * 2s)
    onLoading(true);
    
    const interval = setInterval(async () => {
      attempts++;
      try {
        console.log(`[Webhook Polling] Consultando estatus de transacción: ${transactionId} (Intento ${attempts})`);
        const resStatus = await axios.get(`${API}/backoffice/payments/${transactionId}/status?tenantId=${tenantId}`);
        const currentStatus = resStatus.data.status?.toUpperCase();
        console.log(`[Webhook Polling] Estatus obtenido: ${currentStatus}`);
        
        if (currentStatus === 'PAID') {
          clearInterval(interval);
          onLoading(false);
          onSuccess(paymentMethodId, transactionId);
        } else if (currentStatus === 'FAILED') {
          clearInterval(interval);
          onLoading(false);
          onError('El pago fue declinado por el emisor o fondos insuficientes.');
        }
      } catch (e) {
        console.error('[Webhook Polling] Error consultando estatus:', e.message);
      }
      
      if (attempts >= maxAttempts) {
        clearInterval(interval);
        onLoading(false);
        onError('Excedido el tiempo de espera para confirmar el pago. Por favor verifica si el cargo se aplicó en tus logs.');
      }
    }, 2000);
  };

  const processPayment = async (tokenId) => {
    if (!customerCreated) return;
    const activeCustomerId = dynamicoreCustomerId || clientId;
    onLoading(true);
    try {
      // Paso 3: Asignar tarjeta al cliente → obtener payment_method_id real (message.id)
      const assignPayload = {
        customer_id: activeCustomerId,
        token_id: tokenId,
        is_recurrent: isRecurring,
        source: 'datacenter'
      };
      console.info(`[DYNAMICORE - Paso 3] Asignando token al cliente (is_recurrent: ${isRecurring})...`, assignPayload);
      
      const res1 = await axios.post(`${API}/webview/card-payments/assign-card`, assignPayload);
      const paymentMethodId = res1.data.payment_method_id || tokenId;
      
      console.info(`[DYNAMICORE - Paso 3] Asignación completada. Payment Method ID: ${paymentMethodId}`);

      // Paso 3.5: Generar contrato antes de enviar la tx (si aplica)
      let finalContractId = null;
      if (onBeforeTransaction) {
        try {
          finalContractId = await onBeforeTransaction(paymentMethodId);
        } catch (err) {
          console.error("Error en onBeforeTransaction:", err);
          throw new Error("No se pudo generar el contrato previo a la transacción.");
        }
      }

      // Extraer metadatos de tarjeta de la respuesta de asignación si están disponibles
      const cardInfo = res1.data?.data || {};
      const fullName = `${customerForm.first_name || ''} ${customerForm.last_name || ''}`.trim() || initialClientData?.name || initialClientData?.client_name || null;

      // Paso 4: Ejecutar cargo directo con el payment_method correcto y extras poblados
      const txPayload = {
        customer_id: activeCustomerId,
        payment_method: paymentMethodId,
        amount: parseFloat(amount),
        is_recurrent: isRecurring,
        recurring_frequency: recurringFrequency,
        contract_id: finalContractId,
        is_settlement: isSettlement,
        discount_amount: parseFloat(discountAmount || 0),
        tenant_id: tenantId,
        customer_name: fullName,
        card_last4: cardInfo.last4 || cardInfo.last_four || cardInfo.card?.last4 || null,
        card_exp_date: cardInfo.exp_date || (cardInfo.exp_month && cardInfo.exp_year ? `${cardInfo.exp_month}/${cardInfo.exp_year}` : null),
        card_type: cardInfo.type || cardInfo.card_type || cardInfo.brand || null,
        issuing_bank: cardInfo.bank || cardInfo.issuing_bank || null,
        source: 'datacenter',
        imei: imei
      };
      console.info(`[DYNAMICORE - Paso 4] Ejecutando transacción (is_recurrent: ${isRecurring})...`, txPayload);
      
      const res2 = await axios.post(`${API}/webview/card-payments/transactions`, txPayload);
      
      console.info(`[DYNAMICORE - Paso 4] Respuesta de transacción:`, res2.data);

      // 3-D Secure: redirigir al challenge del banco emisor si existe redirection_url
      if (res2.data.redirection_url) {
        const width = 600;
        const height = 700;
        const left = (window.innerWidth / 2) - (width / 2);
        const top = (window.innerHeight / 2) - (height / 2);
        const popup = window.open(res2.data.redirection_url, '3DS', `width=${width},height=${height},top=${top},left=${left}`);
        
        const handle3DSMessage = (e) => {
          if (e.data === 'DYNAMICORE_3DS_DONE') {
            window.removeEventListener('message', handle3DSMessage);
            pollPaymentStatus(res2.data.external_id, paymentMethodId);
          } else if (e.data === 'DYNAMICORE_3DS_CANCEL') {
            window.removeEventListener('message', handle3DSMessage);
            onLoading(false);
            onError('El proceso de autenticación 3D Secure fue cancelado.');
          }
        };
        window.addEventListener('message', handle3DSMessage);
        
        // Fallback: revisar si cerraron el popup sin terminar
        const checkClosed = setInterval(() => {
          if (popup && popup.closed) {
            clearInterval(checkClosed);
            window.removeEventListener('message', handle3DSMessage);
            pollPaymentStatus(res2.data.external_id, paymentMethodId);
          }
        }, 1000);
        return;
      }

      pollPaymentStatus(res2.data.external_id, paymentMethodId);
    } catch (err) {
      console.error('Error procesando pago:', err);
      const specificErr = err.response?.data?.error || err.response?.data?.message || err.message || 'Hubo un error al procesar tu pago. Verifica los fondos o intenta con otra tarjeta.';
      onError(typeof specificErr === 'string' ? specificErr : JSON.stringify(specificErr));
      onLoading(false);
    }
  };

  return (
    <div className={`${!customerCreated ? 'border border-slate-200 rounded-2xl bg-white shadow-sm' : ''} relative w-full flex flex-col`} style={{ minHeight: '430px' }}>
      {!customerCreated ? (
        <form onSubmit={handleCreateCustomer} className="p-6 space-y-4 bg-slate-50 flex-1">
          <div className="flex items-center gap-2 mb-4">
            <Lock className="text-emerald-600" size={20} />
            <h4 className="text-sm font-black text-slate-800 uppercase tracking-wider">{t('Datos del Titular de la Tarjeta')}</h4>
          </div>
          <p className="text-xs text-slate-500 font-medium mb-4 leading-relaxed">
            {t('Por favor confirma o actualiza los datos de la persona a la que pertenece la tarjeta. Esta información es requerida por Dynamicore para procesar el pago de forma segura.')}
          </p>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase text-slate-500">{t('Nombre')}</label>
              <input required type="text" value={customerForm.first_name} onChange={e => setCustomerForm({...customerForm, first_name: e.target.value})} className="w-full text-xs p-2.5 border rounded-lg" />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase text-slate-500">{t('Apellidos')}</label>
              <input required type="text" value={customerForm.last_name} onChange={e => setCustomerForm({...customerForm, last_name: e.target.value})} className="w-full text-xs p-2.5 border rounded-lg" />
            </div>
            <div className="space-y-1 col-span-2 md:col-span-1">
              <label className="text-[10px] font-black uppercase text-slate-500">{t('Correo Electrónico')}</label>
              <input required disabled={!!initialClientData?.email} type="email" value={customerForm.email} onChange={e => setCustomerForm({...customerForm, email: e.target.value})} className="w-full text-xs p-2.5 border rounded-lg disabled:bg-slate-100 disabled:text-slate-400" />
            </div>
            <div className="space-y-1 col-span-2 md:col-span-1">
              <label className="text-[10px] font-black uppercase text-slate-500">{t('Teléfono (10 dígitos)')}</label>
              <input required type="tel" pattern="\d{10}" value={customerForm.phone} onChange={e => setCustomerForm({...customerForm, phone: e.target.value})} className="w-full text-xs p-2.5 border rounded-lg" placeholder="1234567890" />
            </div>
            <div className="space-y-1 col-span-2">
              <label className="text-[10px] font-black uppercase text-slate-500">{t('Dirección')}</label>
              <input type="text" value={customerForm.address_one} onChange={e => setCustomerForm({...customerForm, address_one: e.target.value})} className="w-full text-xs p-2.5 border rounded-lg" />
            </div>
          </div>
          <div className="pt-4 mt-4 border-t flex justify-end">
            <button type="submit" className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2">
              {t('Continuar a Pago Seguro')}
              <ArrowRight size={14} />
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex-1 w-full" style={{ minHeight: '550px', paddingTop: '1rem' }}>
            <iframe 
              id={iframeId} 
              src={`${import.meta.env.BASE_URL}dynamicore-v2.html?keyId=${encodeURIComponent(dynamicoreKeyId)}&publicKey=${encodeURIComponent(dynamicorePublicKey)}`}
              title={t('Pago Seguro Dynamicore')}
              style={{ width: '100%', height: '550px', border: 'none' }}
            ></iframe>
          </div>
          <div className="flex justify-center items-center space-x-2 text-xs text-slate-400 p-3">
            <Lock size={12} />
            <span>{t('Tus datos están encriptados y protegidos por Dynamicore')}</span>
          </div>
        </>
      )}
    </div>
  );
};

export const PaymentFormContent = ({
  formData, setFormData, isReadOnly, contracts, clients, selectedDeal, deals,
  onOpenClientModal, iframeError, setIframeError, dynamicoreSuccess, setDynamicoreSuccess,
  iframeLoading, setIframeLoading, showSchedule, setShowSchedule, iframeId = 'dynamicore-iframe',
  isWizardMode = false, wizardFormData = null, onBeforeTransaction, tenantId = 'c-romel'
}) => {
  return (
    <>
    <div className="space-y-6 md:col-span-5">
      <p className="text-[12px] font-black text-blue-600 uppercase tracking-[0.2em] mb-4">{t('Información del Pago / Venta')}</p>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-5">
              {!isWizardMode && (
                <>
                  <div className="col-span-2 space-y-1.5">
                    <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('ID Contrato')}</label>
                    <select disabled={isReadOnly} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base appearance-none" value={formData.contract_id || ''} onChange={e => {
                      const c = contracts?.find(x => x.contract_number === e.target.value || x.upya_id === e.target.value);
                      let matchedClientId = c?.client_id;
                      if (c && clients) {
                        const matchedClient = clients.find(cl => 
                          (c.client_id && cl.upya_id === c.client_id) || 
                          (c.client_number && cl.client_number === c.client_number) || 
                          (c.client_name && (cl.name === c.client_name || `${cl.name} ${cl.last_name || ''}`.trim() === c.client_name))
                        );
                        if (matchedClient) matchedClientId = matchedClient.upya_id || matchedClient.id;
                      }
                      setFormData({...formData, contract_id: e.target.value, client_id: matchedClientId || formData.client_id});
                    }}>
                      <option value="">{t('-- Seleccionar Contrato --')}</option>
                      {contracts?.map(c => <option key={c.upya_id || c.contract_number} value={c.contract_number || c.upya_id}>{c.contract_number || c.upya_id} - {c.client_name}</option>)}
                    </select>
                  </div>

                  <div className="col-span-2 space-y-1.5">
                    <div className="flex justify-between items-center px-1">
                      <label className="text-[11px] font-black uppercase tracking-widest text-slate-400">{t('Cliente Asociado')}</label>
                      {!isReadOnly && (
                        <button type="button" onClick={onOpenClientModal} className="text-[11px] font-black uppercase tracking-widest text-blue-600 hover:text-blue-800">{t('+ Crear Nuevo Cliente')}</button>
                      )}
                    </div>
                    <select 
                      disabled={isReadOnly || !!formData.contract_id} 
                      className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base appearance-none disabled:opacity-70" 
                      value={formData.client_id || ''} 
                      onChange={e => setFormData({...formData, client_id: e.target.value})}
                    >
                      <option value="">{t('Seleccionar cliente...')}</option>
                      {(clients || []).map(c => (
                        <option key={c.upya_id || c.id} value={c.upya_id || c.id}>{c.name} {c.last_name} ({c.client_number || c.id})</option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div className="col-span-2 space-y-1.5">
                <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Monto ($)')}</label>
                <div className="relative">
                  <input disabled={isReadOnly} type="number" className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base" value={formData.amount} onChange={e => setFormData({...formData, amount: e.target.value})} />
                  {!formData.contract_id && selectedDeal && !isReadOnly && !isWizardMode && (
                    <button type="button" onClick={() => {
                      const deal = deals?.find(d => String(d.name) === String(selectedDeal));
                      if (deal) setFormData({...formData, amount: deal.total_cost || 0});
                    }} className="absolute right-3 top-3 text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-md font-bold">{t('Autocompletar Total')}</button>
                  )}
                </div>
              </div>
              
              <div className="space-y-1.5">
                <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Método')}</label>
                <select disabled={isReadOnly} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base appearance-none" value={formData.method} onChange={e => {
                  const newMethod = e.target.value;
                  const isCard = newMethod === 'Tarjeta Crédito' || newMethod === 'Tarjeta Débito';
                  setFormData({...formData, method: newMethod, is_recurring: isCard ? formData.is_recurring : false});
                }}>
                  {['Transferencia', 'Tarjeta Crédito', 'Tarjeta Débito', 'Efectivo', 'Cheque', 'CLABE'].map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
 
              <div className="space-y-1.5">
                <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Estado')}</label>
                <select disabled={isReadOnly} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base appearance-none" value={formData.status} onChange={e => setFormData({...formData, status: e.target.value})}>
                  {['Pending', 'Paid', 'Failed', 'Unassigned'].map(s => <option key={s} value={s}>{s === 'Pending' ? t('Pendiente') : s === 'Paid' ? t('Pagado/Aceptado') : s === 'Failed' ? t('Fallido') : t('No Asignado')}</option>)}
                </select>
              </div>
 
              <div className="col-span-2 space-y-1.5">
                <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Fecha de Pago')}</label>
                <input disabled={isReadOnly} type="date" className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-600 outline-none transition-all text-base disabled:bg-slate-100/50 disabled:text-slate-500" value={formData.payment_date ? (formData.payment_date.includes('T') ? formData.payment_date.split('T')[0] : formData.payment_date) : ''} onChange={e => setFormData({...formData, payment_date: e.target.value})} />
              </div>
            </div>
 
            <div className="bg-blue-50/50 p-6 rounded-[32px] border border-blue-100 space-y-4">
              <label className={`flex items-center gap-3 group ${(formData.method !== 'Tarjeta Crédito' && formData.method !== 'Tarjeta Débito') || isReadOnly ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
                <div onClick={() => {
                  if (isReadOnly || (formData.method !== 'Tarjeta Crédito' && formData.method !== 'Tarjeta Débito')) return;
                  setFormData({...formData, is_recurring: !formData.is_recurring});
                }} className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${formData.is_recurring ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-200 bg-white'}`}>{!!formData.is_recurring && <CheckSquare size={14} />}</div>
                <span className="text-sm font-black text-slate-600 uppercase tracking-wider">{t('Habilitar Pago Recurrente')}</span>
              </label>
 
              {!!formData.is_recurring && (
                <div className="space-y-3 pt-2 animate-in fade-in slide-in-from-top-2">
                  {formData.repayment_frequency ? (
                    <div>
                      <label className="text-[11px] font-black uppercase tracking-widest text-blue-400 ml-1">{t('Frecuencia de Pago Automática')}</label>
                      <div className="w-full bg-white border-2 border-blue-100 rounded-xl py-3 px-5 font-bold text-slate-800 text-base flex justify-between items-center">
                        <span>{t('Cada')} {formData.repayment_frequency} {t('días')}</span>
                        {formData.repayment_amount && <span className="text-blue-600 bg-blue-50 px-2 py-1 rounded-md text-sm">{t('Cuota:')} {formData.repayment_amount}</span>}
                      </div>
                    </div>
                  ) : (
                    <>
                      <label className="text-[11px] font-black uppercase tracking-widest text-blue-400 ml-1">{t('Días de Recurrencia (Ej. 01, 15)')}</label>
                      <input disabled={isReadOnly} type="text" className="w-full bg-white border-2 border-blue-100 rounded-xl py-3 px-5 font-bold text-slate-800 text-base" placeholder={t('Separados por coma')} value={formData.recurring_dates.join(', ')} onChange={e => setFormData({...formData, recurring_dates: e.target.value.split(',').map(s => s.trim())})} />
                    </>
                  )}
                  
                  {(formData.repayment_frequency || formData.recurring_dates.filter(d => parseInt(d) > 0 && parseInt(d) <= 31).length > 0) && (
                    <div className="mt-4">
                      <button type="button" onClick={() => setShowSchedule(!showSchedule)} className="text-[12px] font-black text-blue-600 hover:text-blue-800 uppercase tracking-widest flex items-center gap-2">
                        <Calendar size={14} /> {showSchedule ? t('Ocultar cronograma') : t('Ver cronograma de pagos')}
                      </button>
                      
                      {showSchedule && (
                        <div className="mt-3 bg-white rounded-xl border border-blue-100 p-4 max-h-[200px] overflow-y-auto relative">
                          <div className="flex justify-between items-center mb-3">
                            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                              {t('Próximos')} {(() => {
                                const deal = deals?.find(d => String(d.name) === String(selectedDeal));
                                return deal?.installments_count ? parseInt(deal.installments_count) : 12;
                              })()} {t('pagos proyectados')}
                            </p>
                            <button type="button" onClick={() => {
                              const printContent = document.getElementById('payment-schedule-content').innerHTML;
                              const printWindow = window.open('', '', 'height=600,width=800');
                              printWindow.document.write('<html><head><title>Cronograma de Pagos</title><style>body{font-family:sans-serif;padding:20px;} .item{display:flex;justify-content:space-between;border-bottom:1px solid #ccc;padding:10px 0;} .title{font-size:18px;font-weight:bold;margin-bottom:20px;}</style></head><body>');
                              printWindow.document.write('<div class="title">Cronograma de Pagos Proyectados</div>');
                              printWindow.document.write(printContent);
                              printWindow.document.write('</body></html>');
                              printWindow.document.close();
                              setTimeout(() => { printWindow.print(); }, 500);
                            }} className="text-slate-400 hover:text-slate-700 transition-colors" title={t('Imprimir Cronograma')}>
                              <Printer size={14} />
                            </button>
                          </div>
                          <div className="space-y-2" id="payment-schedule-content">
                            {(() => {
                              const [pyear, pmonth, pday] = (formData.payment_date || '').split('-').map(Number);
                              const now = formData.payment_date && pyear
                                ? new Date(pyear, pmonth - 1, pday, 12, 0, 0)
                                : new Date();
                              const dates = [];
                              
                              const deal = deals?.find(d => String(d.name) === String(selectedDeal));
                              const totalPayments = deal?.installments_count ? parseInt(deal.installments_count) : 12;

                              if (formData.repayment_frequency) {
                                let nextDate = new Date(now.getTime());
                                for (let i = 0; i < totalPayments; i++) {
                                  dates.push(new Date(nextDate.getTime()));
                                  nextDate.setDate(nextDate.getDate() + formData.repayment_frequency);
                                }
                              } else {
                                const days = formData.recurring_dates.map(d => parseInt(d)).filter(d => !isNaN(d) && d > 0 && d <= 31).sort((a,b) => a - b);
                                if (!days.length) return null;
                                let currentMonth = now.getMonth();
                                let currentYear = now.getFullYear();
                                for (let i = 0; i < totalPayments; i++) {
                                  for (const day of days) {
                                    if (i === 0 && day <= now.getDate()) continue;
                                    const date = new Date(currentYear, currentMonth, day, 12, 0, 0);
                                    if (date.getMonth() !== currentMonth % 12) { date.setDate(0); }
                                    dates.push(date);
                                  }
                                  currentMonth++;
                                  if (currentMonth > 11) { currentMonth = 0; currentYear++; }
                                }
                              }

                              return dates.slice(0, totalPayments).map((d, i) => (
                                <div key={i} className="item flex justify-between items-center py-2 border-b border-slate-50 last:border-0">
                                  <span className="text-sm font-bold text-slate-700">{t('Pago #')}{i + 1}</span>
                                  <span className="text-sm font-medium text-slate-500">
                                    {d.toLocaleDateString('es-MX', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}
                                  </span>
                                </div>
                              ));
                            })()}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-6 md:col-span-7">
            <p className="text-[12px] font-black text-emerald-600 uppercase tracking-[0.2em] mb-4">{t('Datos de Cuenta / Tarjeta')}</p>
            
            <div className={(formData.method === 'Tarjeta Crédito' || formData.method === 'Tarjeta Débito') ? 'relative w-full' : 'bg-slate-50 p-5 md:p-8 rounded-[40px] border border-slate-100 relative overflow-hidden'}>
              <div className={(formData.method === 'Tarjeta Crédito' || formData.method === 'Tarjeta Débito') ? 'block relative' : 'absolute opacity-0 -left-[9999px] pointer-events-none'}>
                {iframeError && (
                  <div className="bg-red-50 text-red-600 p-3 rounded-xl flex items-start text-sm border border-red-100 mb-4">
                    <AlertCircle className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5" />
                    <span>{iframeError}</span>
                  </div>
                )}
                {isReadOnly ? (
                  <div className="flex flex-col items-center justify-center p-6 text-center bg-white rounded-2xl border border-slate-100 shadow-sm">
                    <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mb-4 text-blue-600"><Lock size={32} /></div>
                    <h3 className="text-xl font-bold text-slate-800">{t('Transacción con Tarjeta')}</h3>
                    <p className="text-slate-500 mt-2">{t('Los datos del cliente no se muestran por seguridad. El pago es gestionado por Dynamicore.')}</p>
                  </div>
                ) : dynamicoreSuccess ? (
                  <div className="flex flex-col items-center justify-center p-6 text-center animate-in fade-in zoom-in">
                    <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mb-4 text-emerald-600"><CheckSquare size={32} /></div>
                    <h3 className="text-xl font-bold text-slate-800">{t('¡Pago Validado!')}</h3>
                    <p className="text-slate-500 mt-2">{t('La tarjeta fue procesada con éxito y se registrará al guardar.')}</p>
                  </div>
                ) : (
                  <>
                    <DynamicoreIframeContainer 
                      iframeId={iframeId}
                      amount={formData.amount} 
                      clientId={formData.client_id}
                      initialClientData={isWizardMode && wizardFormData ? {
                        first_name: wizardFormData.firstName || wizardFormData.idName,
                        last_name: wizardFormData.lastName || wizardFormData.idLastName,
                        email: wizardFormData.email || '',
                        phone: wizardFormData.phoneMain,
                        address: wizardFormData.address
                      } : clients?.find(c => String(c.client_id) === String(formData.client_id))}
                      isRecurring={formData.is_recurring} 
                      recurringDates={formData.recurring_dates} 
                      recurringFrequency={formData.repayment_frequency || "mensual"}
                      tenantId={tenantId}
                      imei={formData.serialNumber || formData.imei}
                      onSuccess={(token, externalId) => {
                        setDynamicoreSuccess(true);
                        setFormData({...formData, account_number: 'TOKEN:'+token.substring(0,6)+'...', status: 'Paid', transaction_id: externalId ? 'TX-'+externalId : formData.transaction_id});
                      }} 
                      onError={setIframeError} 
                      onLoading={setIframeLoading} 
                      onBeforeTransaction={onBeforeTransaction}
                    />
                    {iframeLoading && (
                      <div className="absolute inset-0 bg-white/50 flex items-center justify-center backdrop-blur-sm z-10 rounded-[40px]">
                        <RefreshCw className="animate-spin text-blue-600 w-8 h-8" />
                      </div>
                    )}
                  </>
                )}
              </div>
              <div className={(formData.method !== 'Tarjeta Crédito' && formData.method !== 'Tarjeta Débito') ? 'block space-y-6' : 'hidden'}>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Titular de la Cuenta')}</label>
                  <input disabled={isReadOnly} type="text" className="w-full bg-white border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-emerald-500 outline-none transition-all text-base" value={formData.card_holder || ''} onChange={e => setFormData({...formData, card_holder: e.target.value})} placeholder={t('Nombre como aparece en cuenta')} />
                </div>
  
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Número de Cuenta / Referencia / CLABE')}</label>
                  <div className="relative">
                    <input disabled={isReadOnly} type="text" className="w-full bg-white border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-emerald-500 outline-none transition-all text-base pr-12" value={formData.account_number || ''} onChange={e => setFormData({...formData, account_number: e.target.value})} placeholder={t('Referencia de pago...')} />
                  </div>
                </div>
              </div>
            </div>

            {isReadOnly && (
              <div className="p-5 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-4">
                <div className="p-2 bg-amber-100 rounded-lg text-red-600"><ShieldCheck size={18} /></div>
                <p className="text-[11px] font-bold text-blue-800 leading-relaxed">
                  {t('Este registro está')} <span className="font-black uppercase">{t('Protegido')}</span>{t('. Al estar en estado aceptado o pagado, no se permiten modificaciones para asegurar la integridad financiera.')}
                </p>
              </div>
            )}
          </div>
        </>
  );
};

const PaymentModal = ({ isOpen, onClose, payment, onSave, clients, contracts, session, products, inventory, deals, onOpenClientModal, onSaveContract, globalSettings }) => {
  const [formData, setFormData] = useState({
    amount: 0, method: 'Transferencia', status: 'Pending', contract_id: '', client_id: '',
    payment_date: new Date().toISOString().split('T')[0],
    account_number: '', card_holder: '', is_recurring: false, recurring_dates: [],
    repayment_frequency: null, repayment_amount: null
  });
  const [productSearch, setProductSearch] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [selectedDeal, setSelectedDeal] = useState('');
  const [showSchedule, setShowSchedule] = useState(false);
  const [iframeLoading, setIframeLoading] = useState(false);
  const [iframeError, setIframeError] = useState(null);
  const [dynamicoreSuccess, setDynamicoreSuccess] = useState(false);

  useEffect(() => {
    setShowSchedule(false);
    setDynamicoreSuccess(false);
    setIframeError(null);
    setIframeLoading(false);
    if (payment) {
      if (payment._isFiniquito) {
        setFormData({
          amount: 0, method: 'Transferencia', status: 'Pending', contract_id: payment.contract_id || '', client_id: payment.client_id || '',
          payment_date: new Date().toISOString().split('T')[0],
          account_number: '', card_holder: '', is_recurring: false, recurring_dates: [],
          repayment_frequency: null, repayment_amount: null,
          _isFiniquito: true
        });
        const fetchQuote = async () => {
          try {
            const res = await axios.get(`${API}/backoffice/contracts/${payment.contract_id}/settlement-quote?tenantId=${session?.tenantId}`);
            setFormData(prev => ({ ...prev, amount: res.data.remaining_balance || 0 }));
          } catch (e) {
            console.error('Error fetching quote for finiquito', e);
          }
        };
        fetchQuote();
      } else {
        const mappedMethod = normalizeMethod(payment.method || payment.payment_method);
        setFormData({
          ...payment,
          method: mappedMethod,
          is_recurring: !!payment.is_recurring,
          payment_date: payment.payment_date ? new Date(payment.payment_date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
          recurring_dates: payment.recurring_dates ? (typeof payment.recurring_dates === 'string' ? JSON.parse(payment.recurring_dates) : payment.recurring_dates) : [],
          repayment_frequency: payment.repayment_frequency ?? null,
          repayment_amount: payment.repayment_amount ?? null
        });
      }
    } else {
      setFormData({
        amount: 0, method: 'Transferencia', status: 'Pending', contract_id: '', client_id: '',
        payment_date: new Date().toISOString().split('T')[0],
        account_number: '', card_holder: '', is_recurring: false, recurring_dates: [],
        repayment_frequency: null, repayment_amount: null
      });
    }
  }, [payment, session, isOpen]);

  useEffect(() => {
    if (formData.contract_id && contracts && !payment) {
      const contract = contracts.find(c => c.contract_number === formData.contract_id || c.upya_id === formData.contract_id);
      if (contract && contract.repayment_frequency) {
        setFormData(prev => ({
          ...prev,
          is_recurring: true,
          repayment_frequency: contract.repayment_frequency,
          repayment_amount: contract.repayment_amount || prev.amount
        }));
      }
    }
  }, [formData.contract_id, contracts, payment]);

  if (!isOpen) return null;

  const originalStatusUpper = (payment?.status || '').toUpperCase();
  const isCardPayment = payment && (payment.method === 'Tarjeta Crédito' || payment.method === 'Tarjeta Débito' || String(payment.method).includes('Tarjeta'));
  const isReadOnly = (payment && !payment._isFiniquito) ? (FINAL_STATUSES.includes(originalStatusUpper) || isCardPayment) : false;
  const statusUpper = (formData.status || '').toUpperCase();
  const isAccepted = ACCEPTED_STATUSES.includes(statusUpper);

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-0 md:p-6">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-white w-full h-full md:h-auto md:max-w-[1100px] rounded-none md:rounded-[40px] shadow-2xl overflow-hidden flex flex-col max-h-[100dvh] md:max-h-[95vh]">
        <div className="p-5 md:p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-600/20"><CreditCard size={24} /></div>
            <div>
              <h3 className="text-xl font-black text-slate-900 tracking-tighter">{payment && !payment._isFiniquito ? (isReadOnly ? t('Detalle de Pago') : t('Editar Pago')) : (payment?._isFiniquito ? t('Finiquitar Crédito Anticipadamente') : t('Nuevo Registro de Pago'))}</h3>
              <p className="text-slate-400 text-[12px] font-bold uppercase tracking-widest mt-0.5">{t('Gestión de Cobranza & Conciliación')}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {payment?.id && (
              <button 
                onClick={() => window.open(`/datacenter-api/backoffice/payments/${payment.id}/pdf?tenantId=${session?.tenantId}`, '_blank')}
                className="p-3 bg-white rounded-2xl text-blue-600 hover:text-blue-800 hover:shadow-md transition-all border border-blue-100 flex items-center gap-2 font-black text-[12px] uppercase tracking-widest"
              >
                <Printer size={20} /> {t('Voucher')}
              </button>
            )}
            <button onClick={onClose} className="p-3 hover:bg-white rounded-2xl transition-all text-slate-400"><X size={20} /></button>
          </div>
        </div>

        <div className="p-5 md:p-8 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-10">
          <PaymentFormContent
            formData={formData} setFormData={setFormData} isReadOnly={isReadOnly} contracts={contracts}
            clients={clients} selectedDeal={selectedDeal} deals={deals} onOpenClientModal={onOpenClientModal}
            iframeError={iframeError} setIframeError={setIframeError} dynamicoreSuccess={dynamicoreSuccess}
            setDynamicoreSuccess={setDynamicoreSuccess} iframeLoading={iframeLoading} setIframeLoading={setIframeLoading}
            showSchedule={showSchedule} setShowSchedule={setShowSchedule} iframeId="dynamicore-modal-iframe"
            tenantId={session?.tenantId}
          />
        </div>

        <div className="p-5 md:p-8 bg-slate-50 border-t border-slate-100 flex gap-4">
          <button onClick={onClose} className="px-10 py-4 rounded-2xl font-black uppercase tracking-widest text-[12px] text-slate-400 hover:text-slate-600 transition-all">{t('Cerrar')}</button>
          <div className="flex-1" />
          {!isReadOnly && (
            <button 
              disabled={(formData.method === 'Tarjeta Crédito' || formData.method === 'Tarjeta Débito') && !dynamicoreSuccess}
              onClick={() => onSave({...formData, selectedProductId, serialNumber, selectedDeal})} 
              className={`px-14 py-4 rounded-2xl font-black uppercase tracking-widest text-[12px] shadow-xl transition-all ${((formData.method === 'Tarjeta Crédito' || formData.method === 'Tarjeta Débito') && !dynamicoreSuccess) ? 'bg-slate-200 text-slate-400 shadow-none cursor-not-allowed' : 'bg-blue-600 text-white shadow-blue-600/30 hover:scale-[1.02] active:scale-95'}`}
            >
              {payment && !payment._isFiniquito ? t('Actualizar Pago') : (payment?._isFiniquito ? t('Registrar Finiquito') : t('Registrar Solicitud'))}
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
};

const SmartExcelImportModal = ({ isOpen, onClose, onImportSuccess, tenantId, user }) => {
  const [step, setStep] = useState(1);
  const [file, setFile] = useState(null);
  const [headers, setHeaders] = useState([]);
  const [rawRows, setRawRows] = useState([]);
  const [mapping, setMapping] = useState({});
  const [loading, setLoading] = useState(false);
  const [resultStats, setResultStats] = useState(null);
  const [error, setError] = useState(null);

  const targetFields = [
    { key: 'name', label: 'Nombre del Producto / Modelo', required: true, keywords: ['nombre', 'producto', 'modelo', 'device', 'description', 'descripción', 'item'] },
    { key: 'model', label: 'Modelo (agrupador)', required: false, keywords: ['model', 'modelo base', 'familia', 'linea', 'device model'] },
    { key: 'variant', label: 'Variante (RAM/Color/Almac.)', required: false, keywords: ['variante', 'variant', 'version', 'versión', 'color', 'ram', 'storage', 'almacenamiento', 'capacidad'] },
    { key: 'reference', label: 'Referencia / Código SKU', required: false, keywords: ['referencia', 'sku', 'código', 'codigo', 'ref', 'part', 'id'] },
    { key: 'category', label: 'Categoría', required: false, keywords: ['categoría', 'categoria', 'tipo', 'grupo', 'category'] },
    { key: 'manufacturer', label: 'Marca / Fabricante', required: false, keywords: ['marca', 'fabricante', 'vendor', 'brand', 'make'] },
    { key: 'base_value', label: 'Precio / Costo Base', required: false, keywords: ['precio', 'costo', 'valor', 'monto', 'price', 'cost'] },
    { key: 'serial_number', label: 'Número de Serie (S/N)', required: false, keywords: ['serie', 'sn', 'serial', 'numero de serie', 's/n', 'nro serie'] },
    { key: 'imei1', label: 'IMEI 1 (Dispositivo)', required: false, keywords: ['imei', 'imei1', 'imei 1', 'celular imei'] },
    { key: 'imei2', label: 'IMEI 2 (Opcional Dual SIM)', required: false, keywords: ['imei2', 'imei 2', 'segundo imei'] },
  ];

  const handleFileUpload = async (e) => {
    const uploadedFile = e.target.files[0];
    if (!uploadedFile) return;
    setFile(uploadedFile);
    setError(null);
    setLoading(true);

    try {
      const XLSX = await loadXLSXLib();
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const bstr = evt.target.result;
          const wb = XLSX.read(bstr, { type: 'binary' });
          const wsname = wb.SheetNames[0];
          const ws = wb.Sheets[wsname];
          const data = XLSX.utils.sheet_to_json(ws, { defval: '' });

          if (data.length === 0) {
            setError('El archivo Excel está vacío o no tiene un formato válido.');
            setLoading(false);
            return;
          }

          const detectedHeaders = Object.keys(data[0]);
          setHeaders(detectedHeaders);
          setRawRows(data);

          // Auto-Matching Algorithm
          const initialMapping = {};
          targetFields.forEach(field => {
            const match = detectedHeaders.find(h => {
              const normalized = h.toLowerCase().trim();
              return field.keywords.some(kw => normalized.includes(kw));
            });
            initialMapping[field.key] = match || '';
          });

          setMapping(initialMapping);
          setStep(2);
        } catch (err) {
          console.error(err);
          setError('Error procesando el archivo Excel: ' + err.message);
        } finally {
          setLoading(false);
        }
      };
      reader.readAsBinaryString(uploadedFile);
    } catch (libErr) {
      console.error(libErr);
      setError('Error al cargar el motor de lectura Excel: ' + libErr.message);
      setLoading(false);
    }
  };

  const getMappedItems = () => {
    return rawRows.map(row => {
      const item = {};
      Object.keys(mapping).forEach(targetKey => {
        const excelCol = mapping[targetKey];
        if (excelCol && row[excelCol] !== undefined && row[excelCol] !== '') {
          item[targetKey] = row[excelCol];
        }
      });
      // Force name to be the concatenation of manufacturer (Marca) and model (Modelo)
      const computedName = `${item.manufacturer || ''} ${item.model || ''}`.trim();
      if (computedName) {
        item.name = computedName;
      }
      return item;
    }).filter(item => item.name || item.reference || item.imei1 || item.serial_number);
  };

  const handleConfirmImport = async () => {
    const mappedItems = getMappedItems();
    if (mappedItems.length === 0) {
      setError('No hay elementos válidos para importar. Asigna al menos la columna Nombre o IMEI/Serie.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await axios.post(`${API}/backoffice/products/import-batch`, {
        username: user?.username,
        tenantId,
        items: mappedItems
      });

      if (res.data.success) {
        setResultStats(res.data.stats);
        setStep(4);
      } else {
        setError(res.data.message || 'Error durante la importación masiva.');
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || err.message);
    } finally {
      setLoading(false);
    }
  };

  const resetState = () => {
    setStep(1);
    setFile(null);
    setHeaders([]);
    setRawRows([]);
    setMapping({});
    setResultStats(null);
    setError(null);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl p-8 max-w-2xl w-full shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex justify-between items-center pb-5 border-b border-slate-100 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600">
              <FileSpreadsheet size={24} />
            </div>
            <div>
              <h3 className="text-xl font-black text-slate-900 tracking-tight">{t('Importador Inteligente de Excel')}</h3>
              <p className="text-xs font-semibold text-slate-400">{t('Tenant Activo:')} <span className="text-emerald-600 uppercase font-black">{tenantId}</span></p>
            </div>
          </div>
          <button onClick={() => { resetState(); onClose(); }} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all"><X size={20} /></button>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-100 text-red-600 rounded-2xl text-xs font-bold flex items-center gap-2">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {/* Content Body based on Step */}
        <div className="flex-1 overflow-y-auto space-y-6 pr-2">
          {/* STEP 1: Upload File */}
          {step === 1 && (
            <div className="flex flex-col items-center justify-center p-10 border-2 border-dashed border-slate-200 rounded-3xl bg-slate-50/50 hover:bg-emerald-50/20 hover:border-emerald-300 transition-all text-center group cursor-pointer relative">
              <input type="file" accept=".xlsx, .xls, .csv" onChange={handleFileUpload} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
              <div className="w-16 h-16 bg-white rounded-2xl shadow-sm border border-slate-100 flex items-center justify-center text-emerald-600 mb-4 group-hover:scale-110 transition-all">
                <Upload size={28} />
              </div>
              <h4 className="text-base font-bold text-slate-800 mb-1">{t('Arrastra tu archivo Excel (.xlsx) aquí')}</h4>
              <p className="text-xs font-medium text-slate-400 max-w-sm mb-4">{t('Soporta formatos .xlsx, .xls y .csv con catálogo e identificadores IMEI / Número de Serie.')}</p>
              <span className="px-6 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md shadow-emerald-600/20">{t('Seleccionar Archivo')}</span>
            </div>
          )}

          {/* STEP 2: Column Matcher */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="bg-emerald-50/60 p-4 rounded-2xl border border-emerald-100 text-xs font-semibold text-emerald-900 flex justify-between items-center">
                <span>{t('Leídas')} <strong>{rawRows.length} {t('filas')}</strong> {t('y')} <strong>{headers.length} {t('columnas')}</strong> {t('en')} <em>{file?.name}</em></span>
                <span className="bg-emerald-600 text-white px-2.5 py-1 rounded-lg text-[10px] font-black uppercase">{t('Auto-Match Activado')}</span>
              </div>

              <div className="space-y-4">
                <h4 className="text-sm font-black uppercase tracking-wider text-slate-400">{t('Mapeo de Columnas (Bantos ↔ Excel)')}</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {targetFields.map(field => (
                    <div key={field.key} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex flex-col gap-1.5">
                      <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                        <span>{field.label} {field.required && <span className="text-red-500">*</span>}</span>
                        {mapping[field.key] && <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1"><Check size={12} /> {t('Detectado')}</span>}
                      </label>
                      <select
                        value={mapping[field.key] || ''}
                        onChange={(e) => setMapping({ ...mapping, [field.key]: e.target.value })}
                        className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-emerald-500 transition-all"
                      >
                        <option value="">{t('-- Ignorar este campo --')}</option>
                        {headers.map(h => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Preview */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="text-sm font-black uppercase tracking-wider text-slate-400">{t('Vista Previa (')}{getMappedItems().length} {t('registros válidos)')}</h4>
                <span className="text-xs font-bold text-slate-500">{t('Mapeadas')} {Object.values(mapping).filter(Boolean).length} {t('columnas')}</span>
              </div>

              <div className="border border-slate-200 rounded-2xl overflow-x-auto max-h-60">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-100 text-slate-600 font-bold uppercase tracking-wider sticky top-0">
                    <tr>
                      <th className="p-3">{t('Nombre')}</th>
                      <th className="p-3">{t('Modelo')}</th>
                      <th className="p-3">{t('Referencia')}</th>
                      <th className="p-3">{t('Marca')}</th>
                      <th className="p-3">{t('Precio')}</th>
                      <th className="p-3">{t('IMEI 1 / Serie')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {getMappedItems().slice(0, 5).map((item, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="p-3 font-bold text-slate-900">{item.name || '-'}</td>
                        <td className="p-3 text-slate-700">{item.model || '-'}</td>
                        <td className="p-3 font-mono text-blue-600">{item.reference || '-'}</td>
                        <td className="p-3">{item.manufacturer || '-'}</td>
                        <td className="p-3">${item.base_value || 0}</td>
                        <td className="p-3 font-mono text-emerald-600">{item.imei1 || item.serial_number || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {getMappedItems().length > 5 && (
                <p className="text-[11px] font-semibold text-slate-400 text-center">{t('...y')} {getMappedItems().length - 5} {t('registros más listos para ser procesados.')}</p>
              )}
            </div>
          )}

          {/* STEP 4: Success Result */}
          {step === 4 && resultStats && (
            <div className="flex flex-col items-center justify-center p-8 text-center space-y-4">
              <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 animate-in zoom-in duration-300">
                <Check size={32} />
              </div>
              <h4 className="text-xl font-black text-slate-900">{t('¡Importación Exitosa!')}</h4>
              <p className="text-xs font-semibold text-slate-500 max-w-md">{t('Los registros se guardaron exclusivamente para el tenant')} <span className="text-emerald-600 font-black uppercase">{tenantId}</span>.</p>
              
              <div className="grid grid-cols-3 gap-4 w-full pt-4">
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <p className="text-2xl font-black text-slate-900">{resultStats.productsCount}</p>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">{t('Productos')}</p>
                </div>
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <p className="text-2xl font-black text-emerald-600">{resultStats.devicesCount}</p>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">{t('IMEIs')}</p>
                </div>
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <p className="text-2xl font-black text-blue-600">{resultStats.inventoryCount}</p>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">{t('Series')}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="pt-5 border-t border-slate-100 mt-6 flex justify-between items-center">
          {step === 2 && (
            <>
              <button onClick={() => setStep(1)} className="px-6 py-3 bg-slate-100 text-slate-600 font-bold rounded-xl text-xs uppercase tracking-wider hover:bg-slate-200 transition-all">{t('Atrás')}</button>
              <button onClick={() => setStep(3)} className="px-6 py-3 bg-emerald-600 text-white font-bold rounded-xl text-xs uppercase tracking-wider shadow-md hover:bg-emerald-700 transition-all">{t('Ver Vista Previa')}</button>
            </>
          )}

          {step === 3 && (
            <>
              <button onClick={() => setStep(2)} className="px-6 py-3 bg-slate-100 text-slate-600 font-bold rounded-xl text-xs uppercase tracking-wider hover:bg-slate-200 transition-all">{t('Atrás')}</button>
              <button onClick={handleConfirmImport} disabled={loading} className="px-8 py-3.5 bg-emerald-600 text-white font-black rounded-xl text-xs uppercase tracking-wider shadow-lg shadow-emerald-600/20 hover:scale-105 transition-all flex items-center gap-2">
                {loading ? <RefreshCw size={16} className="animate-spin" /> : <Check size={16} />} {t('Confirmar e Importar (')}{getMappedItems().length})
              </button>
            </>
          )}

          {step === 4 && (
            <button onClick={() => { resetState(); onClose(); onImportSuccess(); }} className="w-full py-3.5 bg-emerald-600 text-white font-black rounded-xl text-xs uppercase tracking-wider shadow-lg shadow-emerald-600/20 hover:bg-emerald-700 transition-all">
              {t('Finalizar y Cerrar')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

const ProductsView = ({ products = [], onEdit, onCreate, onDelete, onImportSuccess, tenantId, user }) => {
  const [filters, setFilters] = useState({
    search: '',
    manufacturer: '',
    model: '',
    variant: '',
    category: '',
    type: ''
  });
  const [quickFilter, setQuickFilter] = useState('all');
  const [importModalOpen, setImportModalOpen] = useState(false);

  const safeProducts = Array.isArray(products) ? products : [];

  // Unique collections for dropdown filters
  const uniqueManufacturers = [...new Set(safeProducts.map(p => p.manufacturer || p.brand).filter(Boolean))].sort();
  const uniqueModels = [...new Set(safeProducts.map(p => p.model).filter(Boolean))].sort();
  const uniqueVariants = [...new Set(safeProducts.map(p => p.variant).filter(Boolean))].sort();
  const uniqueCategories = [...new Set(safeProducts.map(p => p.category).filter(Boolean))].sort();

  // Quick filter count metrics
  const counts = {
    total: safeProducts.length,
    serialized: safeProducts.filter(p => p.is_serialized).length,
    nonSerialized: safeProducts.filter(p => !p.is_serialized).length,
    withVariant: safeProducts.filter(p => p.variant && p.variant.trim() !== '').length,
  };

  const canEdit = user?.role === 'admin' || user?.role === 'superadmin' || user?.role === 'manager' || user?.scopeRole === 'MANAGER' || user?.scope?.role === 'MANAGER' || user?.tenant_id === 'Super Admin Global' || user?.tenantId === 'Super Admin Global';

  const filtered = safeProducts.filter(p => {
    if (!p) return false;

    // Quick tab filter
    if (quickFilter === 'serialized' && !p.is_serialized) return false;
    if (quickFilter === 'non-serialized' && p.is_serialized) return false;
    if (quickFilter === 'with-variant' && (!p.variant || p.variant.trim() === '')) return false;

    // Advanced search filters
    const searchLow = filters.search.toLowerCase();
    const nameMatch = !filters.search || (
      (p.name || '').toLowerCase().includes(searchLow) ||
      (p.reference || p.productReference || '').toLowerCase().includes(searchLow) ||
      (p.model || '').toLowerCase().includes(searchLow) ||
      (p.manufacturer || p.brand || '').toLowerCase().includes(searchLow)
    );

    const mfgMatch = !filters.manufacturer || (p.manufacturer || p.brand || '').toLowerCase() === filters.manufacturer.toLowerCase();
    const modelMatch = !filters.model || (p.model || '').toLowerCase() === filters.model.toLowerCase();
    const variantMatch = !filters.variant || (p.variant || '').toLowerCase() === filters.variant.toLowerCase();
    const categoryMatch = !filters.category || (p.category || '').toLowerCase() === filters.category.toLowerCase();
    const typeMatch = !filters.type || (
      filters.type === 'serialized' ? p.is_serialized :
      filters.type === 'non-serialized' ? !p.is_serialized : true
    );

    return nameMatch && mfgMatch && modelMatch && variantMatch && categoryMatch && typeMatch;
  });

  return (
    <div className="space-y-8">
      <PageHeader 
        title={t('Catálogo de Productos')} 
        subtitle={`${filtered.length} modelos registrados`} 
        action={
          canEdit && (
            <div className="flex gap-3">
              <button 
                onClick={() => setImportModalOpen(true)} 
                className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-emerald-600/20 transition-all active:scale-95"
              >
                <FileSpreadsheet size={16} /> {t('Importar Excel')}
              </button>
              <button 
                onClick={onCreate} 
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-600/20 transition-all active:scale-95"
              >
                <Plus size={16} /> {t('Nuevo Producto')}
              </button>
            </div>
          )
        } 
      />

      {/* Quick Filter Tabs */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => { setQuickFilter('all'); setFilters({ ...filters, type: '' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'all' ? 'bg-slate-900 text-white shadow-lg shadow-slate-900/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Todos los Productos')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>{counts.total}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('serialized'); setFilters({ ...filters, type: 'serialized' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'serialized' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Serializados')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'serialized' ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-700'}`}>{counts.serialized}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('non-serialized'); setFilters({ ...filters, type: 'non-serialized' }); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'non-serialized' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('No Serializados')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'non-serialized' ? 'bg-white/20 text-white' : 'bg-indigo-50 text-indigo-700'}`}>{counts.nonSerialized}</span>
        </button>

        <button
          onClick={() => { setQuickFilter('with-variant'); }}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            quickFilter === 'with-variant' ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Con Variante')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'with-variant' ? 'bg-white/20 text-white' : 'bg-purple-50 text-purple-700'}`}>{counts.withVariant}</span>
        </button>
      </div>

      {/* Advanced Filter Bar Grid */}
      <div className="bg-white p-5 rounded-[28px] border border-slate-100 shadow-sm grid grid-cols-1 md:grid-cols-6 gap-4 items-end">
        <div className="flex flex-col gap-1.5 md:col-span-2">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Búsqueda / SKU / Referencia')}</label>
          <div className="relative">
            <input 
              type="text" 
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all" 
              placeholder={t('Buscar por nombre, SKU o ref...')} 
              value={filters.search} 
              onChange={e => setFilters({...filters, search: e.target.value})} 
            />
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Marca / Fabricante')}</label>
          <select 
            className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
            value={filters.manufacturer} 
            onChange={e => setFilters({...filters, manufacturer: e.target.value})}
          >
            <option value="">{t('Todas las marcas')}</option>
            {uniqueManufacturers.map(m => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Modelo')}</label>
          <select 
            className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
            value={filters.model} 
            onChange={e => setFilters({...filters, model: e.target.value})}
          >
            <option value="">{t('Todos los modelos')}</option>
            {uniqueModels.map(m => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Variante')}</label>
          <select 
            className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
            value={filters.variant} 
            onChange={e => setFilters({...filters, variant: e.target.value})}
          >
            <option value="">{t('Todas las variantes')}</option>
            {uniqueVariants.map(v => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </div>

        <div>
          <button 
            onClick={() => { setQuickFilter('all'); setFilters({ search: '', manufacturer: '', model: '', variant: '', category: '', type: '' }); }}
            className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2"
          >
            <RefreshCw size={14} /> {t('Limpiar Filtros')}
          </button>
        </div>
      </div>

      <Table 
        cols={canEdit ? ['Nombre / Marca', 'Modelo', 'Variante', 'Referencia / SKU', 'Disponibles', 'Categoría', 'Tipo', 'Acciones'] : ['Nombre / Marca', 'Modelo', 'Variante', 'Referencia / SKU', 'Disponibles', 'Categoría', 'Tipo']} 
        rows={filtered} 
        render={p => (
          <>
            <td className="px-8 py-5">
              <p className="font-bold text-slate-800 text-sm">{p.name}</p>
              <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">{p.manufacturer || p.brand || '—'}</p>
            </td>
            <td className="px-8 py-5 text-slate-700 font-bold text-sm">{p.model || <span className="text-slate-300">—</span>}</td>
            <td className="px-8 py-5 text-slate-600 text-sm font-semibold">{p.variant || <span className="text-slate-300">—</span>}</td>
            <td className="px-8 py-5 font-mono text-blue-600 font-bold text-sm">{p.reference || p.productReference || '—'}</td>
            <td className="px-8 py-5">
              <span className={`px-3 py-1 rounded-full text-[12px] font-black ${p.stock_available > 0 ? 'text-emerald-600 bg-emerald-50 border border-emerald-100' : 'text-slate-400 bg-slate-100'}`}>
                {p.stock_available || 0}
              </span>
            </td>
            <td className="px-8 py-5 text-slate-500 font-bold text-xs uppercase tracking-wider">{p.category || t('General')}</td>
            <td className="px-8 py-5">
              <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${p.is_serialized ? 'bg-blue-50 text-blue-600 border border-blue-100' : 'bg-slate-100 text-slate-500'}`}>
                {p.is_serialized ? t('Serializado') : t('No Ser.')}
              </span>
            </td>
            {canEdit && (
              <td className="px-8 py-5">
                <div className="flex items-center gap-2">
                  <button onClick={() => onEdit(p)} className="p-2 hover:bg-blue-50 text-slate-400 hover:text-blue-600 rounded-xl transition-all" title={t('Editar Producto')}><Settings2 size={16} /></button>
                  <button onClick={() => onDelete(p)} className="p-2 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-xl transition-all" title={t('Eliminar Producto')}><Trash2 size={16} /></button>
                </div>
              </td>
            )}
          </>
        )} 
      />

      <SmartExcelImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onImportSuccess={onImportSuccess || (() => {})}
        tenantId={tenantId}
        user={user}
      />
    </div>
  );
};

const DataCollectionView = ({ collections, onEdit, onCreate }) => {
  const [filter, setFilter] = useState('onboarding');
  const filtered = collections.filter(c => c.category === filter);
  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <PageHeader title={t('Colección de Datos')} subtitle={`${filtered.length} flujos configurados`} />
        <div className="flex gap-2 bg-slate-100 p-1.5 rounded-2xl mb-10">
          {['onboarding', 'standalone', 'client-linked'].map(f => (
            <button key={f} onClick={() => setFilter(f)} className={`px-6 py-2.5 rounded-xl text-[12px] font-black uppercase tracking-widest transition-all ${filter === f ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}>{f.charAt(0).toUpperCase() + f.slice(1)}</button>
          ))}
        </div>
      </div>
      <div className="flex justify-end mb-4"><button onClick={onCreate} className="flex items-center gap-2 bg-emerald-600 text-white px-8 py-4 rounded-2xl font-black uppercase tracking-widest text-[12px] shadow-lg shadow-emerald-600/20 hover:scale-105 transition-all"><Plus size={16} /> {t('Nuevo Formulario')}</button></div>
      <Table cols={['Nombre del Flujo', 'Campos', 'Estado', 'Acciones']} rows={filtered} render={c => (<><td className="px-8 py-5 font-bold text-slate-800">{c.name}</td><td className="px-8 py-5 text-slate-400">{(c.questions_json || []).length} {t('campos')}</td><td className="px-8 py-5"><Badge status={c.status} /></td><td className="px-8 py-5"><button onClick={() => onEdit(c)} className="p-2 hover:bg-emerald-50 text-slate-300 hover:text-emerald-600 rounded-lg transition-all"><Settings2 size={16} /></button></td></>)} />
    </div>
  );
};

const SyncView = ({ onSync, loading }) => (
  <div className="space-y-8">
    <PageHeader title={t('Sincronización')} subtitle="Puente de Datos Upya ↔ Bantos" />
    <div className="bg-white p-16 rounded-[40px] border border-slate-100 shadow-sm text-center">
      <div className="w-20 h-20 bg-blue-50 rounded-[28px] flex items-center justify-center mx-auto mb-8"><RefreshCw size={40} className={`text-blue-600 ${loading ? 'animate-spin' : ''}`} /></div>
      <h3 className="text-2xl font-black text-slate-900 tracking-tighter mb-3">{t('Sincronización Maestra')}</h3>
      <p className="text-slate-400 font-medium mb-10 max-w-md mx-auto">{t('Descarga en cascada de Clientes, Contratos, Inventario y Formularios desde el entorno de producción Upya.')}</p>
      <button onClick={onSync} disabled={loading} className="bg-blue-600 text-white px-14 py-5 rounded-2xl font-black uppercase tracking-widest text-[11px] shadow-xl shadow-blue-600/30 hover:scale-105 active:scale-95 transition-all disabled:opacity-50">{loading ? t('Descargando datos...') : t('Iniciar Sincronización')}</button>
    </div>
  </div>
);

const AuditView = ({ audit }) => (
  <div className="space-y-8">
    <PageHeader title={t('Auditoría')} subtitle={`${audit.length} registros de trazabilidad operativa`} />
    <Table cols={['Fecha', 'Usuario', 'Tipo', 'ID Recurso', 'Detalle', 'Estado']} rows={audit} render={r => {
      let detailText = '—';
      let detailFull = '';
      if (r.detalle) {
        const fmt = (obj) => Object.entries(obj || {})
          .filter(([, v]) => v !== null && v !== undefined && v !== '')
          .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · ');
        try {
          const d = typeof r.detalle === 'string' ? JSON.parse(r.detalle) : r.detalle;
          if (typeof d === 'string') detailText = d;
          else if (d && d.summary) {
            detailText = d.summary;
            const extra = fmt(d.fields);
            detailFull = [d.summary, extra, d.ip ? `IP: ${d.ip}` : ''].filter(Boolean).join('\n');
          }
          else if (d && d.errorName) detailText = `${d.resultCode || ''} - ${d.errorName}`;
          else if (d && d.count !== undefined) detailText = `Count: ${d.count}`;
          else if (d && typeof d === 'object') detailText = fmt(d) || '—';
        } catch(e) {
          detailText = String(r.detalle);
        }
      }
      if (!detailFull) detailFull = detailText;
      return (
        <>
          <td className="px-8 py-5 text-slate-400 text-sm">{r.fecha_registro ? new Date(r.fecha_registro).toLocaleString('es-MX') : '—'}</td>
          <td className="px-8 py-5 font-bold">{r.cliente || t('Sistema')}</td>
          <td className="px-8 py-5 font-black text-[12px] uppercase tracking-wider text-blue-600">{r.tipo || t('SYNC')}</td>
          <td className="px-8 py-5 font-mono text-slate-400 text-sm">{r.ref_contrato}</td>
          <td className="px-8 py-5 text-sm text-slate-500 max-w-xs truncate" title={detailFull}>{detailText}</td>
          <td className="px-8 py-5"><Badge status={r.estado} /></td>
        </>
      );
    }} />
  </div>
);

const TrustonicDeviceModal = ({ isOpen, onClose, device, onSave }) => {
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

const TrustonicActionModal = ({ isOpen, onClose, device, actionType, onConfirm, loading }) => {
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

const TrustonicDevicesView = ({ data, logs = [], onSync, syncing, onEdit, onCreate, session, onRefresh }) => {
  const { devices = [], summary = [] } = data;
  const [filters, setFilters] = useState({ imei: '', service: '', status: '', brand: '', model: '' });
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [openMenuImei, setOpenMenuImei] = useState(null);
  const [actionModalState, setActionModalState] = useState({ open: false, device: null, actionType: null });
  const [executingAction, setExecutingAction] = useState(false);
  const _r = (session?.role || '').toLowerCase();
  const _sr = (session?.scope_role || '').toUpperCase();
  const canAct = !(['agent', 'agente', 'manager', 'gerente'].includes(_r) || _sr === 'MANAGER' || _sr === 'AGENT') || _r === 'admin' || _r === 'superadmin';

  const getExpirationText = (device) => {
    if (logs && logs.length > 0) {
      const deviceLogs = logs.filter(l => l.imei1 === device.imei1);
      const logMatch = deviceLogs.find(l => l.comment && l.comment.toLowerCase().includes('hora de caducidad del dispositivo es'));
      if (logMatch) {
        const match = logMatch.comment.match(/hora de caducidad del dispositivo es (.+?)(?:\.|$)/i);
        if (match) return match[1].trim();
      }
    }
    return formatDate(device.expiration_date);
  };

  // Cerrar menú emergente al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = () => setOpenMenuImei(null);
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  const handleOpenActionModal = (actionType, device) => {
    setOpenMenuImei(null);
    setActionModalState({ open: true, device, actionType });
  };

  const handleConfirmActionModal = async (actionData) => {
    setExecutingAction(true);
    try {
      const payload = { ...actionData, tenantId: session?.tenantId };
      const res = await axios.post(`${API}/backoffice/trustonic-actions`, payload);
      if (res.data.success) {
        alert(`✅ Acción "${actionData.action.toUpperCase()}" ejecutada exitosamente para IMEI ${actionData.imei}`);
        setActionModalState({ open: false, device: null, actionType: null });
        if (onRefresh) await onRefresh();
      } else {
        alert(`⚠️ Ocurrió un inconveniente: ${res.data.error || 'No se pudo completar'}`);
      }
    } catch (err) {
      alert(`Error al ejecutar acción Trustonic: ` + (err.response?.data?.error || err.message));
    } finally {
      setExecutingAction(false);
    }
  };

  // Normalizar y filtrar filas de Total o datos inválidos capturados por el scraper
  const normalizedDevices = devices
    .map(d => {
      const serviceKeywords = ['prepago', 'pospago', 'postpago'];
      if (d.imei1 && serviceKeywords.some(k => d.imei1.toLowerCase().includes(k))) {
        return {
          ...d,
          imei1: d.imei2,
          imei2: '—',
          service: d.imei1,
        };
      }
      return d;
    })
    .filter(d => {
      const hasImei = d.imei1 && d.imei1 !== '—' && d.imei1.length > 5;
      const isNotTotal = !d.imei1?.toLowerCase().includes('total');
      return hasImei && isNotTotal;
    });

  // Servicios únicos disponibles
  const availableServices = Array.from(new Set([
    'Prepago', 'Pospago', 'Liberado', 'Inventario', 'Listo para su uso',
    ...normalizedDevices.map(d => d.service).filter(Boolean)
  ])).sort();

  // Marcas únicas disponibles
  const availableBrands = Array.from(new Set(normalizedDevices.map(d => d.brand?.toUpperCase()).filter(Boolean))).sort();

  // Conteos para tabs de navegación rápida
  const counts = {
    total: normalizedDevices.length,
    prepago: normalizedDevices.filter(d => {
      const s = (d.service || '').toLowerCase();
      return s.includes('prepago') || s.includes('prepaid');
    }).length,
    pospago: normalizedDevices.filter(d => {
      const s = (d.service || '').toLowerCase();
      return s.includes('pospago') || s.includes('postpago') || s.includes('postpaid');
    }).length,
    liberado: normalizedDevices.filter(d => {
      const st = (d.status || '').toLowerCase();
      return st.includes('liber') || st.includes('releas');
    }).length,
    inventario: normalizedDevices.filter(d => {
      const s = (d.service || '').toLowerCase();
      const st = (d.status || '').toLowerCase();
      return s.includes('inventario') || st.includes('inactivo') || st.includes('inactive') || st.includes('idle');
    }).length,
  };

  const formatDate = (dateStr) => {
    if (!dateStr || dateStr === '—') return '—';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('es-MX', { month: 'short', day: '2-digit', year: 'numeric' }) + ' ' + d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return dateStr;
    }
  };

  const filteredDevices = normalizedDevices.filter(d => {
    const searchService = filters.service.toLowerCase();
    const deviceService = (d.service || '').toLowerCase();
    const deviceStatus = (d.status || '').toLowerCase();
    const deviceImei1 = (d.imei1 || '').toLowerCase();
    const deviceImei2 = (d.imei2 || '').toLowerCase();
    
    const isPostpagoMatch = searchService === 'pospago' && (deviceService.includes('pospago') || deviceService.includes('postpago') || deviceService.includes('postpaid'));
    const isPrepagoMatch = searchService === 'prepago' && (deviceService.includes('prepago') || deviceService.includes('prepaid'));
    const isLiberadoServiceMatch = searchService === 'liberado' && (deviceStatus.includes('liber') || deviceStatus.includes('releas'));
    const isInventarioMatch = searchService === 'inventario' && (deviceService.includes('inventario') || deviceStatus.includes('inactivo') || deviceStatus.includes('inactive') || deviceStatus.includes('idle'));
    
    const serviceMatch = !filters.service || isPostpagoMatch || isPrepagoMatch || isLiberadoServiceMatch || isInventarioMatch || deviceService.includes(searchService);
    const imeiMatch = !filters.imei || deviceImei1.includes(filters.imei.toLowerCase()) || deviceImei2.includes(filters.imei.toLowerCase());

    const statusMatch = !filters.status || (
      filters.status === 'Liberado' ? (deviceStatus.includes('liber') || deviceStatus.includes('releas')) :
      filters.status === 'Bloqueado' ? (deviceStatus.includes('bloq') || deviceStatus.includes('lock')) :
      filters.status === 'Activo' ? (deviceStatus.includes('activ') || deviceStatus.includes('active') || deviceStatus.includes('finan')) :
      filters.status === 'Inactivo' ? (deviceStatus.includes('inact') || deviceStatus.includes('idle')) :
      filters.status === 'Listo para su uso' ? (deviceStatus.includes('listo') || deviceStatus.includes('ready')) :
      deviceStatus.includes(filters.status.toLowerCase())
    );

    const brandMatch = !filters.brand || (d.brand || '').toLowerCase().includes(filters.brand.toLowerCase());
    const modelMatch = !filters.model || (d.model || '').toLowerCase().includes(filters.model.toLowerCase());

    return serviceMatch && imeiMatch && statusMatch && brandMatch && modelMatch;
  }).sort((a, b) => {
    const tA = a.last_change ? new Date(a.last_change).getTime() : 0;
    const tB = b.last_change ? new Date(b.last_change).getTime() : 0;
    return tB - tA;
  });

  const renderStatusBadge = (statusStr) => {
    const st = (statusStr || '').toLowerCase();
    let label = statusStr || 'Desconocido';
    let colorClass = 'bg-amber-100 text-amber-700';

    if (st.includes('liber') || st.includes('releas')) {
      label = 'Liberado';
      colorClass = 'bg-slate-100 text-slate-700';
    } else if (st.includes('bloq') || st.includes('lock')) {
      label = 'Bloqueado';
      colorClass = 'bg-rose-100 text-rose-700';
    } else if (st.includes('activ') || st.includes('active') || st.includes('finan')) {
      label = 'Activo';
      colorClass = 'bg-emerald-100 text-emerald-700';
    } else if (st.includes('listo') || st.includes('ready')) {
      label = 'Listo para su uso';
      colorClass = 'bg-blue-100 text-blue-700';
    } else if (st.includes('inact') || st.includes('idle') || st.includes('inven')) {
      label = 'Inactivo';
      colorClass = 'bg-amber-100 text-amber-700';
    }

    return (
      <span className={`px-3.5 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${colorClass}`}>
        {label}
      </span>
    );
  };

  return (
    <div className="space-y-8">
      <PageHeader 
        title={t('Dispositivos Trustonic (Smartphones)')} 
        subtitle="Inventario e inspección de seguridad en tiempo real" 
        action={
          <div className="flex gap-3">
            <button 
              onClick={onSync} 
              disabled={syncing || executingAction} 
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-600/20 transition-all active:scale-95 disabled:opacity-50"
            >
              <RefreshCw size={16} className={syncing || executingAction ? 'animate-spin' : ''} /> 
              {syncing ? t('Sincronizando...') : executingAction ? t('Procesando...') : t('Sincronizar Trustonic')}
            </button>
          </div>
        } 
      />

      {/* Tabs de Filtro Rápido */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => setFilters({ ...filters, service: '' })}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            filters.service === '' ? 'bg-slate-900 text-white shadow-lg shadow-slate-900/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Todos los Dispositivos')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${filters.service === '' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>{counts.total}</span>
        </button>

        <button
          onClick={() => setFilters({ ...filters, service: 'Prepago' })}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            filters.service === 'Prepago' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Prepago')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${filters.service === 'Prepago' ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-700'}`}>{counts.prepago}</span>
        </button>

        <button
          onClick={() => setFilters({ ...filters, service: 'Pospago' })}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            filters.service === 'Pospago' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Pospago')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${filters.service === 'Pospago' ? 'bg-white/20 text-white' : 'bg-indigo-50 text-indigo-700'}`}>{counts.pospago}</span>
        </button>

        <button
          onClick={() => setFilters({ ...filters, service: 'Liberado' })}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            filters.service === 'Liberado' ? 'bg-teal-600 text-white shadow-lg shadow-teal-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Liberados')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${filters.service === 'Liberado' ? 'bg-white/20 text-white' : 'bg-teal-50 text-teal-700'}`}>{counts.liberado}</span>
        </button>

        <button
          onClick={() => setFilters({ ...filters, service: 'Inventario' })}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
            filters.service === 'Inventario' ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
          }`}
        >
          <span>{t('Inventario / Inactivo')}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${filters.service === 'Inventario' ? 'bg-white/20 text-white' : 'bg-amber-50 text-amber-700'}`}>{counts.inventario}</span>
        </button>
      </div>

      {/* Barra de Filtros Avanzada tipo Portal Trustonic */}
      <div className="bg-white p-5 rounded-[28px] border border-slate-100 shadow-sm grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('IMEI')}</label>
          <div className="relative">
            <input 
              type="text" 
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all" 
              placeholder="000000000000000" 
              value={filters.imei} 
              onChange={e => setFilters({...filters, imei: e.target.value})} 
            />
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Servicio')}</label>
          <select 
            className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
            value={filters.service} 
            onChange={e => setFilters({...filters, service: e.target.value})}
          >
            <option value="">{t('Todos los servicios')}</option>
            {availableServices.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Marca')}</label>
          <select 
            className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
            value={filters.brand} 
            onChange={e => setFilters({...filters, brand: e.target.value})}
          >
            <option value="">{t('Todas las marcas')}</option>
            {availableBrands.map(b => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Estado Actual')}</label>
          <select 
            className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all"
            value={filters.status} 
            onChange={e => setFilters({...filters, status: e.target.value})}
          >
            <option value="">{t('Todos los estados')}</option>
            <option value="Activo">{t('Activo')}</option>
            <option value="Bloqueado">{t('Bloqueado')}</option>
            <option value="Liberado">{t('Liberado')}</option>
            <option value="Inactivo">{t('Inactivo')}</option>
            <option value="Listo para su uso">{t('Listo para su uso')}</option>
          </select>
        </div>

        <div>
          <button 
            onClick={() => setFilters({ imei: '', service: '', status: '', brand: '', model: '' })}
            className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2"
          >
            <RefreshCw size={14} /> {t('Limpiar Filtros')}
          </button>
        </div>
      </div>

      {/* Tabla de Dispositivos tipo Trustonic Portal */}
      <Table 
        cols={['IMEI 1', 'IMEI 2', 'Servicio', 'Estado actual', 'Marca', 'Modelo', 'Fecha de caducidad', 'Última conexión', ...(canAct ? ['Acciones'] : [])]} 
        rows={filteredDevices} 
        render={d => (
          <>
            <td className="px-8 py-5 font-mono text-sm font-bold text-blue-600">{d.imei1}</td>
            <td className="px-8 py-5 font-mono text-sm text-slate-400">{d.imei2 || '—'}</td>
            <td className="px-8 py-5 text-xs font-black uppercase tracking-wider text-slate-700">
              <span className={`px-3 py-1 rounded-lg ${
                (d.service || '').toLowerCase().includes('pospago') ? 'bg-indigo-50 text-indigo-700' :
                (d.service || '').toLowerCase().includes('prepago') ? 'bg-blue-50 text-blue-700' :
                'bg-slate-100 text-slate-600'
              }`}>
                {d.service || t('Desconocido')}
              </span>
            </td>
            <td className="px-8 py-5">
              {renderStatusBadge(d.status)}
            </td>
            <td className="px-8 py-5 font-black text-sm uppercase text-slate-800">{d.brand || '—'}</td>
            <td className="px-8 py-5 text-slate-600 font-bold text-sm">{d.model || '—'}</td>
            <td className="px-8 py-5 text-xs text-slate-500 font-bold max-w-[200px] leading-relaxed truncate whitespace-normal">{getExpirationText(d)}</td>
            <td className="px-8 py-5 text-xs text-slate-500 font-bold">{formatDate(d.last_connection)}</td>
            {canAct && <td className="px-8 py-5">
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => setSelectedDevice(d)} 
                  className="p-2 bg-slate-50 hover:bg-blue-50 text-slate-400 hover:text-blue-600 rounded-xl transition-all border border-slate-100"
                  title={t('Ver Detalle')}
                >
                  <Eye size={16} />
                </button>
                <button 
                  onClick={() => onEdit(d)} 
                  className="p-2 bg-slate-50 hover:bg-blue-50 text-slate-400 hover:text-blue-600 rounded-xl transition-all border border-slate-100"
                  title={t('Editar Dispositivo')}
                >
                  <Edit size={16} />
                </button>

                {/* Menú Tres Puntos (...) Acciones API Trustonic */}
                <div className="relative inline-block text-left">
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenMenuImei(openMenuImei === d.imei1 ? null : d.imei1);
                    }} 
                    className={`p-2 rounded-xl transition-all border ${
                      openMenuImei === d.imei1 ? 'bg-blue-600 text-white border-blue-600 shadow-md' : 'bg-slate-50 hover:bg-blue-50 text-slate-600 hover:text-blue-600 border-slate-100'
                    }`}
                    title={t('Opciones Trustonic')}
                  >
                    <MoreVertical size={16} />
                  </button>

                  {openMenuImei === d.imei1 && (
                    <div 
                      className="absolute right-0 mt-2 w-52 bg-white rounded-2xl shadow-2xl border border-slate-100 z-50 py-2 divide-y divide-slate-100 text-left font-bold text-xs"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="px-3 py-1.5 text-[9px] font-black uppercase text-slate-400 tracking-wider">{t('Acciones Trustonic')}</div>
                      <div className="py-1">
                        <button 
                          onClick={() => handleOpenActionModal('lock', d)} 
                          className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-rose-50 text-slate-700 hover:text-rose-600 transition-colors"
                        >
                          <Lock size={14} className="text-rose-500" /> {t('Lock (Bloquear)')}
                        </button>
                        <button 
                          onClick={() => handleOpenActionModal('unlock', d)} 
                          className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-emerald-50 text-slate-700 hover:text-emerald-600 transition-colors"
                        >
                          <Unlock size={14} className="text-emerald-500" /> {t('UnLock (Desbloquear)')}
                        </button>
                        {/* <button 
                          onClick={() => handleOpenActionModal('inhabilitar', d)} 
                          className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-amber-50 text-slate-700 hover:text-amber-600 transition-colors"
                        >
                          <Ban size={14} className="text-amber-500" /> Inhabilitar
                        </button> */}
                        <button 
                          onClick={() => handleOpenActionModal('liberar', d)} 
                          className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-indigo-50 text-slate-700 hover:text-indigo-600 transition-colors"
                        >
                          <CheckCircle2 size={14} className="text-indigo-500" /> {t('Liberar')}
                        </button>
                      </div>
                      <div className="py-1">
                        <button 
                          onClick={() => handleOpenActionModal('notificar', d)} 
                          className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-blue-50 text-slate-700 hover:text-blue-600 transition-colors"
                        >
                          <Bell size={14} className="text-blue-500" /> {t('Notificar')}
                        </button>
                        <button 
                          onClick={() => handleOpenActionModal('pin_unlock', d)} 
                          className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-cyan-50 text-slate-700 hover:text-cyan-600 transition-colors"
                        >
                          <KeyRound size={14} className="text-cyan-500" /> {t('PIN Unlock')}
                        </button>
                        <button 
                          onClick={() => handleOpenActionModal('lock_message', d)} 
                          className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-purple-50 text-slate-700 hover:text-purple-600 transition-colors"
                        >
                          <MessageSquare size={14} className="text-purple-500" /> {t('Lock Message')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </td>}
          </>
        )} 
      />

      {/* Modal de Confirmación y Comentarios para Acciones API Trustonic */}
      <TrustonicActionModal 
        isOpen={actionModalState.open}
        onClose={() => setActionModalState({ open: false, device: null, actionType: null })}
        device={actionModalState.device}
        actionType={actionModalState.actionType}
        onConfirm={handleConfirmActionModal}
        loading={executingAction}
      />

      {/* Modal Detalle de Dispositivo */}
      {selectedDevice && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[32px] w-full max-w-lg shadow-2xl p-8 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-xl font-black text-slate-900">{t('Detalle de Dispositivo')}</h3>
                <p className="text-xs text-slate-400 font-bold font-mono mt-0.5">{selectedDevice.imei1}</p>
              </div>
              <button onClick={() => setSelectedDevice(null)} className="p-2 text-slate-400 hover:text-slate-700 rounded-xl bg-slate-50"><X size={18} /></button>
            </div>
            <div className="space-y-4 text-sm font-bold text-slate-700">
              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl">
                <div>
                  <p className="text-[10px] font-black uppercase text-slate-400">{t('IMEI 1')}</p>
                  <p className="font-mono text-blue-600">{selectedDevice.imei1}</p>
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase text-slate-400">{t('IMEI 2')}</p>
                  <p className="font-mono text-slate-500">{selectedDevice.imei2 || '—'}</p>
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase text-slate-400">{t('Servicio')}</p>
                  <p>{selectedDevice.service || '—'}</p>
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase text-slate-400">{t('Estado Actual')}</p>
                  <p className="text-emerald-600">{selectedDevice.status || '—'}</p>
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase text-slate-400">{t('Marca')}</p>
                  <p>{selectedDevice.brand || '—'}</p>
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase text-slate-400">{t('Modelo')}</p>
                  <p>{selectedDevice.model || '—'}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-[10px] font-black uppercase text-slate-400">{t('Fecha de caducidad')}</p>
                  <p>{getExpirationText(selectedDevice)}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-[10px] font-black uppercase text-slate-400">{t('Última Conexión')}</p>
                  <p>{formatDate(selectedDevice.last_connection)}</p>
                </div>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button onClick={() => setSelectedDevice(null)} className="bg-blue-600 text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest">{t('Cerrar')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const TermsView = ({ deals, onEdit, onCreate, onDelete }) => (
  <div className="space-y-8">
    <PageHeader 
      title={t('Términos & Condiciones (Deals)')} 
      subtitle="Gobernanza de planes financieros y términos de venta de Upya" 
    />
    
    <div className="grid grid-cols-3 gap-6 mb-8">
      <div className="bg-white p-5 md:p-8 rounded-[32px] border border-slate-100 shadow-sm flex items-center gap-6">
        <div className="w-14 h-14 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600"><ShieldCheck size={28} /></div>
        <div>
          <p className="text-[12px] font-black text-slate-400 uppercase tracking-widest">{t('Planes de Contado')}</p>
          <p className="text-2xl font-black text-slate-800">{deals.filter(d => d.type === 'Contado' || d.type === 'Fijo' || d.type === 'PAYG').length}</p>
        </div>
      </div>
      <div className="bg-white p-5 md:p-8 rounded-[32px] border border-slate-100 shadow-sm flex items-center gap-6">
        <div className="w-14 h-14 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600"><CreditCard size={28} /></div>
        <div>
          <p className="text-[12px] font-black text-slate-400 uppercase tracking-widest">{t('Planes a Crédito')}</p>
          <p className="text-2xl font-black text-slate-800">{deals.filter(d => d.type === 'Crédito' || d.type === 'Abono' || d.type === 'INSTALMENTS').length}</p>
        </div>
      </div>
      <div className="bg-white p-5 md:p-8 rounded-[32px] border border-slate-100 shadow-sm flex items-center gap-6">
        <div className="w-14 h-14 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-600"><Tag size={28} /></div>
        <div>
          <p className="text-[12px] font-black text-slate-400 uppercase tracking-widest">{t('Total Planes')}</p>
          <p className="text-2xl font-black text-slate-800">{deals.length}</p>
        </div>
      </div>
    </div>

    <div className="bg-white rounded-[40px] border border-slate-100 shadow-sm overflow-hidden">
      <div className="p-5 md:p-8 border-b border-slate-50 bg-slate-50/30 flex justify-between items-center">
        <p className="text-[11px] font-black text-slate-500 uppercase tracking-widest">{t('Listado de Términos (Homologado con Upya)')}</p>
        <button onClick={onCreate} className="flex items-center gap-2 bg-blue-600 text-white px-6 py-2.5 rounded-2xl font-black uppercase tracking-widest text-[11px] shadow-lg shadow-blue-600/20 hover:scale-105 transition-all"><Plus size={14} /> {t('Nuevo Término')}</button>
      </div>
      <Table 
        cols={['Tipo', 'Nombre del Plan', 'Estado', 'Acciones']} 
        rows={deals} 
        render={d => (
          <>
            <td className="px-8 py-5">
              <span className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider ${(d.type === 'PAYG' || d.type === 'Fijo' || d.type === 'Contado') ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600'}`}>{d.type}</span>
            </td>
            <td className="px-8 py-5 font-bold text-slate-800">{d.name}</td>
            <td className="px-8 py-5">
              <div className="flex items-center gap-2 font-black text-[12px] uppercase tracking-wider text-emerald-600">
                <div className="w-2 h-2 rounded-full bg-emerald-500" />
                {d.status || t('Active')}
              </div>
            </td>
            <td className="px-8 py-5">
              <div className="flex items-center gap-2">
                <button onClick={() => onEdit(d)} className="p-2 hover:bg-blue-50 text-slate-300 hover:text-blue-600 rounded-lg transition-all"><Settings2 size={16} /></button>
                <button onClick={() => onDelete(d)} className="p-2 hover:bg-red-50 text-slate-300 hover:text-red-600 rounded-lg transition-all"><Trash2 size={16} /></button>
              </div>
            </td>
          </>
        )} 
        renderMobile={d => (
          <div className="bg-white p-6 rounded-2xl border border-slate-100 flex flex-col gap-4">
            <div className="flex justify-between items-start">
              <div className="space-y-1">
                <p className="font-bold text-slate-800">{d.name}</p>
              </div>
              <span className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider ${(d.type === 'PAYG' || d.type === 'Fijo' || d.type === 'Contado') ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600'}`}>{d.type}</span>
            </div>
            <div className="flex justify-between items-center pt-4 border-t border-slate-50">
              <div className="flex items-center gap-2 font-black text-[11px] uppercase tracking-wider text-emerald-600">
                <div className="w-2 h-2 rounded-full bg-emerald-500" />
                {d.status || t('Active')}
              </div>
              <div className="flex gap-2">
                <button onClick={() => onEdit(d)} className="p-2 hover:bg-blue-50 text-slate-300 hover:text-blue-600 rounded-lg transition-all"><Settings2 size={16} /></button>
                <button onClick={() => onDelete(d)} className="p-2 hover:bg-red-50 text-slate-300 hover:text-red-600 rounded-lg transition-all"><Trash2 size={16} /></button>
              </div>
            </div>
          </div>
        )}
      />
    </div>
  </div>
);

// --- TRUSTONIC LOGS VIEW ---
const TrustonicLogsView = ({ data, onSync, syncing }) => {
  const [filters, setFilters] = useState({ brand: '', model: '', imei1: '' });

  const columns = [
    { key: 'brand', label: 'Marca' },
    { key: 'model', label: 'Modelo' },
    { key: 'imei1', label: 'IMEI1' },
    { key: 'registration_date', label: 'Fecha Registro', type: 'date' },
    { key: 'status', label: 'Status' },
    { key: 'last_active', label: 'Última Fecha Activo', type: 'date' },
    { key: 'operation_type', label: 'Última Operación' },
    { key: 'comment', label: 'Causa | Comentario | Mensaje' }
  ];

  const formatDate = (dateStr) => {
    if (!dateStr) return '---';
    return new Date(dateStr).toLocaleString('es-MX', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const filteredData = data.filter(item => {
    return (
      (item.brand || '').toLowerCase().includes(filters.brand.toLowerCase()) &&
      (item.model || '').toLowerCase().includes(filters.model.toLowerCase()) &&
      (item.imei1 || '').toLowerCase().includes(filters.imei1.toLowerCase())
    );
  });

  return (
    <div className="flex flex-col gap-3 md:gap-5 md:p-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <PageHeader 
        title={t('Auditoría de Dispositivos')} 
        subtitle="Movimientos y operaciones registradas en Trustonic" 
        action={
          <button 
            onClick={onSync} 
            disabled={syncing} 
            className="flex items-center gap-3 bg-blue-600 hover:bg-blue-700 text-white px-8 py-4 rounded-[20px] font-black text-sm uppercase tracking-widest shadow-xl shadow-blue-600/20 transition-all active:scale-95 disabled:opacity-50"
          >
            <RefreshCw size={18} className={syncing ? 'animate-spin' : ''} />
            {syncing ? t('Sincronizando...') : t('Sincronizar Movimientos')}
          </button>
        } 
      />

      {/* Barra de Filtros */}
      <div className="bg-slate-50/50 p-6 rounded-[24px] border border-slate-100 flex flex-wrap gap-6 items-end">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">{t('Buscar por Marca')}</label>
          <div className="relative">
            <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              type="text" 
              placeholder={t('Ej: Samsung...')} 
              value={filters.brand}
              onChange={e => setFilters({...filters, brand: e.target.value})}
              className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>
        </div>
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">{t('Buscar por Modelo')}</label>
          <div className="relative">
            <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              type="text" 
              placeholder={t('Ej: Galaxy A54...')} 
              value={filters.model}
              onChange={e => setFilters({...filters, model: e.target.value})}
              className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>
        </div>
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1">{t('Buscar por IMEI1')}</label>
          <div className="relative">
            <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              type="text" 
              placeholder={t('Ingrese IMEI...')} 
              value={filters.imei1}
              onChange={e => setFilters({...filters, imei1: e.target.value})}
              className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>
        </div>
        <button 
          onClick={() => setFilters({ brand: '', model: '', imei1: '' })}
          className="px-6 py-3 text-[11px] font-black uppercase tracking-widest text-slate-400 hover:text-rose-600 transition-colors"
        >
          {t('Limpiar')}
        </button>
      </div>

      <div className="bg-white rounded-[32px] border-2 border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50">
                {columns.map(col => (
                  <th key={col.key} className="px-6 py-5 text-[11px] font-black uppercase tracking-widest text-slate-400 border-b-2 border-slate-100">
                    {t(col.label)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-slate-50">
              {filteredData.map((row, idx) => (
                <tr key={idx} className="hover:bg-blue-50/30 transition-colors group">
                  <td className="px-6 py-5">
                    <span className="font-bold text-slate-900">{row.brand || '---'}</span>
                  </td>
                  <td className="px-6 py-5 text-slate-600 font-medium">{row.model || '---'}</td>
                  <td className="px-6 py-5 font-mono text-[13px] text-blue-600 font-bold">{row.imei1}</td>
                  <td className="px-6 py-5 text-slate-500 text-sm">{formatDate(row.registration_date)}</td>
                  <td className="px-6 py-5">
                    <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-tighter ${
                      row.status === 'Activo' ? 'bg-emerald-100 text-emerald-700' : 
                      row.status === 'Bloqueado' ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {row.status}
                    </span>
                  </td>
                  <td className="px-6 py-5 text-slate-500 text-sm">{formatDate(row.last_active)}</td>
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-blue-500" />
                      <span className="text-slate-900 font-bold text-sm">{row.operation_type}</span>
                    </div>
                  </td>
                  <td className="px-6 py-5 text-slate-500 italic text-sm">{row.comment}</td>
                </tr>
              ))}
              {filteredData.length === 0 && (
                <tr>
                  <td colSpan={columns.length} className="px-6 py-20 text-center text-slate-400 font-medium italic">
                    {data.length === 0 ? t('No se han registrado movimientos todavía.') : t('No se encontraron resultados para los filtros aplicados.')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const UsersView = ({ users, structure, session, refreshData }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [userFormData, setUserFormData] = useState({
    contact_name: '',
    email: '',
    username: '',
    password: '',
    org_id: '',
    scope_role: 'STAFF'
  });

  const handleOpenNew = () => {
    setEditingUser(null);
    setUserFormData({
      contact_name: '',
      email: '',
      username: '',
      password: '',
      org_id: '',
      scope_role: 'STAFF'
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (u) => {
    setEditingUser(u);
    setUserFormData({
      contact_name: u.contact_name || '',
      email: u.email || '',
      username: u.username || '',
      password: '',
      org_id: u.org_id || '',
      scope_role: u.scope_role || 'STAFF'
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const cleanUsername = userFormData.username.trim();
    if (!cleanUsername) {
      return alert('El nombre de usuario es obligatorio.');
    }
    if (!editingUser?.id && !userFormData.password) {
      return alert('La contraseña es requerida para nuevos usuarios.');
    }

    const payload = {
      contact_name: userFormData.contact_name,
      email: userFormData.email,
      username: cleanUsername,
      password: userFormData.password || undefined,
      org_id: userFormData.org_id || null,
      scope_role: userFormData.scope_role,
      tenantId: session?.tenantId || session?.tenant_id || localStorage.getItem('tenantId')
    };

    try {
      if (editingUser?.id) {
        await axios.put(`${API}/backoffice/users/${editingUser.id}`, payload);
      } else {
        await axios.post(`${API}/backoffice/users`, payload);
      }
      setModalOpen(false);
      refreshData();
    } catch (err) {
      alert('Error guardando usuario: ' + (err.response?.data?.error || err.response?.data?.message || err.message));
    }
  };

  const handleDelete = async (id, name) => {
    if(!confirm(`¿Seguro que deseas eliminar al usuario ${name}?`)) return;
    const tenantId = session?.tenantId || session?.tenant_id || localStorage.getItem('tenantId');
    try {
      await axios.delete(`${API}/backoffice/users/${id}?tenantId=${tenantId}`);
      refreshData();
    } catch (err) {
      alert('Error eliminando usuario: ' + (err.response?.data?.error || err.message));
    }
  };

  return (
    <div className="space-y-8 pb-20">
      <PageHeader 
        title={t('Gestión de Usuarios')} 
        subtitle="Administra los accesos y asigna usuarios a la estructura organizacional"
        action={
          <button onClick={handleOpenNew} className="bg-blue-600 text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-600/30 hover:scale-105 transition-all flex items-center gap-2">
            <Plus size={16} /> {t('Nuevo Usuario')}
          </button>
        }
      />

      <Table
        cols={['Contacto', 'Usuario', 'Nodo Asignado', 'Rol de Nodo', 'Acciones']}
        rows={users}
        render={u => (
          <>
            <td className="px-8 py-5">
              <p className="font-bold text-slate-700 text-sm">{u.contact_name || u.username || t('Sin Nombre')}</p>
              <p className="text-xs text-slate-400 font-medium">{u.email || t('Sin correo registrado')}</p>
            </td>
            <td className="px-8 py-5">
              <p className="font-mono text-blue-600 font-bold text-xs">{u.username || 'N/A'}</p>
            </td>
            <td className="px-8 py-5">
              {u.org_name ? (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 font-bold text-xs">
                  <Store size={14} /> {u.org_name}
                </div>
              ) : <span className="text-slate-300 font-bold text-xs italic">{t('Sin Asignar')}</span>}
            </td>
            <td className="px-8 py-5">
              <span className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg ${u.scope_role === 'MANAGER' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600'}`}>
                {u.scope_role || u.global_role || 'N/A'}
              </span>
            </td>
            <td className="px-8 py-5 text-right">
              <div className="flex items-center justify-end gap-1">
                <button onClick={() => handleOpenEdit(u)} className="p-2 hover:bg-blue-50 hover:text-blue-600 rounded-xl text-slate-400 transition-all" title={t('Editar')}><Edit size={16}/></button>
                <button onClick={() => handleDelete(u.id, u.contact_name || u.username)} className="p-2 hover:bg-rose-50 hover:text-rose-600 rounded-xl text-slate-400 transition-all" title={t('Eliminar')}><Trash2 size={16}/></button>
              </div>
            </td>
          </>
        )}
        renderMobile={u => (
          <div className="bg-white p-6 rounded-2xl border border-slate-100 space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <p className="font-bold text-slate-700 text-base">{u.contact_name || u.username || t('Sin Nombre')}</p>
                <p className="font-mono text-blue-600 font-bold text-xs mt-0.5">{u.username || 'N/A'}</p>
              </div>
              <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-lg ${u.scope_role === 'MANAGER' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600'}`}>
                {u.scope_role || u.global_role || 'N/A'}
              </span>
            </div>
            <div className="pt-4 border-t border-slate-50 flex justify-between items-center">
              <div className="flex flex-col gap-1">
                <span className="text-xs text-slate-400 font-medium">{u.email || t('Sin correo')}</span>
                {u.org_name ? (
                  <div className="inline-flex items-center gap-1.5 text-slate-500 font-bold text-xs">
                    <Store size={12} /> {u.org_name}
                  </div>
                ) : <span className="text-slate-300 font-bold text-xs italic">{t('Sin Asignar')}</span>}
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => handleOpenEdit(u)} className="p-2.5 bg-slate-50 hover:bg-blue-50 hover:text-blue-600 rounded-xl text-slate-400 transition-all"><Edit size={16}/></button>
                <button onClick={() => handleDelete(u.id, u.contact_name || u.username)} className="p-2.5 bg-slate-50 hover:bg-rose-50 hover:text-rose-600 rounded-xl text-slate-400 transition-all"><Trash2 size={16}/></button>
              </div>
            </div>
          </div>
        )}
      />

      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-0 md:p-4">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-[40px] w-full max-w-lg shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
              <div className="p-5 md:p-8 border-b border-slate-100 flex items-center justify-between shrink-0">
                <div>
                  <h3 className="text-2xl font-black tracking-tight text-slate-900">
                    {editingUser ? t('Editar Usuario') : t('Asignar Rol de Usuario')}
                  </h3>
                  <p className="text-slate-400 font-bold text-xs mt-1">
                    {editingUser ? `Configurando acceso de ${editingUser.contact_name || editingUser.username}` : t('Crea y asigna permisos a un nuevo usuario')}
                  </p>
                </div>
                <button onClick={() => setModalOpen(false)} className="w-10 h-10 bg-slate-50 text-slate-400 rounded-2xl flex items-center justify-center hover:bg-slate-100 hover:text-slate-700 transition-colors"><X size={20} /></button>
              </div>
              <div className="p-5 md:p-8 space-y-6 overflow-y-auto">
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">{t('Nombre Completo')}</label>
                      <input 
                        required 
                        value={userFormData.contact_name} 
                        onChange={e => setUserFormData({ ...userFormData, contact_name: e.target.value })}
                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 mt-1 font-bold outline-none focus:border-blue-600 transition-all" 
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">{t('Email')}</label>
                      <input 
                        type="email" 
                        value={userFormData.email} 
                        onChange={e => setUserFormData({ ...userFormData, email: e.target.value })}
                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 mt-1 font-bold outline-none focus:border-blue-600 transition-all" 
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">{t('Usuario')}</label>
                      <input 
                        required 
                        readOnly={!!editingUser?.id} 
                        value={userFormData.username} 
                        onChange={e => setUserFormData({ ...userFormData, username: e.target.value })}
                        autoComplete="off" 
                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 mt-1 font-bold outline-none focus:border-blue-600 transition-all read-only:bg-slate-200 read-only:text-slate-500" 
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">
                        {t('Contraseña')} {editingUser?.id ? t('(Dejar en blanco para no cambiar)') : ''}
                      </label>
                      <input 
                        type="password" 
                        placeholder={editingUser?.id ? "••••••••" : t('Ingresa contraseña...')} 
                        required={!editingUser?.id} 
                        value={userFormData.password} 
                        onChange={e => setUserFormData({ ...userFormData, password: e.target.value })}
                        autoComplete="new-password" 
                        className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 mt-1 font-bold outline-none focus:border-blue-600 transition-all" 
                      />
                    </div>
                  </div>
                  
                  <div className="pt-4 border-t border-slate-100 space-y-4">
                    <h4 className="text-xs font-black uppercase tracking-widest text-slate-800">{t('Asignación de Rol Organizacional')}</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">{t('Nodo Asignado (Tienda/Sucursal)')}</label>
                        <select 
                          value={userFormData.org_id} 
                          onChange={e => setUserFormData({ ...userFormData, org_id: e.target.value })}
                          className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 mt-1 font-bold outline-none focus:border-blue-600 transition-all"
                        >
                          <option value="">{t('-- Sin Asignar --')}</option>
                          {structure.map(s => (
                            <option key={s.id} value={s.id}>{s.name} ({s.type})</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">{t('Nivel de Acceso (Rol)')}</label>
                        <select 
                          value={userFormData.scope_role} 
                          onChange={e => setUserFormData({ ...userFormData, scope_role: e.target.value })}
                          className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 mt-1 font-bold outline-none focus:border-blue-600 transition-all"
                        >
                          <option value="STAFF">{t('Vendedor / Staff')}</option>
                          <option value="MANAGER">{t('Gerente / Manager')}</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
                <button type="button" onClick={handleSave} className="w-full bg-blue-600 text-white font-black text-sm uppercase tracking-widest py-4 rounded-2xl shadow-lg shadow-blue-600/30 hover:bg-blue-700 transition-all shrink-0">
                  {t('Guardar Usuario')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const OrgTreeNode = ({ node, items, level = 0, onEdit, onDelete, users = [] }) => {
  const children = items.filter(item => item.parent_id === node.id);
  const [isExpanded, setIsExpanded] = useState(level < 1);
  const hasChildren = children.length > 0;

  const icons = { 'Administración': Globe, 'Manager': Building2, 'Agente': Users };
  const Icon = icons[node.type] || Building2;
  
  const colors = {
    'Administración': 'text-blue-600',
    'Manager': 'text-amber-600',
    'Agente': 'text-emerald-600',
  };
  const color = colors[node.type] || 'text-slate-400';

  const childLabels = {
    COUNTRY: 'Regiones',
    REGION: 'Sucursales',
    BRANCH: 'Tiendas',
    'Manager': 'Agentes',
    'Agente': 'Hijos'
  };
  const childLabel = childLabels[node.type] || 'Hijos';

  const assignedUser = users.find(u => u.id === node.user_id);
  const responsibleName = assignedUser ? (assignedUser.contact_name || assignedUser.username) : (node.administrator || 'Sin Responsable');

  return (
    <div className="space-y-2">
      <div 
        className={`flex items-center gap-4 p-4 rounded-[28px] border transition-all ${isExpanded ? 'bg-white border-slate-200 shadow-sm' : 'bg-slate-50/50 border-transparent hover:bg-white hover:border-slate-100'}`}
        style={{ marginLeft: `${level * 24}px` }}
      >
        <button 
          onClick={() => setIsExpanded(!isExpanded)}
          className={`p-1.5 rounded-lg transition-all ${hasChildren ? 'hover:bg-slate-100' : 'opacity-0 cursor-default'}`}
        >
          {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </button>
        
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center bg-white shadow-sm border border-slate-100 ${color}`}>
          <Icon size={18} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 overflow-hidden flex-wrap">
            <h4 className="font-black text-slate-800 text-sm tracking-tight leading-none truncate">{node.name}</h4>
            <span className={`text-[8px] font-black uppercase tracking-[0.15em] px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-400 shrink-0`}>
              {node.type}
            </span>
            {Boolean(node.is_central_store) && (
              <span className="text-[8px] font-black uppercase tracking-[0.15em] px-2 py-0.5 rounded-md bg-amber-100 text-amber-700 border border-amber-300 shrink-0 flex items-center gap-1">
                {t('Central de Transferencias')}
              </span>
            )}
          </div>
          <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-1 truncate">
            {responsibleName} • {node.upya_id}
          </p>
        </div>

        <div className="flex items-center gap-4 pr-2">
          <div className="text-right shrink-0">
            <p className="text-[8px] font-black uppercase tracking-widest text-slate-300">{childLabel}</p>
            <p className="text-[11px] font-black text-slate-700 leading-none mt-0.5">{children.length}</p>
          </div>
          <button onClick={() => onEdit(node)} className="p-2 hover:bg-blue-50 hover:text-blue-600 rounded-xl text-slate-400 transition-all"><Edit size={14} /></button>
          <button onClick={() => { if(confirm(`¿Eliminar el nodo ${node.name}? Los nodos hijos quedarán sin padre.`)) onDelete(node.id); }} className="p-2 hover:bg-red-50 hover:text-red-600 rounded-xl text-slate-400 transition-all"><Trash2 size={14} /></button>
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && hasChildren && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            {children.map(child => (
              <OrgTreeNode key={child.id} node={child} items={items} level={level + 1} users={users} onEdit={onEdit} onDelete={onDelete} />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const OrganizationView = ({ structure, session, refreshData, users = [] }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingNode, setEditingNode] = useState(null);
  const [nodeType, setNodeType] = useState('Manager');
  
  const rootNodes = (structure || []).filter(item => !item.parent_id);

  const handleSave = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = Object.fromEntries(fd.entries());
    
    if (!payload.name || payload.name.trim() === '') {
      alert('El nombre del nodo no puede estar en blanco.');
      return;
    }
    payload.name = payload.name.trim();
    payload.tenantId = session.tenantId;
    payload.is_central_store = payload.is_central_store === 'on' || payload.is_central_store === 'true' || payload.is_central_store === true;

    try {
      if (editingNode?.id) {
        await axios.put(`${API}/backoffice/org-structure/${editingNode.id}`, payload);
      } else {
        await axios.post(`${API}/backoffice/org-structure`, payload);
      }
      setModalOpen(false);
      refreshData();
    } catch (err) {
      alert('Error guardando el nodo: ' + (err.response?.data?.error || err.message));
    }
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API}/backoffice/org-structure/${id}?tenantId=${session.tenantId}`);
      refreshData();
    } catch (err) {
      alert('Error eliminando el nodo: ' + (err.response?.data?.error || err.message));
    }
  };

  return (
    <div className="space-y-10 pb-20">
      <PageHeader 
        title={t('Jerarquía Organizacional')} 
        subtitle="Visualización y gestión del árbol operativo"
        action={
          <button onClick={() => { setEditingNode(null); setNodeType('Manager'); setModalOpen(true); }} className="bg-blue-600 text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-600/30 hover:scale-105 transition-all flex items-center gap-2">
            <Plus size={16} /> {t('Nueva Unidad')}
          </button>
        }
      />

      <div className="bg-slate-100/50 rounded-[48px] p-5 md:p-8 border border-slate-200/30 space-y-3">
        {rootNodes.length === 0 ? (
          <div className="py-20 text-center space-y-4">
            <div className="w-16 h-16 bg-slate-50 rounded-[28px] flex items-center justify-center mx-auto text-slate-200">
              <Building2 size={32} />
            </div>
            <div>
              <p className="text-slate-400 font-black uppercase tracking-[0.2em] text-xs">{t('Sin Estructura Detectada')}</p>
              <p className="text-slate-300 font-bold text-[10px] mt-1">{t('Crea un nodo o ejecuta la sincronización')}</p>
            </div>
          </div>
        ) : (
          rootNodes.map(node => (
            <OrgTreeNode key={node.id} node={node} items={structure} users={users} onEdit={(n) => { setEditingNode(n); setNodeType(n.type || 'Manager'); setModalOpen(true); }} onDelete={handleDelete} />
          ))
        )}
      </div>

      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-0 md:p-4">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-[40px] w-full max-w-lg shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
              <div className="p-5 md:p-8 border-b border-slate-100 flex items-center justify-between shrink-0">
                <div>
                  <h3 className="text-2xl font-black tracking-tight text-slate-900">{editingNode ? t('Editar Unidad') : t('Nueva Unidad')}</h3>
                  <p className="text-slate-400 font-bold text-xs mt-1">{t('Configuración de jerarquía y propiedades')}</p>
                </div>
                <button onClick={() => setModalOpen(false)} className="w-10 h-10 bg-slate-50 text-slate-400 rounded-2xl flex items-center justify-center hover:bg-slate-100 hover:text-slate-700 transition-colors"><X size={20} /></button>
              </div>
              <form onSubmit={handleSave} autoComplete="off" className="p-5 md:p-8 space-y-6 overflow-y-auto">
                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">{t('Nombre del Nodo')}</label>
                    <input name="name" defaultValue={editingNode?.name || ''} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 mt-1 font-bold outline-none focus:border-blue-600 transition-all" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">{t('Tipo')}</label>
                      <select name="type" required value={nodeType} onChange={(e) => setNodeType(e.target.value)} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 mt-1 font-bold outline-none focus:border-blue-600 transition-all">
                        <option value="Administración">{t('Administración')}</option>
                        <option value="Manager">{t('Manager (Tienda)')}</option>
                        <option value="Agente">{t('Agente')}</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">{t('Nodo Padre')}</label>
                      <select name="parent_id" defaultValue={editingNode?.parent_id || ''} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 mt-1 font-bold outline-none focus:border-blue-600 transition-all">
                        <option value="">{t('-- Ninguno (Raíz) --')}</option>
                        {structure.filter(s => s.id !== editingNode?.id).map(s => (
                          <option key={s.id} value={s.id}>{s.name} ({s.type})</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">{t('Usuario Asignado')}</label>
                    <select name="user_id" defaultValue={editingNode?.user_id || ''} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-3 px-5 mt-1 font-bold outline-none focus:border-blue-600 transition-all">
                      <option value="">{t('-- Sin usuario asignado --')}</option>
                      {users.filter(u => {
                        const g = (u.global_role || '').toLowerCase();
                        const s = (u.scope_role || '').toLowerCase();
                        if (u.id === editingNode?.user_id) return true;
                        if (nodeType === 'Administración') return g === 'admin' || g === 'superadmin';
                        if (nodeType === 'Manager') return g === 'manager' || s === 'manager' || g === 'admin';
                        if (nodeType === 'Agente') return g === 'agent' || s === 'staff' || s === 'agent';
                        return true;
                      }).map(u => (
                        <option key={u.id} value={u.id}>{u.contact_name || u.username} ({u.email})</option>
                      ))}
                    </select>
                    {editingNode?.administrator && !editingNode?.user_id && (
                      <p className="text-[11px] font-bold text-amber-600 mt-2 ml-2">
                        {t('Responsable heredado de Upya: "')}{editingNode.administrator}{t('" (no es un usuario del LMS). Asigna un usuario para reemplazarlo.')}
                      </p>
                    )}
                  </div>
                  {nodeType === 'Manager' && (
                    <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 space-y-2">
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input 
                          type="checkbox" 
                          name="is_central_store" 
                          defaultChecked={Boolean(editingNode?.is_central_store)} 
                          className="w-5 h-5 accent-blue-600 rounded cursor-pointer" 
                        />
                        <span className="text-xs font-black uppercase tracking-wider text-amber-900">
                          {t('Establecer como Tienda Central de Transferencias')}
                        </span>
                      </label>
                      <p className="text-[10px] font-bold text-amber-700/80 leading-relaxed pl-8">
                        {t('Al marcar esta tienda, se autoriza de manera exclusiva como el origen de transferencias de inventario para este tenant.')}
                      </p>
                    </div>
                  )}
                  <input type="hidden" name="administrator" value={users.find(u => u.id === editingNode?.user_id)?.contact_name || editingNode?.administrator || ''} />
                </div>
                <button type="submit" className="w-full bg-blue-600 text-white font-black text-sm uppercase tracking-widest py-4 rounded-2xl shadow-lg shadow-blue-600/30 hover:bg-blue-700 transition-all shrink-0">
                  {t('Guardar Nodo')}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const ActionsView = ({ onNavigate, incompleteActions = [], session, onRefresh }) => {
  const [filters, setFilters] = useState({
    search: '',
    status: 'all'
  });
  const [quickFilter, setQuickFilter] = useState('all');

  const safeActions = Array.isArray(incompleteActions) ? incompleteActions : [];

  const counts = {
    total: safeActions.length,
    pending: safeActions.filter(a => (a.status || '').toLowerCase().includes('incomplet') || (a.status || '').toLowerCase().includes('proceso') || (a.status || '').toLowerCase().includes('pendiente')).length,
    completed: safeActions.filter(a => (a.status || '').toLowerCase().includes('complet') || (a.status || '').toLowerCase().includes('aprob')).length
  };

  const filteredActions = safeActions.filter(item => {
    if (!item) return false;
    const s = (item.status || '').toLowerCase();

    if (quickFilter === 'pending' && (!s.includes('incomplet') && !s.includes('proceso') && !s.includes('pendiente'))) return false;
    if (quickFilter === 'completed' && (!s.includes('complet') && !s.includes('aprob'))) return false;

    const searchLow = filters.search.toLowerCase();
    const searchMatch = !filters.search || (
      (item.clientName || '').toLowerCase().includes(searchLow) ||
      (item.device || '').toLowerCase().includes(searchLow) ||
      (item.date || '').toLowerCase().includes(searchLow)
    );

    return searchMatch;
  });

  return (
    <div className="space-y-10 max-w-6xl mx-auto">
      {/* New action Section */}
      <div>
        <div className="flex items-center gap-3 mb-6">
          <h2 className="text-2xl font-black text-slate-800 tracking-tight">{t('Opciones de Registro')}</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl">
          <button onClick={() => onNavigate('Nuevo Cliente')} className="bg-white hover:bg-slate-50 hover:border-blue-200 hover:shadow-md transition-all p-6 rounded-[24px] flex items-center gap-3 md:gap-5 text-slate-800 text-left border border-slate-100 shadow-sm group">
            <div className="w-14 h-14 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
              <Users size={24} />
            </div>
            <span className="font-bold text-lg">{t('Nuevo Registro de Venta')}</span>
          </button>
        </div>
      </div>

      {/* Incomplete actions Section */}
      <div className="space-y-6">
        <PageHeader title={t('Registros de Ventas')} subtitle={`${filteredActions.length} registros en historial`} />

        {/* Quick Filter Tabs */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => { setQuickFilter('all'); }}
            className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
              quickFilter === 'all' ? 'bg-slate-900 text-white shadow-lg shadow-slate-900/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
            }`}
          >
            <span>{t('Todas las Ventas')}</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>{counts.total}</span>
          </button>

          <button
            onClick={() => { setQuickFilter('pending'); }}
            className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
              quickFilter === 'pending' ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
            }`}
          >
            <span>{t('En Proceso / Incompletas')}</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'pending' ? 'bg-white/20 text-white' : 'bg-amber-50 text-amber-700'}`}>{counts.pending}</span>
          </button>

          <button
            onClick={() => { setQuickFilter('completed'); }}
            className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all ${
              quickFilter === 'completed' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20' : 'bg-white text-slate-600 border border-slate-100 hover:bg-slate-50'
            }`}
          >
            <span>{t('Completadas')}</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] ${quickFilter === 'completed' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700'}`}>{counts.completed}</span>
          </button>
        </div>

        {/* Advanced Filter Bar Grid */}
        <div className="bg-white p-5 rounded-[28px] border border-slate-100 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="flex flex-col gap-1.5 md:col-span-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Búsqueda por Cliente / Dispositivo')}</label>
            <div className="relative">
              <input 
                type="text" 
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white transition-all" 
                placeholder={t('Buscar cliente o equipo...')} 
                value={filters.search} 
                onChange={e => setFilters({...filters, search: e.target.value})} 
              />
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          <div>
            <button 
              onClick={() => { setQuickFilter('all'); setFilters({ search: '', status: 'all' }); }}
              className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-2"
            >
              <RefreshCw size={14} /> {t('Limpiar Filtros')}
            </button>
          </div>
        </div>

        <div className="bg-white rounded-[32px] border border-slate-100 shadow-sm overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50/50">
              <tr>
                <th className="px-8 py-5 text-[12px] font-black text-slate-400 uppercase tracking-widest">{t('Fecha')}</th>
                <th className="px-8 py-5 text-[12px] font-black text-slate-400 uppercase tracking-widest">{t('Nombre de Cliente')}</th>
                <th className="px-8 py-5 text-[12px] font-black text-slate-400 uppercase tracking-widest">{t('Dispositivo')}</th>
                <th className="px-8 py-5 text-[12px] font-black text-slate-400 uppercase tracking-widest">{t('Creado por')}</th>
                <th className="px-8 py-5 text-[12px] font-black text-slate-400 uppercase tracking-widest">{t('Estatus')}</th>
                <th className="px-8 py-5 text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredActions.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-8 py-5 text-base font-medium text-slate-500">{item.date}</td>
                  <td className="px-8 py-5 text-base font-bold text-slate-800">{item.clientName}</td>
                  <td className="px-8 py-5 text-base font-medium text-slate-600">{item.device}</td>
                  <td className="px-8 py-5 text-base font-medium text-slate-600">{item.created_by || session?.contact_name || session?.username || '—'}</td>
                  <td className="px-8 py-5">
                    <span className="text-xs font-mono text-amber-700 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-100 font-bold">
                      {item.status}
                    </span>
                  </td>
                  <td className="px-8 py-5">
                    <div className="flex items-center justify-end gap-3">
                      <button onClick={() => onNavigate('Nuevo Cliente', item)} className="flex items-center gap-2 bg-slate-100 hover:bg-blue-600 hover:text-white hover:shadow-md text-blue-600 font-bold px-5 py-2.5 rounded-xl transition-all text-sm">
                        {item.contract_id ? <><Eye size={16} /> {t('Ver Detalles')}</> : <><ClipboardCheck size={16} /> {t('Completar ahora')}</>}
                      </button>
                      {!item.contract_id && (
                        <button title={t('Eliminar registro')} onClick={async () => {
                          if (!window.confirm(`¿Eliminar el registro de venta de "${item.clientName || 'sin nombre'}"? Esta acción no se puede deshacer.`)) return;
                          try {
                            await axios.delete(`${API}/backoffice/drafts/${item.db_id || item.id}?tenantId=${session?.tenant_id || session?.tenantId}`);
                            if (onRefresh) await onRefresh();
                          } catch (err) { alert('No se pudo eliminar: ' + (err.response?.data?.error || err.message)); }
                        }} className="p-2.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-colors">
                          <Trash2 size={18} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredActions.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-8 py-10 text-center text-slate-400 font-bold">{t('No se encontraron registros para la búsqueda.')}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const compressImageFile = (file, maxWidth = 1280, maxHeight = 1280, quality = 0.75) => {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      return reject(new Error('El archivo no es una imagen válida'));
    }
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxHeight) {
          if (width > height) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
};

const MobileSignaturePad = ({ onSave, uploading }) => {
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

const MobileDocScannerView = ({ sessionId, mode }) => {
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

const ActionFormView = ({ actionType, prefillData, onBack, onSaveDraft, onDeleteDraft, deals, products, inventory, clients, onOpenClientModal, onSaveContract, onSavePayment, session, globalSettings }) => {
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
    serialNumber: prefillData?.serialNumber || '',
    birthDate: prefillData?.birthDate || '',
    gender: prefillData?.gender || 'Femenino',
    email: prefillData?.email || '',
    username: prefillData?.username || '',
    phoneMain: prefillData?.phoneMain || '',
    referenceName: prefillData?.referenceName || '',
    phoneEmergency: prefillData?.phoneEmergency || '',
    address: prefillData?.address || '',
    idType: prefillData?.idType || 'INE / IFE',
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

  const handleStartScanSession = async (mode = 'docs') => {
    try {
      const clientName = `${firstName} ${lastName}`.trim() || 'Cliente';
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
          const res = await axios.get(`${API}/backoffice/scan-session/${scanSessionId}`);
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
                          <p className="text-[12px] font-black text-emerald-500 uppercase tracking-widest mb-1">{t('Costo Total del Dispositivo')}</p>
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
                              address: client?.address_one || client?.address || ''
                            }));
                            
                            if (client) {
                              setFirstName(client.first_name || client.name?.split(' ')[0] || '');
                              setLastName(client.last_name || client.name?.split(' ').slice(1).join(' ') || '');
                            }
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
                        <option>{t('INE / IFE')}</option><option>{t('Pasaporte')}</option><option>{t('Cédula Profesional')}</option>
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
                      if (!isNaN(parsedUpfront)) {
                        if (globalSettings?.upfront_type === 'Porciento') {
                          upfront = totalCost * (parsedUpfront / 100);
                        } else {
                          upfront = parsedUpfront;
                        }
                      } else {
                        upfront = ['INSTALMENTS', 'ABONO', 'CRÉDITO', 'CREDITO'].includes(dealType) ? 0 : totalCost;
                      }

                      if (['INSTALMENTS', 'ABONO', 'CRÉDITO', 'CREDITO'].includes(dealType)) {
                        const baseBalance = totalCost - upfront;
                        const interestPercentage = parseFloat(deal.interest_percentage) || 0;
                        
                        let interestAmount = 0;
                        if (globalSettings?.interest_type === 'Monto') {
                          interestAmount = interestPercentage;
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
                                    {t('(Incl.')} {globalSettings?.interest_type === 'Monto' ? `$${interestPercentage}` : `${interestPercentage}%`} {t('de interés)')}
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
                    <PaymentFormContent
                      formData={paymentFormData} setFormData={setPaymentFormData} isReadOnly={false} contracts={[]}
                      clients={clients} selectedDeal={selectedDeal} deals={deals} onOpenClientModal={onOpenClientModal}
                      iframeError={iframeError} setIframeError={setIframeError} dynamicoreSuccess={dynamicoreSuccess}
                      setDynamicoreSuccess={setDynamicoreSuccess} iframeLoading={iframeLoading} setIframeLoading={setIframeLoading}
                      showSchedule={showSchedule} setShowSchedule={setShowSchedule} iframeId="dynamicore-inline-iframe"
                      isWizardMode={true} wizardFormData={{...formData, firstName, lastName}}
                      tenantId={session?.tenantId}
                      onBeforeTransaction={async () => {
                        const totalCost = parseFloat(selectedProduct?.base_value) || parseFloat(selectedProduct?.precio) || 0;
                        const contractPayload = {
                          idFront: formData.idFront,
                          proofAddress: formData.proofAddress,
                          selfie: formData.selfie,
                          client_name: `${firstName} ${lastName}`.trim(),
                          email: '', 
                          client_number: formData.idNumber || Date.now().toString(),
                          document_number: formData.idNumber || '',
                          phone: formData.phoneMain,
                          phone_2: formData.phoneEmergency,
                          product_id: selectedProductId,
                          product_name: selectedProduct?.name || '',
                          deal_id: selectedDeal,
                          deal_name: deals?.find(d => String(d.name) === String(selectedDeal))?.name || selectedDeal || '',
                          imei: formData.serialNumber || selectedProduct?.imei || '',
                          serial_number: formData.serialNumber || selectedProduct?.imei || '',
                          total_value: totalCost,
                          paid_value: paymentFormData.amount || 0,
                          date_created: new Date().toISOString(),
                          address: formData.address,
                          signatureData: formData.signature,
                          signatureName: formData.signatureName,
                          gender: formData.gender,
                          birthDate: formData.birthDate,
                          referenceName: formData.referenceName,
                          idType: formData.idType,
                        };
                        const res = await onSaveContract(contractPayload, 'generate');
                        const newContractId = res?.id || res?.contract?.upya_id || res?.contract?.contract_number;
                        if (newContractId) {
                          setPaymentFormData(prev => ({...prev, contract_id: newContractId}));
                          return newContractId;
                        }
                        return null;
                      }}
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
                        // 1. Guardar Contrato (Venta)
                        const totalCost = parseFloat(selectedProduct?.base_value) || parseFloat(selectedProduct?.precio) || 0;
                        
                        const contractPayload = {
                          idFront: formData.idFront,
                          proofAddress: formData.proofAddress,
                          selfie: formData.selfie,
                          client_name: `${firstName} ${lastName}`.trim(),
                          email: '', 
                          imei: formData.serialNumber || selectedProduct?.imei || '',
                          serial_number: formData.serialNumber || selectedProduct?.imei || '',
                          client_number: formData.idNumber || Date.now().toString(),
                          document_number: formData.idNumber || '',
                          phone: formData.phoneMain,
                          phone_2: formData.phoneEmergency,
                          product_id: selectedProductId,
                          product_name: selectedProduct?.name || '',
                          deal_id: selectedDeal,
                          deal_name: deals?.find(d => String(d.name) === String(selectedDeal))?.name || selectedDeal || '',
                          total_value: totalCost,
                          paid_value: paymentFormData.amount || 0,
                          date_created: new Date().toISOString(),
                          address: formData.address,
                          signatureData: formData.signature,
                          signatureName: formData.signatureName,
                          gender: formData.gender,
                          birthDate: formData.birthDate,
                          referenceName: formData.referenceName,
                          idType: formData.idType,
                        };

                        const res = await onSaveContract(contractPayload, 'generate');
                        const newContractId = res?.id || res?.contract?.upya_id || res?.contract?.contract_number;

                        if (newContractId) {
                          // 2. Guardar Pago
                          const savedPayment = await onSavePayment({
                            ...paymentFormData,
                            contract_id: newContractId,
                            client_id: res?.client_id || paymentFormData.client_id,
                            selectedDeal
                          });
                          
                          if (prefillData?.id && onDeleteDraft) {
                            await onDeleteDraft(prefillData.id);
                          }
                          
                          alert('¡Venta y Pago registrados con éxito!');
                          onBack(); // Cierra el asistente
                        } else {
                          alert('Contrato guardado con éxito (sin ID explícito).');
                          onBack(); // Cierra el asistente
                        }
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

const ActionModal = ({ open, onClose, onSave, action = null }) => {
  const [formData, setFormData] = useState({
    description: '',
    type: 'Soporte',
    status: 'Pendiente',
    assigned_to: 'Armando Afa',
    due_date: '',
    client_id: '',
    contract_id: ''
  });

  useEffect(() => {
    if (action) {
      setFormData({
        description: action.description || '',
        type: action.type || 'Soporte',
        status: action.status || 'Pendiente',
        assigned_to: action.assigned_to || '',
        due_date: action.due_date ? new Date(action.due_date).toISOString().split('T')[0] : '',
        client_id: action.client_id || '',
        contract_id: action.contract_id || ''
      });
    } else {
      setFormData({ description: '', type: 'Soporte', status: 'Pendiente', assigned_to: '', due_date: '', client_id: '', contract_id: '' });
    }
  }, [action]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-0 md:p-4">
      <div className="bg-white rounded-[32px] shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-100 flex flex-col max-h-[90vh]">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center text-blue-600"><Zap size={20} /></div>
            <h2 className="text-xl font-black text-slate-800 tracking-tight">{action ? t('Editar Acción') : t('Nueva Acción')}</h2>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:bg-slate-100 rounded-full transition-colors"><X size={20} /></button>
        </div>
        <div className="p-5 md:p-8 overflow-y-auto flex-1 space-y-6">
          <div>
            <label className="block text-sm font-black text-slate-500 uppercase tracking-widest mb-2">{t('Descripción / Asunto')}</label>
            <input type="text" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all font-medium text-slate-800" value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})} placeholder={t('Ej. Revisar instalación...')} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-black text-slate-500 uppercase tracking-widest mb-2">{t('Tipo')}</label>
              <select className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-slate-800" value={formData.type} onChange={(e) => setFormData({...formData, type: e.target.value})}>
                <option>{t('Soporte')}</option><option>{t('Mantenimiento')}</option><option>{t('Cobranza')}</option><option>{t('Instalación')}</option><option>{t('Otro')}</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-black text-slate-500 uppercase tracking-widest mb-2">{t('Estado')}</label>
              <select className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-slate-800" value={formData.status} onChange={(e) => setFormData({...formData, status: e.target.value})}>
                <option>{t('Pendiente')}</option><option>{t('En Proceso')}</option><option>{t('Completado')}</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-black text-slate-500 uppercase tracking-widest mb-2">{t('Asignado a')}</label>
              <input type="text" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-slate-800" value={formData.assigned_to} onChange={(e) => setFormData({...formData, assigned_to: e.target.value})} placeholder={t('Nombre del agente')} />
            </div>
            <div>
              <label className="block text-sm font-black text-slate-500 uppercase tracking-widest mb-2">{t('Fecha Límite')}</label>
              <input type="date" className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-slate-800" value={formData.due_date} onChange={(e) => setFormData({...formData, due_date: e.target.value})} />
            </div>
          </div>
        </div>
        <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex justify-end gap-3">
          <button onClick={onClose} className="px-6 py-2.5 text-slate-500 hover:bg-slate-200 font-bold rounded-xl transition-colors">{t('Cancelar')}</button>
          <button onClick={() => { onSave(formData); onClose(); }} className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-colors shadow-md">{t('Guardar Acción')}</button>
        </div>
      </div>
    </div>
  );
};

const PlaceholderView = ({ title, subtitle }) => (
  <div className="space-y-8">
    <PageHeader title={title} subtitle={subtitle} />
    <div className="bg-white p-20 rounded-[40px] border border-slate-100 shadow-sm text-center">
      <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto mb-6"><Zap size={32} className="text-slate-200" /></div>
      <p className="text-slate-300 font-black uppercase tracking-widest text-base">{t('Módulo en preparación')}</p>
    </div>
  </div>
);

const TransferenciasView = ({ stores, inventory, session, refreshData, users, products }) => {
  const [transfers, setTransfers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filterOrigin, setFilterOrigin] = useState('');
  const [filterDest, setFilterDest] = useState('');
  const [filterUser, setFilterUser] = useState('');
  
  const [showModal, setShowModal] = useState(false);
  const [originStoreId, setOriginStoreId] = useState('');
  const [modelFilter, setModelFilter] = useState('');
  const [destStoreId, setDestStoreId] = useState('');
  const [selectedItems, setSelectedItems] = useState([]);
  
  const centralStore = stores?.find(s => Boolean(s.is_central_store));
  const originStores = stores?.filter(s => Boolean(s.is_central_store));
  const selectableOriginStores = (originStores && originStores.length > 0) ? originStores : (stores || []);

  const handleOpenModal = () => {
    if (centralStore) {
      setOriginStoreId(String(centralStore.id));
    } else if (stores && stores.length > 0) {
      setOriginStoreId(String(stores[0].id));
    }
    setSelectedItems([]);
    setModelFilter('');
    setDestStoreId('');
    setShowModal(true);
  };
  
  const originInventory = inventory?.filter(i => i.store_id == originStoreId && originStoreId !== '') || [];

  const loadTransfers = useCallback(async () => {
    setLoading(true);
    try {
      let url = `${API}/backoffice/inventory/transfers?tenantId=${session.tenantId}`;
      if (filterOrigin) url += `&originStoreId=${filterOrigin}`;
      if (filterDest) url += `&destStoreId=${filterDest}`;
      if (filterUser) url += `&userId=${filterUser}`;
      if (session?.role !== 'admin' && session?.storeId) {
        url += `&storeId=${session.storeId}`;
      }
      const res = await axios.get(url);
      setTransfers(res.data.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [filterOrigin, filterDest, filterUser, session]);

  useEffect(() => {
    loadTransfers();
  }, [loadTransfers]);

  const handleTransfer = async () => {
    if (!destStoreId) return alert('Seleccione tienda destino');
    if (selectedItems.length === 0) return alert('Seleccione al menos un dispositivo');
    try {
      await axios.post(`${API}/backoffice/inventory/transfer`, {
        tenantId: session.tenantId,
        originStoreId,
        destStoreId,
        inventoryIds: selectedItems,
        userId: session.id || session.userId
      });
      alert('Transferencia exitosa');
      setSelectedItems([]);
      setOriginStoreId('');
      setDestStoreId('');
      setShowModal(false);
      refreshData();
      loadTransfers();
    } catch(e) { alert('Error: ' + (e.response?.data?.error || e.message)); }
  };

  const handleRevert = async (id) => {
    if (!window.confirm('¿Está seguro de revertir esta transferencia? Los dispositivos volverán a la tienda de origen.')) return;
    try {
      await axios.post(`${API}/backoffice/inventory/transfers/${id}/revert`, {
        tenantId: session.tenantId,
        userId: session.id || session.userId
      });
      alert('Transferencia revertida exitosamente');
      refreshData();
      loadTransfers();
    } catch (e) {
      alert('Error al revertir: ' + (e.response?.data?.error || e.message));
    }
  };

  const toggleItem = (id) => {
    setSelectedItems(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  return (
    <div className="space-y-10 pb-20 relative">
      <div className="flex justify-between items-center">
        <PageHeader title={t('Transferencias')} subtitle="Historial y movimientos de inventario" />
        <button 
          onClick={handleOpenModal} 
          className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-600/30 transition-all flex items-center gap-2"
        >
          <Plus size={16} /> {t('Nueva Transferencia')}
        </button>
      </div>

      <div className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100 flex flex-wrap gap-4">
        <div className="flex-1 min-w-[200px]">
          <label className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2 block">{t('Filtrar por Origen')}</label>
          <select value={filterOrigin} onChange={e => setFilterOrigin(e.target.value)} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-4 font-bold text-slate-700 outline-none focus:border-blue-500 transition-all">
            <option value="">{t('Todas las tiendas')}</option>
            {stores?.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="flex-1 min-w-[200px]">
          <label className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2 block">{t('Filtrar por Destino')}</label>
          <select value={filterDest} onChange={e => setFilterDest(e.target.value)} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-4 font-bold text-slate-700 outline-none focus:border-blue-500 transition-all">
            <option value="">{t('Todas las tiendas')}</option>
            {stores?.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        {session?.role === 'admin' && (
          <div className="flex-1 min-w-[200px]">
            <label className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2 block">{t('Filtrar por Usuario')}</label>
            <select value={filterUser} onChange={e => setFilterUser(e.target.value)} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-4 font-bold text-slate-700 outline-none focus:border-blue-500 transition-all">
              <option value="">{t('Todos los usuarios')}</option>
              {users?.filter(u => ['admin', 'manager'].includes(u.role)).map(u => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
            </select>
          </div>
        )}
      </div>

      <div className="bg-white rounded-[32px] shadow-sm border border-slate-100 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-slate-500 font-bold">{t('Cargando transferencias...')}</div>
        ) : transfers.length === 0 ? (
          <div className="p-10 text-center">
            <div className="w-16 h-16 bg-slate-50 text-slate-300 rounded-full flex items-center justify-center mx-auto mb-4">
              <ArrowRightLeft size={24} />
            </div>
            <p className="text-lg font-bold text-slate-800">{t('No hay transferencias registradas')}</p>
            <p className="text-sm text-slate-500">{t('Ajusta los filtros o crea una nueva transferencia.')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50/50">
                <tr>
                  <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">{t('ID / Fecha')}</th>
                  <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">{t('Origen')}</th>
                  <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">{t('Destino')}</th>
                  <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">{t('Cant. Equipos')}</th>
                  <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">{t('Usuario')}</th>
                  <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest">{t('Estado')}</th>
                  <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase tracking-widest text-right">{t('Acciones')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {transfers.map(t => (
                  <tr key={t.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <p className="font-bold text-slate-800">TR-{t.id.toString().padStart(4,'0')}</p>
                      <p className="text-xs font-medium text-slate-500">{new Date(t.transferred_at).toLocaleString()}</p>
                    </td>
                    <td className="px-6 py-4 font-bold text-slate-700">{t.origin_store_name || `Tienda ${t.origin_store_id}`}</td>
                    <td className="px-6 py-4 font-bold text-slate-700">{t.dest_store_name || `Tienda ${t.dest_store_id}`}</td>
                    <td className="px-6 py-4 font-bold text-blue-600">{t.total_items} {t('equipos')}</td>
                    <td className="px-6 py-4 font-medium text-slate-600">{t.user_name || `User ${t.user_id}`}</td>
                    <td className="px-6 py-4">
                      {t.is_reverted ? (
                        <span className="px-3 py-1 bg-rose-50 text-rose-600 font-bold text-[10px] uppercase tracking-widest rounded-md">{t('Revertida')}</span>
                      ) : (
                        <span className="px-3 py-1 bg-emerald-50 text-emerald-600 font-bold text-[10px] uppercase tracking-widest rounded-md">{t('Completada')}</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {!t.is_reverted && (
                        <button onClick={() => handleRevert(t.id)} className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 px-3 py-1.5 rounded-xl font-bold text-xs uppercase tracking-widest transition-colors flex items-center gap-1 inline-flex">
                          <RotateCcw size={14} /> {t('Revertir')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {/* Modal Nueva Transferencia */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowModal(false)} />
          <div className="bg-white rounded-[40px] shadow-2xl border border-slate-100 w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col relative animate-in zoom-in-95 duration-200">
            <div className="p-6 md:p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <div>
                <h3 className="text-2xl font-black text-slate-800 tracking-tight">{t('Nueva Transferencia')}</h3>
                <p className="text-sm font-medium text-slate-500 mt-1">{t('Mueve dispositivos entre tiendas de forma segura.')}</p>
              </div>
              <button onClick={() => setShowModal(false)} className="w-10 h-10 bg-white border border-slate-200 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-all shadow-sm">
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6 md:p-8 flex-1 overflow-y-auto space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-slate-50 p-6 rounded-[24px] border border-slate-200">
                  <label className="text-xs font-black uppercase text-slate-500 tracking-widest block mb-2">
                    {t('Tienda Origen')} {centralStore ? t('(Central Autorizada)') : ''}
                  </label>
                  <select value={originStoreId} onChange={e => { setOriginStoreId(e.target.value); setSelectedItems([]); setModelFilter(''); }} className="w-full bg-white border-2 border-slate-200 rounded-xl py-3 px-4 font-bold outline-none focus:border-blue-500 transition-all">
                    <option value="">{t('-- Seleccionar origen --')}</option>
                    {selectableOriginStores?.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.name} {s.is_central_store ? t('★ (Tienda Central)') : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="bg-slate-50 p-6 rounded-[24px] border border-slate-200">
                  <label className="text-xs font-black uppercase text-slate-500 tracking-widest block mb-2">{t('Tienda Destino')}</label>
                  <select value={destStoreId} onChange={e => setDestStoreId(e.target.value)} className="w-full bg-white border-2 border-slate-200 rounded-xl py-3 px-4 font-bold outline-none focus:border-emerald-500 transition-all">
                    <option value="">{t('-- Seleccionar destino --')}</option>
                    {stores?.filter(s => String(s.id) !== String(originStoreId)).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
              </div>
              
              {originStoreId && (
                <div className="bg-white border border-slate-200 rounded-[24px] overflow-hidden">
                  <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex justify-between items-center gap-4">
                    <h4 className="font-black text-slate-800 flex-shrink-0">{t('Inventario Disponible (')}{originInventory.length})</h4>
                    <select 
                      className="bg-white border border-slate-200 rounded-xl py-2 px-3 text-sm font-bold text-slate-600 outline-none focus:border-blue-500 w-64"
                      onChange={e => setModelFilter(e.target.value)}
                    >
                      <option value="">{t('Todos los modelos')}</option>
                      {Array.from(new Set(originInventory.map(i => `${i.model}|||${i.variant || ''}`))).map(mStr => {
                        const [m, v] = mStr.split('|||');
                        const prod = products?.find(p => {
                          const nameMatch = p.name?.toLowerCase() === m?.toLowerCase() || p.name?.toLowerCase().includes(m?.toLowerCase()) || m?.toLowerCase().includes(p.name?.toLowerCase());
                          const itemVar = (v || '').trim().toLowerCase();
                          const prodVar = (p.variant || '').trim().toLowerCase();
                          if (itemVar && prodVar) {
                            return nameMatch && (itemVar === prodVar || itemVar.includes(prodVar) || prodVar.includes(itemVar));
                          }
                          return nameMatch;
                        });
                        const brand = prod?.manufacturer || prod?.brand || prod?.marca || '';
                        const parts = [];
                        const baseName = prod?.name || m;
                        if (brand && !baseName?.toLowerCase().includes(brand.toLowerCase())) parts.push(brand);
                        parts.push(baseName);
                        const variant = prod?.variant || v;
                        if (variant && variant.trim() !== '' && variant.trim().toLowerCase() !== 'null') parts.push(variant);
                        const detailedModel = parts.join(' - ');
                        return (
                          <option key={mStr} value={mStr}>{detailedModel}</option>
                        );
                      })}
                    </select>
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-widest bg-white px-3 py-1 rounded-full border border-slate-200 flex-shrink-0">{selectedItems.length} {t('seleccionados')}</span>
                  </div>
                  <div className="max-h-72 overflow-y-auto">
                    <table className="w-full text-left">
                      <thead className="bg-white sticky top-0 border-b border-slate-100 shadow-sm z-10">
                        <tr>
                          <th className="px-4 py-3"><input type="checkbox" onChange={e => {
                            const filteredIds = (modelFilter ? originInventory.filter(i => `${i.model}|||${i.variant || ''}` === modelFilter) : originInventory).map(i=>i.id);
                            if (e.target.checked) {
                              const newSelected = [...new Set([...selectedItems, ...filteredIds])];
                              setSelectedItems(newSelected);
                            } else {
                              setSelectedItems(selectedItems.filter(id => !filteredIds.includes(id)));
                            }
                          }} checked={
                            (()=>{
                              const filteredIds = (modelFilter ? originInventory.filter(i => `${i.model}|||${i.variant || ''}` === modelFilter) : originInventory).map(i=>i.id);
                              return filteredIds.length > 0 && filteredIds.every(id => selectedItems.includes(id));
                            })()
                          } className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4" /></th>
                          <th className="px-4 py-3 text-xs font-black text-slate-400 uppercase tracking-widest">{t('Modelo')}</th>
                          <th className="px-4 py-3 text-xs font-black text-slate-400 uppercase tracking-widest">{t('IMEI')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {(modelFilter ? originInventory.filter(i => `${i.model}|||${i.variant || ''}` === modelFilter) : originInventory).map(item => {
                          const prod = products?.find(p => {
                            const nameMatch = p.name?.toLowerCase() === item.model?.toLowerCase() || p.name?.toLowerCase().includes(item.model?.toLowerCase()) || item.model?.toLowerCase().includes(p.name?.toLowerCase());
                            const itemVar = (item.variant || '').trim().toLowerCase();
                            const prodVar = (p.variant || '').trim().toLowerCase();
                            if (itemVar && prodVar) {
                              return nameMatch && (itemVar === prodVar || itemVar.includes(prodVar) || prodVar.includes(itemVar));
                            }
                            return nameMatch;
                          });
                          const brand = prod?.manufacturer || prod?.brand || prod?.marca || '';
                          const parts = [];
                          const baseName = prod?.name || item.model;
                          if (brand && !baseName?.toLowerCase().includes(brand.toLowerCase())) parts.push(brand);
                          parts.push(baseName);
                          const variant = prod?.variant || item.variant;
                          if (variant && variant.trim() !== '' && variant.trim().toLowerCase() !== 'null') parts.push(variant);
                          const detailedModel = parts.join(' - ');
                          return (
                            <tr key={item.id} className="hover:bg-blue-50/50 cursor-pointer transition-colors" onClick={() => toggleItem(item.id)}>
                              <td className="px-4 py-3"><input type="checkbox" checked={selectedItems.includes(item.id)} readOnly className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 pointer-events-none" /></td>
                              <td className="px-4 py-3 text-sm font-bold text-slate-800">{detailedModel}</td>
                              <td className="px-4 py-3 text-sm font-mono text-slate-600">{item.serial_number}</td>
                            </tr>
                          );
                        })}
                        {(modelFilter ? originInventory.filter(i => `${i.model}|||${i.variant || ''}` === modelFilter) : originInventory).length === 0 && (
                          <tr>
                            <td colSpan="3" className="px-6 py-8 text-center text-slate-400 font-medium">{t('No hay inventario disponible.')}</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
            
            <div className="p-6 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button onClick={() => setShowModal(false)} className="px-6 py-3 bg-white border border-slate-200 text-slate-600 font-bold rounded-2xl hover:bg-slate-50 transition-all text-xs uppercase tracking-widest">
                {t('Cancelar')}
              </button>
              <button 
                onClick={handleTransfer} 
                disabled={selectedItems.length === 0 || !destStoreId}
                className="px-8 py-3 bg-emerald-600 text-white font-black rounded-2xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/30 text-xs uppercase tracking-widest disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                <ArrowRightLeft size={16} /> {t('Transferir (')}{selectedItems.length}{t(') Equipos')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const ApiKeyManagementView = ({ session }) => {
  const [apiKeys, setApiKeys] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [createdSecretData, setCreatedSecretData] = useState(null);

  const fetchApiKeys = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API}/backoffice/api-keys?tenantId=${session.tenantId}`);
      setApiKeys(res.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [session.tenantId]);

  useEffect(() => {
    fetchApiKeys();
  }, [fetchApiKeys]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newKeyName.trim()) return alert('Ingresa un nombre para la API Key');
    try {
      const res = await axios.post(`${API}/backoffice/api-keys`, {
        tenantId: session.tenantId,
        name: newKeyName,
        userId: session.id || session.userId
      });
      setCreatedSecretData(res.data);
      setShowCreateModal(false);
      setNewKeyName('');
      fetchApiKeys();
    } catch (e) {
      alert('Error creando API Key: ' + (e.response?.data?.error || e.message));
    }
  };

  const handleRevoke = async (id, name) => {
    if (!window.confirm(`¿Seguro que deseas revocar la API Key "${name}"? Los sistemas externos usando esta clave perderán acceso.`)) return;
    try {
      await axios.delete(`${API}/backoffice/api-keys/${id}?tenantId=${session.tenantId}`);
      fetchApiKeys();
    } catch (e) {
      alert('Error revocando API Key: ' + (e.response?.data?.error || e.message));
    }
  };

  return (
    <div className="space-y-10 pb-20 relative">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader 
          title={t('Integraciones API & Webhooks')} 
          subtitle="Credenciales de acceso para consumo de servicios Bantos LMS por sistemas terceros" 
        />
        <div className="flex items-center gap-3">
          <a 
            href={`${API}/v1/docs/`} 
            target="_blank" 
            rel="noopener noreferrer" 
            className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all flex items-center gap-2 border border-slate-200"
          >
            <BookOpen size={16} /> {t('Documentación Swagger')}
          </a>
          <button 
            onClick={() => setShowCreateModal(true)} 
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-600/30 transition-all flex items-center gap-2"
          >
            <Plus size={16} /> {t('Nueva API Key')}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-[32px] shadow-sm border border-slate-100 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-slate-500 font-bold">{t('Cargando API Keys...')}</div>
        ) : apiKeys.length === 0 ? (
          <div className="p-16 text-center space-y-4">
            <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto">
              <KeyRound size={32} />
            </div>
            <div>
              <p className="text-lg font-bold text-slate-800">{t('No hay API Keys generadas')}</p>
              <p className="text-sm text-slate-500 max-w-md mx-auto mt-1">
                {t('Crea una API Key para conectar sistemas externos (ERP, CRM, Pasarelas) con la API RESTful de Bantos LMS.')}
              </p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-[11px] font-black uppercase tracking-widest text-slate-400">
                  <th className="py-4 px-6">{t('Nombre Integración')}</th>
                  <th className="py-4 px-6">{t('API Key (Client ID)')}</th>
                  <th className="py-4 px-6">{t('Fecha Creación')}</th>
                  <th className="py-4 px-6">{t('Último Uso')}</th>
                  <th className="py-4 px-6">{t('Estado')}</th>
                  <th className="py-4 px-6 text-right">{t('Acción')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {apiKeys.map(k => (
                  <tr key={k.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 px-6 font-bold text-slate-800">{k.name}</td>
                    <td className="py-4 px-6">
                      <code className="bg-slate-100 text-slate-700 font-mono text-xs px-2.5 py-1 rounded-lg border border-slate-200">
                        {k.api_key}
                      </code>
                    </td>
                    <td className="py-4 px-6 text-xs text-slate-500 font-medium">
                      {new Date(k.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-4 px-6 text-xs text-slate-500 font-medium">
                      {k.last_used_at ? new Date(k.last_used_at).toLocaleString() : t('Nunca')}
                    </td>
                    <td className="py-4 px-6">
                      {k.status === 'active' ? (
                        <span className="bg-emerald-50 text-emerald-600 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">
                          {t('Activa')}
                        </span>
                      ) : (
                        <span className="bg-red-50 text-red-600 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">
                          {t('Revocada')}
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-6 text-right">
                      {k.status === 'active' && (
                        <button 
                          onClick={() => handleRevoke(k.id, k.name)}
                          className="text-xs font-bold text-red-500 hover:text-red-700 hover:bg-red-50 px-3 py-1.5 rounded-xl transition-all"
                        >
                          {t('Revocar')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Crear Nueva API Key */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowCreateModal(false)} />
          <div className="bg-white rounded-[36px] shadow-2xl border border-slate-100 w-full max-w-lg overflow-hidden flex flex-col relative z-10">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h3 className="text-xl font-black text-slate-800 tracking-tight">{t('Nueva API Key de Integración')}</h3>
              <button onClick={() => setShowCreateModal(false)} className="w-9 h-9 bg-white border border-slate-200 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 transition-all">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-6">
              <div>
                <label className="text-xs font-black uppercase text-slate-500 tracking-widest block mb-2">{t('Nombre de la Integración / Sistema')}</label>
                <input 
                  type="text" 
                  required 
                  placeholder={t('Ej: ERP SAP, CRM Hubspot, Pasarela Externa...')} 
                  value={newKeyName} 
                  onChange={e => setNewKeyName(e.target.value)} 
                  className="w-full bg-slate-50 border-2 border-slate-200 rounded-xl py-3 px-4 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all"
                />
              </div>
              <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-4 text-xs font-medium text-blue-900 leading-relaxed">
                {t('Al generar la API Key, el sistema emitirá un')} <strong>{t('API Secret')}</strong> {t('único. Deberás resguardarlo en tu servidor seguro para la autenticación vía token JWT.')}
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowCreateModal(false)} className="px-5 py-3 bg-white border border-slate-200 text-slate-600 font-bold rounded-2xl text-xs uppercase tracking-widest hover:bg-slate-50 transition-all">
                  {t('Cancelar')}
                </button>
                <button type="submit" className="px-6 py-3 bg-blue-600 text-white font-black rounded-2xl text-xs uppercase tracking-widest shadow-lg shadow-blue-600/30 hover:bg-blue-700 transition-all">
                  {t('Generar Credenciales')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Mostrar API Secret Generado (Única Vez) */}
      {createdSecretData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
          <div className="bg-white rounded-[36px] shadow-2xl border border-slate-100 w-full max-w-xl overflow-hidden flex flex-col relative z-10">
            <div className="p-6 border-b border-slate-100 bg-amber-50/60 flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-amber-100 text-amber-700 rounded-xl flex items-center justify-center font-bold">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-black text-amber-950 tracking-tight">{t('API Key Generada Exitosamente')}</h3>
                  <p className="text-xs font-bold text-amber-700">{t('Copia tus credenciales antes de cerrar esta ventana')}</p>
                </div>
              </div>
            </div>
            <div className="p-6 space-y-6">
              <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 text-xs font-bold text-amber-900 leading-relaxed">
                {t('⚠️ El')} <strong>{t('API Secret')}</strong> {t('sólo se muestra en este momento. Por razones de seguridad no volverá a mostrarse en la plataforma.')}
              </div>
              <div className="space-y-4">
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block mb-1">{t('API Key (Public Identifier)')}</label>
                  <div className="flex gap-2">
                    <input readOnly value={createdSecretData.api_key} className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 font-mono text-xs font-bold text-slate-800" />
                    <button onClick={() => { navigator.clipboard.writeText(createdSecretData.api_key); alert('API Key copiada'); }} className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-bold text-slate-700">{t('Copiar')}</button>
                  </div>
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block mb-1">{t('API Secret (Private Key)')}</label>
                  <div className="flex gap-2">
                    <input readOnly value={createdSecretData.api_secret} className="flex-1 bg-amber-50/50 border border-amber-300 rounded-xl px-4 py-2.5 font-mono text-xs font-bold text-amber-900" />
                    <button onClick={() => { navigator.clipboard.writeText(createdSecretData.api_secret); alert('API Secret copiado'); }} className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shadow-md shadow-amber-600/20">{t('Copiar Secret')}</button>
                  </div>
                </div>
              </div>
              <div className="pt-2">
                <button onClick={() => setCreatedSecretData(null)} className="w-full py-4 bg-slate-900 hover:bg-slate-800 text-white font-black rounded-2xl text-xs uppercase tracking-widest shadow-xl transition-all">
                  {t('He guardado mi API Secret de forma segura')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// --- APP PRINCIPAL ---
const App = () => {
  const { t } = useTranslation();
  const getScanSessionParam = () => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      let sessionId = searchParams.get('scanSession');
      let mode = searchParams.get('scanMode');
      
      if (!sessionId) {
        const hashParams = new URLSearchParams(window.location.hash.includes('?') ? window.location.hash.split('?')[1] : '');
        sessionId = hashParams.get('scanSession');
        mode = hashParams.get('scanMode') || mode;
      }

      if (!sessionId) {
        const match = window.location.href.match(/[?&]scanSession=([^&]+)/);
        if (match) sessionId = match[1];
        const modeMatch = window.location.href.match(/[?&]scanMode=([^&]+)/);
        if (modeMatch) mode = modeMatch[1];
      }

      return sessionId ? { sessionId, mode } : null;
    } catch {
      return null;
    }
  };
  const scanSessionParam = getScanSessionParam();
  if (scanSessionParam) {
    return <MobileDocScannerView sessionId={scanSessionParam.sessionId} mode={scanSessionParam.mode} />;
  }

  const [session, setSession] = useState(() => { try { return JSON.parse(localStorage.getItem('bantos_session')); } catch { return null; } });
  const [activeScope, setActiveScope] = useState(session?.scope || null);
  const [view, setView] = useState(() => {
    try {
      const savedSession = JSON.parse(localStorage.getItem('bantos_session'));
      return savedSession?.last_view || 'manage-dashboard';
    } catch {
      return 'manage-dashboard';
    }
  });
  const [expandedMenus, setExpandedMenus] = useState(['setup', 'records', 'trustonic-menu']);
  const [summary, setSummary] = useState({ totalClients: 0, totalContracts: 0, totalInventory: 0, totalProducts: 0, totalDataCollections: 0, totalPaid: 0 });
  const [data, setData] = useState({ clients: [], contracts: [], inventory: [], payments: [], products: [], paymentPlans: [], orgStructure: [], actions: [], audit: [], dataCollections: [], trustonic: { devices: [], summary: [] }, trustonicLogs: [], users: [] });
  const [syncing, setSyncing] = useState(false);
  const [syncingTrustonic, setSyncingTrustonic] = useState(false);
  const [syncingTrustonicLogs, setSyncingTrustonicLogs] = useState(false);
  const [modalState, setModalState] = useState({ type: null, open: false, item: null });
  const [actionFormState, setActionFormState] = useState({ open: false, actionType: null, prefillData: null });
  const [incompleteActions, setIncompleteActions] = useState([]);
  const [isRegistering, setIsRegistering] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [whitelabel, setWhitelabel] = useState(null);
  const [globalSettings, setGlobalSettings] = useState(null);

  const fetchGlobalSettings = useCallback(async (tenantId) => {
    try {
      const res = await axios.get(`${API}/backoffice/settings?tenantId=${tenantId}`);
      if (res.data) {
        setWhitelabel({
          whitelabel_name: res.data.whitelabel_name || '',
          whitelabel_logo: res.data.whitelabel_logo || ''
        });
        setGlobalSettings(res.data);
      } else {
        setWhitelabel(null);
        setGlobalSettings(null);
      }
    } catch (e) {
      console.error('Error fetching global settings:', e);
      setWhitelabel(null);
      setGlobalSettings(null);
    }
  }, []);

  useEffect(() => {
    const handleWhitelabelUpdate = () => {
      const currentSession = JSON.parse(localStorage.getItem('bantos_session'));
      if (currentSession?.tenantId) {
        fetchGlobalSettings(currentSession.tenantId);
      }
    };
    window.addEventListener('whitelabel-updated', handleWhitelabelUpdate);
    return () => window.removeEventListener('whitelabel-updated', handleWhitelabelUpdate);
  }, [fetchGlobalSettings]);

  useEffect(() => {
    if (session?.tenantId) {
      fetchGlobalSettings(session.tenantId);
    } else {
      setWhitelabel(null);
    }
  }, [session?.tenantId, fetchGlobalSettings]);

  // Estado para flujo de selección de tenant SuperAdmin
  const [loginStep, setLoginStep] = useState('credentials'); // 'credentials' | 'tenant-select'
  const [loginCredentials, setLoginCredentials] = useState({ username: '', password: '' });
  const [availableTenants, setAvailableTenants] = useState([]);
  const [selectedTenantId, setSelectedTenantId] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const refreshData = useCallback(async () => {
    const tenantId = session?.tenantId;
    if (!tenantId) return;
    try {
      const config = { 
        params: { 
          tenantId,
          userId: activeScope?.userId || session?.id,
          username: activeScope?.username || session?.username,
          role: session?.role,
          storeId: session?.store_id || session?.storeId,
          orgId: (activeScope?.orgName === 'Tienda Central' || !activeScope?.orgId) ? undefined : activeScope?.orgId,
          scopeRole: activeScope?.role || undefined
        } 
      };
      const [sumRes, cliRes, conRes, invRes, payRes, proRes, ppRes, orgRes, actRes, dcRes, audRes, truRes, truLogRes, usrRes, dftRes] = await Promise.allSettled([
        axios.get(`${API}/backoffice/summary`, config),
        axios.get(`${API}/backoffice/clients`, config),
        axios.get(`${API}/backoffice/contracts`, config),
        axios.get(`${API}/backoffice/inventory`, config),
        axios.get(`${API}/backoffice/payments`, config),
        axios.get(`${API}/backoffice/products`, config),
        axios.get(`${API}/backoffice/payment-plans`, config),
        axios.get(`${API}/backoffice/org-structure`, config),
        axios.get(`${API}/backoffice/actions`, config),
        axios.get(`${API}/backoffice/data-collections`, config),
        axios.get(`${API}/backoffice/audit`, config),
        axios.get(`${API}/backoffice/trustonic-devices`, config),
        axios.get(`${API}/backoffice/trustonic-logs`, config),
        axios.get(`${API}/backoffice/users`, config),
        axios.get(`${API}/backoffice/drafts`, config)
      ]);
      if (sumRes.status === 'fulfilled') setSummary(sumRes.value.data);
      if (dftRes && dftRes.status === 'fulfilled') {
        setIncompleteActions(dftRes.value.data.map(d => {
          try {
            const parsed = JSON.parse(d.payload);
            return { ...parsed, creator_name: d.creator_name, db_id: d.id };
          } catch(e) {
            return { id: d.id, status: d.status, creator_name: d.creator_name };
          }
        }));
      }
      setData({
        clients: cliRes.status === 'fulfilled' ? cliRes.value.data : [],
        contracts: conRes.status === 'fulfilled' ? conRes.value.data : [],
        inventory: invRes.status === 'fulfilled' ? invRes.value.data : [],
        payments: payRes.status === 'fulfilled' ? payRes.value.data : [],
        products: proRes.status === 'fulfilled' ? proRes.value.data : [],
        paymentPlans: ppRes.status === 'fulfilled' ? ppRes.value.data : [],
        orgStructure: orgRes.status === 'fulfilled' ? orgRes.value.data : [],
        actions: actRes.status === 'fulfilled' ? actRes.value.data : [],
        dataCollections: dcRes.status === 'fulfilled' ? dcRes.value.data : [],
        audit: audRes.status === 'fulfilled' ? audRes.value.data : [],
        trustonic: truRes.status === 'fulfilled' ? truRes.value.data : { devices: [], summary: [] },
        trustonicLogs: truLogRes && truLogRes.status === 'fulfilled' ? truLogRes.value.data : [],
        users: usrRes.status === 'fulfilled' ? usrRes.value.data : []
      });
    } catch (e) { console.error(e); }
  }, [session, activeScope]);
  useEffect(() => {
    const reqInterceptor = axios.interceptors.request.use(config => {
      try {
        const tk = JSON.parse(localStorage.getItem('bantos_session') || 'null')?.token;
        if (tk && !config.headers?.Authorization) { config.headers = config.headers || {}; config.headers.Authorization = `Bearer ${tk}`; }
      } catch (_) { /* sin token */ }
      if (session && config.method !== 'get') {
        config.headers = config.headers || {};
        if (session.username) config.headers['X-Actor-Username'] = session.username;
        if (config.data && typeof config.data === 'object' && !(config.data instanceof FormData)) {
          config.data.storeId = session.store_id || session.storeId;
          config.data.role = session.role;
          if (config.data.username === undefined || config.data.username === null || config.data.username === '') {
            config.data.username = session.username;
          }
          config.data.actorUsername = session.username;
        } else if (config.data instanceof FormData) {
          if (!config.data.has('storeId')) config.data.append('storeId', session.store_id || session.storeId || '');
          if (!config.data.has('role')) config.data.append('role', session.role || '');
          if (!config.data.has('username')) config.data.append('username', session.username || '');
        }
      }
      return config;
    });
    // Tras cada operación de escritura exitosa, refresca el módulo de Auditoría automáticamente
    let auditTimer = null;
    const resInterceptor = axios.interceptors.response.use(response => {
      const method = response.config?.method;
      if (session?.tenantId && method && method !== 'get' && !String(response.config.url || '').includes('/auth')) {
        clearTimeout(auditTimer);
        auditTimer = setTimeout(async () => {
          try {
            const r = await axios.get(`${API}/backoffice/audit`, { params: {
              tenantId: session.tenantId,
              userId: activeScope?.userId || session?.id,
              role: session?.role,
              scopeRole: activeScope?.role || undefined
            } });
            setData(prev => ({ ...prev, audit: r.data }));
          } catch (_) { /* silencioso */ }
        }, 600);
      }
      return response;
    }, async error => {
      const orig = error.config;
      const code = error.response?.data?.code;
      if (error.response?.status === 401 && (code === 'TOKEN_EXPIRED' || code === 'TOKEN_INVALID') && orig && !orig._retried && !String(orig.url || '').includes('/auth/refresh')) {
        orig._retried = true;
        try {
          const cur = JSON.parse(localStorage.getItem('bantos_session') || 'null');
          if (!cur?.refreshToken) throw new Error('sin refresh');
          const r = await axios.post(`${API}/auth/refresh`, { refreshToken: cur.refreshToken });
          const ns = { ...cur, token: r.data.token, refreshToken: r.data.refreshToken };
          localStorage.setItem('bantos_session', JSON.stringify(ns));
          orig.headers = { ...(orig.headers || {}), Authorization: `Bearer ${ns.token}` };
          return axios(orig);
        } catch (_) {
          localStorage.removeItem('bantos_session');
          window.location.reload();
        }
      }
      return Promise.reject(error);
    });
    return () => {
      axios.interceptors.request.eject(reqInterceptor);
      axios.interceptors.response.eject(resInterceptor);
      clearTimeout(auditTimer);
    };
  }, [session, activeScope]);

  // Reset state on tenant switch to ensure clean multi-tenant isolation
  useEffect(() => {
    if (session?.tenantId) {
      setData({ 
        clients: [], 
        contracts: [], 
        inventory: [], 
        payments: [], 
        products: [], 
        paymentPlans: [], 
        orgStructure: [], 
        actions: [], 
        audit: [], 
        dataCollections: [], 
        trustonic: { devices: [], summary: [] }, 
        trustonicLogs: [], 
        users: [] 
      });
      refreshData();
    }
  }, [session?.tenantId]);

  useEffect(() => { refreshData(); }, [view, refreshData]);

  const handleAddInventory = async (productName, imeiValue, variantValue) => {
    const sn = imeiValue || window.prompt(`Ingrese el IMEI para ${productName}:`);
    if (!sn) return;
    try {
      await axios.post(`${API}/backoffice/inventory`, { tenantId: session.tenantId, serialNumber: sn, model: productName, variant: variantValue, status: 'UNASSIGNED' });
      await refreshData();
    } catch (e) {
      throw new Error(e.response?.data?.error || e.message);
    }
  };

  const handleEditInventory = async (inventoryItem, newImeiValue, newVariantValue) => {
    if (!inventoryItem || !newImeiValue) return;
    try {
      await axios.put(`${API}/backoffice/inventory/${inventoryItem.id || inventoryItem.upya_id}`, {
        tenantId: session.tenantId,
        serialNumber: newImeiValue,
        model: inventoryItem.model,
        variant: newVariantValue,
        status: inventoryItem.status
      });
      await refreshData();
    } catch (e) {
      throw new Error(e.response?.data?.error || e.message);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await axios.post(`${API}/sync/bootstrap`, { 
        tenantId: session.tenantId
      });
      await refreshData();
      alert(`✅ ${res.data.message || 'Sincronización masiva iniciada en segundo plano.'}\n\nPuedes continuar usando el panel mientras los datos se actualizan internamente.`);
    } catch (e) { 
      console.error('Sync error:', e);
      alert('Error de sincronización: ' + (e.response?.data?.error || e.message)); 
    }
    finally { setSyncing(false); }
  };

  const handleSyncTrustonic = async () => {
    setSyncingTrustonic(true);
    try {
      const res = await axios.post(`${API}/sync/trustonic`, { 
        tenantId: session.tenantId
      });
      await refreshData();
      const count = res.data.devicesCount || res.data.count || 0;
      const src = res.data.source || 'API';
      alert(`✅ Sincronización de Trustonic completada (${src})\n• Equipos procesados: ${count}`);
    } catch (e) { 
      alert('Error en sincronización Trustonic: ' + (e.response?.data?.error || e.message)); 
    } finally { setSyncingTrustonic(false); }
  };

  const handleSyncTrustonicLogs = async () => {
    setSyncingTrustonicLogs(true);
    try {
      const res = await axios.post(`${API}/sync/trustonic-logs`, { tenantId: session.tenantId });
      if (res.data.success) {
        await refreshData();
        alert(`✅ Auditoría actualizada (${res.data.source})\n• Equipos procesados: ${res.data.count}`);
      } else {
        alert(`⚠️ Sincronización parcial\n${res.data.message}`);
      }
    } catch (e) { 
      alert('Error: ' + (e.response?.data?.error || e.message)); 
    } finally { setSyncingTrustonicLogs(false); }
  };

  const handleSavePayment = async (paymentData) => {
    try {
      let finalContractId = paymentData.contract_id;

      if (!finalContractId && paymentData.selectedProductId) {
        const product = data.products?.find(p => p.upya_id == paymentData.selectedProductId);
        const deal = data.paymentPlans?.find(d => d.upya_id == paymentData.selectedDeal);
        const contractPayload = {
          client_id: paymentData.client_id,
          product_name: product?.name || '',
          deal_name: deal?.name || '',
          total_value: deal?.total_cost || paymentData.amount || 0,
          paid_value: paymentData.amount || 0,
          status: 'Signed',
          tenantId: session.tenantId,
          userId: session.id,
          orgId: session.scope?.orgId
        };
        const cRes = await axios.post(`${API}/backoffice/contracts`, contractPayload);
        if (cRes.data && cRes.data.id) {
          finalContractId = cRes.data.id;
        }
      }

      const payload = { ...paymentData, contract_id: finalContractId, tenantId: session.tenantId, userId: session.id, orgId: session.scope?.orgId, imei: paymentData.serialNumber || paymentData.imei || null };
      let savedItem = paymentData;
      const paymentIdToUpdate = modalState.item?.upya_id || modalState.item?.id;
      
      if (paymentData._isFiniquito) {
        const settlePayload = {
          tenantId: session.tenantId, userId: session.id, orgId: session.scope?.orgId,
          amount: paymentData.amount, method: paymentData.method, notes: 'Finiquito procesado',
          imei: payload.imei
        };
        const res = await axios.post(`${API}/backoffice/contracts/${finalContractId}/settle`, settlePayload);
        savedItem = { ...paymentData, id: res.data.payment_id, status: 'COMPLETED' };
      } else {
        if (paymentIdToUpdate) {
          await axios.put(`${API}/backoffice/payments/${paymentIdToUpdate}`, payload);
        } else {
          const res = await axios.post(`${API}/backoffice/payments`, payload);
          if (res.data && res.data.id) {
            savedItem = { ...paymentData, id: res.data.id };
          }
        }
      }
      
      setModalState({ type: null, open: false, item: null });
      refreshData();
      console.log('Pago guardado exitosamente:', savedItem);
      return savedItem;
    } catch (e) {
      alert(e.response?.data?.error || 'Error al guardar el pago');
    }
  };

  const handleSaveContract = async (contractData, mode = false) => {
    try {
      const id = modalState.item?.upya_id || modalState.item?.contract_number;
      const tenantId = session.tenantId;
      let res;
      if (mode === true) { // Import
        const fd = contractData instanceof FormData ? contractData : new FormData();
        if (!(contractData instanceof FormData)) Object.entries(contractData).forEach(([k,v]) => fd.append(k,v));
        fd.append('tenantId', tenantId);
        fd.append('userId', session.id);
        if (session.scope?.orgId) fd.append('orgId', session.scope.orgId);
        res = await axios.post(`${API}/backoffice/contracts/import-and-sign`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      } else if (mode === 'generate') { // Generate from form
        res = await axios.post(`${API}/backoffice/contracts/generate-and-sign`, { 
          contractData, 
          signatureData: contractData.signatureData, 
          tenantId, 
          userId: session.id, 
          orgId: session.scope?.orgId 
        });
      } else {
        const payload = { ...contractData, tenantId, userId: session.id, orgId: session.scope?.orgId };
        if (id) {
          res = await axios.put(`${API}/backoffice/contracts/${id}`, payload);
        } else {
          res = await axios.post(`${API}/backoffice/contracts`, payload);
        }
      }
      setModalState({ type: null, open: false, item: null });
      await refreshData();
      return res?.data;
    } catch (e) {
      alert(e.response?.data?.error || e.message || 'Error al guardar el contrato');
    }
  };

  const handleSaveSignature = async (signatureData) => {
    try {
      const id = modalState.item?.upya_id || modalState.item?.contract_number;
      await axios.post(`${API}/backoffice/contracts/${id}/sign`, { signatureData, tenantId: session.tenantId });
      setModalState({ type: null, open: false, item: null });
      await refreshData();
      alert('✅ Contrato firmado exitosamente');
    } catch (e) {
      alert(e.response?.data?.error || 'Error al firmar el contrato');
    }
  };

  const handleSaveProduct = async (productData) => {
    try {
      const payload = { username: session.username, productData, tenantId: session.tenantId };
      if (modalState.item) await axios.put(`${API}/backoffice/products/${modalState.item.upya_id}`, payload);
      else await axios.post(`${API}/backoffice/products`, payload);
      setModalState({ type: null, open: false, item: null });
      await refreshData();
    } catch (e) { alert(e.message); }
  };

  const handleDeleteProduct = async (product) => {
    if (!window.confirm(`¿Estás seguro de que deseas eliminar el producto ${product.name}?`)) return;
    try {
      await axios.delete(`${API}/backoffice/products/${product.upya_id}?tenantId=${session.tenantId}`);
      refreshData();
    } catch (e) { alert(e.response?.data?.error || e.message); }
  };

  const handleSaveTerm = async (planData) => {
    try {
      const payload = { planData, tenantId: session.tenantId };
      if (modalState.item) await axios.put(`${API}/backoffice/payment-plans/${modalState.item.upya_id}`, payload);
      else await axios.post(`${API}/backoffice/payment-plans`, payload);
      setModalState({ type: null, open: false, item: null });
      refreshData();
    } catch (e) { alert(e.message); }
  };

  const handleDeleteTerm = async (term) => {
    if (!window.confirm(`¿Estás seguro de que deseas eliminar el término ${term.name}?`)) return;
    try {
      await axios.delete(`${API}/backoffice/payment-plans/${term.upya_id}?tenantId=${session.tenantId}`);
      refreshData();
    } catch (e) { alert(e.response?.data?.error || e.message); }
  };

  const handleSaveCollection = async (collectionData) => {
    try {
      const payload = { username: session.username, collectionData, tenantId: session.tenantId };
      if (modalState.item) await axios.put(`${API}/backoffice/data-collections/${modalState.item.upya_id}`, payload);
      else await axios.post(`${API}/backoffice/data-collections`, payload);
      setModalState({ type: null, open: false, item: null });
      refreshData();
    } catch (e) { alert(e.message); }
  };

  const handleSaveAction = async (formData) => {
    try {
      const payload = { ...formData, tenantId: session.tenantId };
      if (modalState.item) {
        await axios.put(`${API}/backoffice/actions/${modalState.item.upya_id}`, payload);
      } else {
        await axios.post(`${API}/backoffice/actions`, payload);
      }
      refreshData();
    } catch (e) {
      console.error('Error saving action:', e);
      alert('Error al guardar la acción');
    }
  };

  const handleSaveDevice = async (deviceData) => {
    try {
      const payload = { ...deviceData, tenantId: session.tenantId };
      if (modalState.item) {
        await axios.put(`${API}/backoffice/trustonic-devices/${modalState.item.imei1}`, payload);
      } else {
        await axios.post(`${API}/backoffice/trustonic-devices`, payload);
      }
      setModalState({ type: null, open: false, item: null });
      refreshData();
    } catch (e) {
      alert(e.response?.data?.error || 'Error al guardar el dispositivo');
    }
  };

  const handleSaveClient = async (clientData) => {
    try {
      const clientId = clientData.upya_id || clientData.id;
      if (clientId) {
        await axios.put(`${API}/backoffice/clients/${clientId}`, { ...clientData, tenantId: session.tenantId });
      } else {
        await axios.post(`${API}/backoffice/clients`, { ...clientData, tenantId: session.tenantId });
      }
      setModalState({ type: null, open: false, item: null });
      refreshData();
    } catch (e) {
      alert(e.response?.data?.error || 'Error al guardar el cliente');
    }
  };

  const handleGenerateWallet = async (clientId) => {
    try {
      const res = await axios.post(`${API}/backoffice/clients/${clientId}/wallet`, { tenantId: session.tenantId });
      if (res.data.success) {
        alert(`✅ Wallet generada exitosamente\nCLABE: ${res.data.clabe || 'Pendiente'}`);
        await refreshData();
        if (modalState.open && modalState.item?.upya_id === clientId) {
          setModalState(prev => ({ ...prev, item: { ...prev.item, clabe: res.data.clabe, wallet_account_id: res.data.dcAccountId, wallet_client_id: res.data.dcClientId } }));
        }
      }
    } catch (e) { 
      console.error('Wallet Gen Error:', e);
      alert('Error al generar wallet: ' + (e.response?.data?.error || e.message)); 
    }
  };

  const handleNewContract = () => {
    console.log('Opening modal...');
    setModalState({ type: 'contract', open: true, item: null });
  };

  const handleOpenPaymentForContract = (contract) => {
    // 1. Calcular fechas recurrentes (día del mes actual para los siguientes 3 meses)
    const today = new Date();
    const day = today.getDate().toString().padStart(2, '0');
    
    // Buscar el plan de pago asociado para calcular el enganche y pagos recurrentes
    const plan = (data.paymentPlans || []).find(p => p.name === contract.deal_name);
    let initialAmount = contract.upfront_payment || 0;
    let isRecurring = (contract.deal_name || '').toLowerCase().includes('mes');
    let repaymentFreq = null;
    let repaymentAmt = null;
    
    if (plan && plan.type === 'INSTALMENTS') {
      isRecurring = true;
      const totalValue = parseFloat(contract.total_value) || 0;
      
      const upfrontPct = parseFloat(plan.upfront_percentage) || 0;
      const calculatedInitial = upfrontPct;
      
      const interestPct = parseFloat(plan.interest_percentage) || 0;
      const remainingBalance = totalValue - calculatedInitial;
      const totalWithInterest = remainingBalance * (1 + (interestPct / 100));
      
      const iters = parseInt(plan.installments_count) || 1;
      repaymentAmt = (totalWithInterest / iters).toFixed(2);
      
      initialAmount = calculatedInitial.toFixed(2);
      repaymentFreq = plan.frequency_days;
    }
    
    const prefillPayment = {
      amount: initialAmount,
      method: (plan && plan.type === 'INSTALMENTS') ? 'Tarjeta Crédito' : 'Transferencia',
      status: 'Pending',
      contract_id: contract.contract_number || '',
      client_id: contract.client_id || '',
      payment_date: new Date().toISOString().split('T')[0],
      is_recurring: isRecurring,
      recurring_dates: isRecurring ? [day] : [],
      repayment_frequency: repaymentFreq,
      repayment_amount: repaymentAmt
    };

    setModalState({ type: 'payment', open: true, item: prefillPayment });
  };

  if (!session) return (
    <div className="relative min-h-dvh bg-slate-50 flex items-center justify-center p-5 md:p-8">
      <div className="absolute top-5 right-5"><LangSwitch /></div>
      <div className="w-full max-w-[440px] bg-white rounded-[48px] p-10 shadow-2xl text-center">
        <div className="w-16 h-16 bg-blue-600 rounded-[22px] flex items-center justify-center text-white mx-auto mb-8 shadow-xl shadow-blue-600/40"><ShieldCheck size={32} /></div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tighter mb-2">{t('Plataforma LMS')}</h1>
        <p className="text-blue-600 font-black text-[12px] tracking-wide mb-8">{t('para Bantos LLC')}</p>

        {!isRegistering ? (
          <div className="space-y-4">
            {loginError && (
              <div className="bg-red-50 border border-red-100 rounded-2xl px-5 py-3 text-red-600 text-xs font-bold text-left flex items-center gap-2">
                <AlertCircle size={14} />{loginError}
              </div>
            )}

            {/* PASO 1: Credenciales */}
            {loginStep === 'credentials' && (
              <>
                <input id="u" type="text" placeholder={t('Usuario')} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 px-6 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all" />
                <div className="relative w-full">
                  <input 
                    id="p" 
                    type={showPassword ? "text" : "password"} 
                    placeholder={t('Contraseña')} 
                    className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 pl-6 pr-14 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all" 
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 transition-colors"
                    title={showPassword ? t('Ocultar contraseña') : t('Mostrar contraseña')}
                  >
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
                <input id="tid" type="text" placeholder={t('Tenant ID (ej. c-romel)')} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 px-6 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all" />
                <button
                  disabled={loginLoading}
                  onClick={async () => {
                    const u = document.getElementById('u').value.trim();
                    const p = document.getElementById('p').value;
                    const tid = document.getElementById('tid').value.trim();
                    if (!u || !p || !tid) { setLoginError(t('Usuario, Tenant ID y Contraseña son requeridos')); return; }
                    setLoginError('');
                    setLoginLoading(true);
                    try {
                      const res = await axios.post(`${API}/backoffice/auth`, { username: u, password: p, tenantId: tid });
                      if (res.data.success) {
                        if (res.data.user?.role === 'superadmin') {
                          // SuperAdmin: cargar lista de tenants y avanzar al selector
                          setLoginCredentials({ username: u, password: p });
                          const tenantsRes = await axios.get(`${API}/backoffice/tenant-list`);
                          setAvailableTenants(tenantsRes.data || []);
                          setSelectedTenantId(tid); // Pre-seleccionar el tenant escrito
                          setLoginStep('tenant-select');
                        } else {
                          // Usuario normal: sesión directa
                          const s = { ...res.data.user, token: res.data.token, refreshToken: res.data.refreshToken };
                          localStorage.setItem('bantos_session', JSON.stringify(s));
                          setSession(s);
                        }
                      }
                    } catch (err) {
                      setLoginError(err.response?.data?.message || t('Credenciales incorrectas o denegadas.'));
                    } finally {
                      setLoginLoading(false);
                    }
                  }}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white py-5 rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl shadow-blue-600/30 transition-all"
                >{loginLoading ? t('Autenticando...') : t('Acceder')}</button>
              </>
            )}


            {/* PASO 2: Selector de Tenant (solo SuperAdmin) */}
            {loginStep === 'tenant-select' && (
              <>
                <div className="bg-blue-50 border border-blue-100 rounded-2xl px-5 py-3 text-blue-700 text-xs font-bold text-left flex items-center gap-2 mb-2">
                  <ShieldCheck size={14} /> {t('SuperAdmin — Selecciona el tenant a gestionar')}
                </div>
                <select
                  value={selectedTenantId}
                  onChange={e => setSelectedTenantId(e.target.value)}
                  className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 px-6 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all"
                >
                  <option value="">{t('-- Selecciona un tenant --')}</option>
                  {availableTenants.map(t => (
                    <option key={t.tenant_id} value={t.tenant_id}>
                      {t.company_name || t.tenant_id}
                    </option>
                  ))}
                </select>
                <button
                  disabled={!selectedTenantId || loginLoading}
                  onClick={async () => {
                    if (!selectedTenantId) return;
                    setLoginLoading(true);
                    setLoginError('');
                    try {
                      const res = await axios.post(`${API}/backoffice/auth`, {
                        username: loginCredentials.username,
                        password: loginCredentials.password,
                        tenantId: selectedTenantId
                      });
                      if (res.data.success) {
                        const s = { ...res.data.user, token: res.data.token, refreshToken: res.data.refreshToken };
                        localStorage.setItem('bantos_session', JSON.stringify(s));
                        setSession(s);
                      }
                    } catch (err) {
                      setLoginError(err.response?.data?.message || 'Error al acceder al tenant.');
                    } finally {
                      setLoginLoading(false);
                    }
                  }}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white py-5 rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl shadow-blue-600/30 transition-all"
                >{loginLoading ? t('Accediendo...') : t('Entrar al Tenant')}</button>
                <button
                  onClick={() => { setLoginStep('credentials'); setLoginError(''); }}
                  className="w-full text-slate-400 font-bold text-xs py-2 hover:text-slate-600 transition-all"
                >{t('← Volver')}</button>
              </>
            )}

            <p className="text-sm font-bold text-slate-400 mt-4">{t('¿No tienes cuenta?')} <button onClick={() => setIsRegistering(true)} className="text-blue-600">{t('Regístrate')}</button></p>
          </div>
        ) : (
          <div className="space-y-3">
            <input id="reg_u" type="text" placeholder={t('Nombre de Usuario')} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all" />
            <input id="reg_e" type="email" placeholder={t('Correo Electrónico')} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all" />
            <input id="reg_p" type="password" placeholder={t('Contraseña')} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all" />
            <input id="reg_cn" type="text" placeholder={t('Nombre de Contacto')} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all" />
            <input id="reg_co" type="text" placeholder={t('Nombre de Empresa')} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all" />
            <input id="reg_ph" type="text" placeholder={t('Teléfono')} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all" />
            <input id="reg_tid" type="text" placeholder={t('Tenant ID (ej. c-romel)')} className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3 px-5 font-bold text-slate-800 outline-none focus:border-blue-600 transition-all" />
            <button onClick={async (e) => {
              const u = document.getElementById('reg_u').value;
              const e_mail = document.getElementById('reg_e').value;
              const p = document.getElementById('reg_p').value;
              const cn = document.getElementById('reg_cn').value;
              const co = document.getElementById('reg_co').value;
              const ph = document.getElementById('reg_ph').value;
              const tid = document.getElementById('reg_tid').value;
              if (!u || !p || !tid) return alert('Usuario, Contraseña y Tenant ID son requeridos');
              try {
                await axios.post(`${API}/auth/register`, { username: u, email: e_mail, password: p, contactName: cn, companyName: co, phone: ph, tenantId: tid });
                alert('Registro exitoso. Ahora puedes iniciar sesión.');
                setIsRegistering(false);
              } catch (err) { alert('Error en el registro'); }
            }} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-4 rounded-xl font-black uppercase tracking-widest text-xs shadow-xl shadow-emerald-600/30 transition-all">{t('Registrar')}</button>
            <p className="text-sm font-bold text-slate-400 mt-2">{t('¿Ya tienes cuenta?')} <button onClick={() => setIsRegistering(false)} className="text-blue-600">{t('Inicia Sesión')}</button></p>
          </div>
        )}
      </div>
    </div>
  );

  const isAdmin = session?.role === 'admin' || session?.role === 'superadmin' || session?.tenant_id === 'Super Admin Global' || session?.tenantId === 'Super Admin Global';

  const navItems = [
    { section: t('Operación'), items: [
      { id: 'manage-dashboard', label: t('Dashboard'), icon: LayoutDashboard },
      { id: 'setup', label: t('Setup'), icon: Settings2, children: [
        { id: 'setup-products', label: t('Productos'), icon: Tag },
        ...(isAdmin ? [{ id: 'setup-terms', label: t('Términos & Condiciones'), icon: ShieldCheck }] : []),
        ...(isAdmin ? [{ id: 'setup-org', label: t('Organización'), icon: Building2 }] : []),
        ...(isAdmin ? [{ id: 'setup-users', label: t('Usuarios'), icon: Users }] : []),
        ...(isAdmin ? [{ id: 'setup-transfers', label: t('Transferencias'), icon: ArrowRightLeft }] : []),
      ]},
      { id: 'records', label: t('Registro'), icon: BookOpen, children: [
        { id: 'record-actions', label: t('Ventas'), icon: Zap },
        { id: 'manage-clients', label: t('Clientes'), icon: Users },
        { id: 'manage-contracts', label: t('Contratos'), icon: FileText },
        { id: 'manage-payments', label: t('Pagos'), icon: CreditCard },
      ]},
      { id: 'trustonic-menu', label: t('Trustonic'), icon: Smartphone, children: [
        { id: 'manage-trustonic', label: t('Dispositivos'), icon: Smartphone },
        { id: 'manage-trustonic-logs', label: t('Movimientos'), icon: Activity },
      ]},
      { id: 'manage-audit', label: t('Auditoría'), icon: Clock },
    ]},
    ...(isAdmin ? [{ section: t('Estructura'), items: [
      { id: 'setup-messaging', label: t('Mensajería'), icon: Mail },
      { id: 'setup-config', label: t('Sistema'), icon: Settings2 },
      { id: 'setup-apikeys', label: t('Integraciones API'), icon: KeyRound }
    ]}] : []),
  ];

  const isAgent = session?.role === 'agent' || session?.role === 'agente';
  const allowedAgentItems = ['manage-dashboard', 'setup-products', 'record-actions', 'manage-contracts', 'manage-payments'];

  const filteredNavItems = isAgent
    ? navItems.map(section => {
        const newItems = section.items.map(item => {
          if (allowedAgentItems.includes(item.id)) return item;
          if (item.children) {
            const filteredChildren = item.children.filter(child => allowedAgentItems.includes(child.id));
            if (filteredChildren.length > 0) {
              return { ...item, children: filteredChildren };
            }
          }
          return null;
        }).filter(Boolean);
        return { ...section, items: newItems };
      }).filter(section => section.items.length > 0)
    : navItems;

  return (
    <div className="flex min-h-dvh bg-slate-50 font-sans text-slate-800">
      {isMobileMenuOpen && <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 md:hidden" onClick={() => setIsMobileMenuOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 w-72 bg-white border-r border-slate-100 flex flex-col p-8 shrink-0 transform transition-transform duration-300 md:relative md:translate-x-0 ${isMobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}`}>
        <div className="flex items-center gap-3 mb-10">
          {whitelabel?.whitelabel_logo ? (
            <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-50 flex items-center justify-center border border-slate-100 shadow-sm">
              <img src={whitelabel.whitelabel_logo} alt={t('Logo')} className="w-full h-full object-contain" />
            </div>
          ) : (
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-600/30">
              <ShieldCheck size={22} />
            </div>
          )}
          <div className="leading-none flex-1 truncate pr-2">
            {whitelabel?.whitelabel_name ? (
              <p className="font-black text-slate-900 text-base tracking-tight leading-tight truncate whitespace-normal break-words line-clamp-2">{whitelabel.whitelabel_name}</p>
            ) : (
              <>
                <p className="font-black text-slate-900 text-base tracking-tight leading-tight">{t('Plataforma LMS')}</p>
                <p className="text-blue-600 font-black text-[11px] tracking-wide">{t('para Bantos LLC')}</p>
              </>
            )}
          </div>
        </div>
        
        {/* Context Selector for Hierarchy */}
        {session && (session.role === 'admin' || session.scope?.role === 'MANAGER') && (
          <div className="mb-10 p-5 bg-slate-50 rounded-[28px] border border-slate-100/50">
            <div className="flex items-center gap-2 mb-3">
              <Building2 size={14} className="text-blue-600" />
              <p className="text-[10px] font-black uppercase tracking-[0.15em] text-slate-400">{t('Contexto Operativo')}</p>
            </div>
            <select 
              className="w-full bg-white border-2 border-slate-100 rounded-2xl py-2.5 px-4 text-xs font-bold text-slate-700 outline-none focus:border-blue-600 transition-all cursor-pointer shadow-sm"
              value={activeScope?.userId ? `user_${activeScope.userId}` : activeScope?.orgId ? `org_${activeScope.orgId}` : ''}
              onChange={(e) => {
                const val = e.target.value;
                let newScope = null;
                if (!val) newScope = session.role === 'admin' ? null : session.scope;
                else if (val.startsWith('org_')) {
                  const id = val.replace('org_', '');
                  const org = data.orgStructure.find(o => o.id == id);
                  newScope = { orgId: org.id, orgName: org.name, orgType: org.type, role: 'MANAGER' };
                } else if (val.startsWith('user_')) {
                  const id = val.replace('user_', '');
                  const user = data.users.find(u => u.id == id);
                  newScope = { userId: user.id, username: user.username, orgType: 'Agente', role: 'STAFF' };
                }
                setActiveScope(newScope);
                if (session) {
                  const updatedSession = { ...session, scope: newScope };
                  localStorage.setItem('bantos_session', JSON.stringify(updatedSession));
                  setSession(updatedSession);
                }
              }}
            >
              {session.role === 'admin' && <option value="">{t('Global / Central')}</option>}
              <optgroup label={t('Tiendas y Organizaciones')}>
                {data.orgStructure.filter(o => o.type !== 'COUNTRY' && (session.role === 'admin' || String(o.id) === String(session?.scope?.orgId || session?.org_id) || String(o.id) === String(session?.storeId || session?.store_id))).map(o => (
                  <option key={`org_${o.id}`} value={`org_${o.id}`}>
                    {o.type === 'BRANCH' ? '🏢 ' : '🛒 '} {o.name}
                  </option>
                ))}
              </optgroup>
              {data.users && (() => {
                const sOrgId = session?.scope?.orgId || session?.org_id;
                const sStoreId = session?.storeId || session?.store_id;
                const uniqueUsers = [...new Map(data.users.filter(u => u.global_role !== 'admin' && u.global_role !== 'superadmin' && (session.role === 'admin' || (u.org_id && String(u.org_id) === String(sOrgId)) || (u.store_id && String(u.store_id) === String(sStoreId)) || (u.store_id && String(u.store_id) === String(sOrgId)))).map(u => [u.id, u])).values()];
                if (uniqueUsers.length === 0) return null;
                return (
                  <optgroup label={t('Agentes / Usuarios')}>
                    {uniqueUsers.map(u => (
                      <option key={`user_${u.id}`} value={`user_${u.id}`}>
                        👤 {u.contact_name || u.username} ({u.global_role})
                      </option>
                    ))}
                  </optgroup>
                );
              })()}
            </select>
            {activeScope && (
              <div className="mt-3 flex items-center gap-2 px-1">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
                <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">{t('Filtrado por:')} {activeScope.orgType}</p>
              </div>
            )}
          </div>
        )}
        <nav className="flex-1 space-y-6 overflow-y-auto">
          {filteredNavItems.map(({ section, items }) => (
            <div key={section}>
              <p className="text-[12px] font-black uppercase tracking-[0.18em] text-slate-300 px-4 mb-3">{section}</p>
              <div className="space-y-0.5">{items.map(({ id, label, icon: Icon, children }) => (
                <div key={id} className="space-y-1">
                  <button onClick={() => { if (children) { setExpandedMenus(prev => prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]); } else { setView(id); setIsMobileMenuOpen(false); } }} className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl font-bold text-base transition-all ${view === id || (children && children.some(c => c.id === view)) ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/25' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}>
                    <div className="flex items-center gap-3"><Icon size={20} /> {label}</div>
                    {children && (expandedMenus.includes(id) ? <ChevronDown size={16} className="opacity-50" /> : <ChevronRight size={16} className="opacity-50" />)}
                  </button>
                  {children && expandedMenus.includes(id) && (<div className="ml-4 pl-4 border-l border-slate-100 space-y-1 mt-1">{children.map(child => (<button key={child.id} onClick={() => { setView(child.id); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg font-bold text-sm transition-all ${view === child.id ? 'text-blue-600 bg-blue-50' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-50'}`}><child.icon size={16} /> {child.label}</button>))}</div>)}
                </div>
              ))}</div>
            </div>
          ))}
          <div className="pt-4 border-t border-slate-50">
            <button onClick={() => { localStorage.removeItem('bantos_session'); window.location.reload(); }} className="w-full flex items-center gap-3 px-4 py-3 text-slate-400 font-bold text-base hover:text-red-500 hover:bg-red-100/50 hover:text-red-600 rounded-xl transition-all group">
              <LogOut size={20} className="group-hover:translate-x-1 transition-transform" /> 
              {t('Salir')}
            </button>
          </div>
        </nav>
      </aside>

      <main className="flex-1 flex flex-col h-dvh overflow-hidden bg-slate-50 w-full">
        <header className="flex justify-between md:justify-end items-center px-6 md:px-12 py-4 shrink-0 bg-white border-b border-slate-100 z-10 w-full">
          <button className="md:hidden p-2 -ml-2 text-slate-600 rounded-lg hover:bg-slate-100" onClick={() => setIsMobileMenuOpen(true)}>
            <Menu size={24} />
          </button>
          <div className="flex items-center gap-4">
          <LangSwitch />
          <div className="bg-blue-50 px-6 py-3 rounded-2xl border border-blue-100 flex items-center gap-3">
            <ShieldCheck size={20} className="text-blue-600" />
            <div>
              <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest leading-none mb-1">{t('Usuario Activo')}</p>
              <p className="text-xs font-black text-slate-800 leading-tight">{session?.contact_name || session?.username || session?.email || '—'}</p>
              <p className="text-xs font-black text-blue-700 leading-tight">{t('Tenant:')} {session?.tenantId || session?.tenant_id || '—'}</p>
            </div>
          </div>
          </div>
        </header>
        <div className="flex-1 overflow-y-auto px-12 pb-12 pt-8">
        <AnimatePresence mode="wait">
          <motion.div key={view} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.18 }}>
            {view === 'manage-dashboard' && (
              <DashboardView 
                summary={summary} 
                session={session} 
                data={data} 
                setView={setView}
                onNewSale={() => { setView('record-actions'); setActionFormState({ open: true, actionType: 'Nuevo Cliente', prefillData: null }); }}
                onNewPayment={() => { setView('manage-payments'); setModalState({ type: 'payment', open: true, item: null }); }}
              />
            )}
            {view === 'manage-clients' && (
              <ClientsView 
                clients={data.clients} 
                contracts={data.contracts}
                payments={data.payments}
                session={session}
                refreshData={refreshData}
                onEdit={(c) => setModalState({ type: 'client', open: true, item: c })} 
                onCreate={() => setModalState({ type: 'client', open: true, item: null })} 
              />
            )}
            {view === 'manage-contracts' && (
              <ContractsView 
                contracts={data.contracts} 
                onNew={handleNewContract}
                onEdit={(c) => setModalState({ type: 'contract', open: true, item: c })} 
                onSign={(c) => setModalState({ type: 'signature', open: true, item: c })}
                onSettle={(c) => setModalState({ type: 'payment', open: true, item: { _isFiniquito: true, contract_id: c.contract_number || c.upya_id, client_id: c.client_id } })}
                session={session}
              />
            )}

            {view === 'manage-trustonic' && (
              <TrustonicDevicesView 
                data={data.trustonic} 
                logs={data.trustonicLogs}
                onSync={handleSyncTrustonic} 
                syncing={syncingTrustonic} 
                onEdit={(d) => setModalState({ type: 'trustonic-device', open: true, item: d })}
                onCreate={() => setModalState({ type: 'trustonic-device', open: true, item: null })}
                session={session}
                onRefresh={refreshData}
              />
            )}
            {view === 'manage-trustonic-logs' && (
              <TrustonicLogsView 
                data={data.trustonicLogs} 
                onSync={handleSyncTrustonicLogs} 
                syncing={syncingTrustonicLogs} 
              />
            )}
            {view === 'manage-audit' && <AuditView audit={data.audit} />}
            {view === 'setup-system' && <SyncView onSync={handleSync} loading={syncing} />}
            {view === 'setup-messaging' && <MessagingSetup session={session} />}
            {view === 'setup-config' && <ConfigSetup session={session} />}
            {view === 'setup-products' && (
              <ViewErrorBoundary>
                <ProductsView 
                  products={Array.isArray(data?.products) ? data.products : []} 
                  onEdit={(p) => setModalState({ type: 'product', open: true, item: p })} 
                  onCreate={() => setModalState({ type: 'product', open: true, item: null })} 
                  onDelete={handleDeleteProduct} 
                  onImportSuccess={refreshData} 
                  tenantId={session?.tenantId} 
                  user={session} 
                />
              </ViewErrorBoundary>
            )}
            {view === 'setup-data-collection' && <DataCollectionView collections={data.dataCollections} onEdit={(c) => setModalState({ type: 'collection', open: true, item: c })} onCreate={() => setModalState({ type: 'collection', open: true, item: null })} />}
            {view === 'setup-terms' && <TermsView deals={data.paymentPlans} onEdit={(d) => setModalState({ type: 'term', open: true, item: d })} onCreate={() => setModalState({ type: 'term', open: true, item: null })} onDelete={handleDeleteTerm} />}
            {view === 'setup-org' && <OrganizationView structure={data.orgStructure} session={session} refreshData={refreshData} users={data.users} />}
            {view === 'setup-users' && <UsersView users={data.users} structure={data.orgStructure} session={session} refreshData={refreshData} />}
            {view === 'setup-transfers' && <TransferenciasView stores={data.orgStructure?.filter(o => o.type === 'Manager' || o.type === 'BRANCH')} inventory={data.inventory} session={session} refreshData={refreshData} users={data.users} products={data.products} />}
            {view === 'setup-apikeys' && <ApiKeyManagementView session={session} />}
            
            {/* Navigational state for Actions Form vs List */}
            {view === 'record-actions' && !actionFormState.open && (
              <ActionsView incompleteActions={incompleteActions} session={session} onRefresh={refreshData} onNavigate={(actionType, prefillData = null) => setActionFormState({ open: true, actionType, prefillData })} />
            )}
              {view === 'record-actions' && actionFormState.open && (
                <ActionFormView 
                  actionType={actionFormState.actionType} 
                  prefillData={actionFormState.prefillData} 
                  deals={data.paymentPlans} 
                  products={data.products} 
                  inventory={data.inventory}
                  clients={data.clients}
                  session={session}
                  globalSettings={globalSettings}
                  onOpenClientModal={() => setModalState({ type: 'client', open: true, item: null })}
                  onSaveContract={handleSaveContract}
                  onSavePayment={handleSavePayment}
                  onSaveDraft={async (updatedData) => {
                    try {
                      await axios.post(`${API}/backoffice/drafts`, {
                        id: updatedData.id,
                        tenant_id: session.tenant_id || session.tenantId,
                        created_by_user_id: session.id,
                        org_id: session.org_id || session.orgId || session.store_id || null,
                        store_id: session.store_id || session.storeId || null,
                        client_name: updatedData.clientName,
                        device_name: updatedData.device,
                        status: updatedData.status,
                        payload: JSON.stringify(updatedData)
                      });
                      refreshData();
                    } catch (e) {
                      console.error("Error saving draft:", e);
                    }
                    setActionFormState({ open: false, actionType: null, prefillData: null });
                  }}
                  onDeleteDraft={async (id) => {
                    try {
                      await axios.delete(`${API}/backoffice/drafts/${id}?tenantId=${session.tenant_id || session.tenantId}`);
                      refreshData();
                    } catch(e) {
                      console.error("Error deleting draft:", e);
                    }
                  }}
                  onBack={() => setActionFormState({ open: false, actionType: null, prefillData: null })} 
                />
              )}

            {view === 'manage-payments' && <PaymentsView payments={data.payments} onEdit={(p) => setModalState({ type: 'payment', open: true, item: p })} onCreate={() => setModalState({ type: 'payment', open: true, item: null })} session={session} />}
            
            {/* Fallbacks */}
            {['setup-templates', 'record-todos', 'record-comms'].includes(view) && (
              <PlaceholderView 
                title={navItems.flatMap(n => n.items).flatMap(i => [i, ...(i.children || [])]).find(x => x.id === view)?.label || t('Módulo')} 
                subtitle="Funcionalidad programada para la siguiente fase" 
              />
            )}
          </motion.div>
        </AnimatePresence>
        </div>

        <ProductModal isOpen={modalState.open && modalState.type === 'product'} onClose={() => setModalState({ type: null, open: false, item: null })} onSave={handleSaveProduct} product={modalState.item} inventory={data.inventory} products={data.products} users={data.users} structure={data.orgStructure} onAddInventory={handleAddInventory} onEditInventory={handleEditInventory} refreshData={refreshData} session={session} activeScope={activeScope} trustonicDevices={data.trustonic?.devices || []} />
        <TermModal isOpen={modalState.open && modalState.type === 'term'} onClose={() => setModalState({ type: null, open: false, item: null })} onSave={handleSaveTerm} term={modalState.item} globalSettings={globalSettings} tenantId={session?.tenantId || session?.tenant_id} />
        <DataCollectionModal isOpen={modalState.open && modalState.type === 'collection'} onClose={() => setModalState({ type: null, open: false, item: null })} onSave={handleSaveCollection} collection={modalState.item} />
        <ActionModal isOpen={modalState.open && modalState.type === 'action'} onClose={() => setModalState({ type: null, open: false, item: null })} onSave={handleSaveAction} action={modalState.item} />
        <PaymentModal isOpen={modalState.open && modalState.type === 'payment'} onClose={() => setModalState({ type: null, open: false, item: null })} onSave={handleSavePayment} payment={modalState.item} clients={data.clients} contracts={data.contracts} session={session} products={data.products} inventory={data.inventory} deals={data.paymentPlans} onOpenClientModal={() => setModalState({ type: 'client', open: true, item: null })} onSaveContract={handleSaveContract} globalSettings={globalSettings} />
        <ContractModal isOpen={modalState.open && modalState.type === 'contract'} onClose={() => setModalState({ type: null, open: false, item: null })} onSave={handleSaveContract} contract={modalState.item} clients={data.clients} products={data.products} inventory={data.inventory} paymentPlans={data.paymentPlans} tenantId={session?.tenantId} onOpenPayment={handleOpenPaymentForContract} payments={data.payments} />
        <SignatureModal isOpen={modalState.open && modalState.type === 'signature'} onClose={() => setModalState({ type: null, open: false, item: null })} onSave={handleSaveSignature} contract={modalState.item} />
        <TrustonicDeviceModal isOpen={modalState.open && modalState.type === 'trustonic-device'} onClose={() => setModalState({ type: null, open: false, item: null })} onSave={handleSaveDevice} device={modalState.item} />
        <ClientModal isOpen={modalState.open && modalState.type === 'client'} onClose={() => setModalState({ type: null, open: false, item: null })} client={modalState.item} onSave={handleSaveClient} onGenerateWallet={handleGenerateWallet} orgStructure={data.orgStructure} />
        <SettlementModal isOpen={modalState.open && modalState.type === 'settlement'} onClose={() => setModalState({ type: null, open: false, item: null })} contract={modalState.item} session={session} onSettled={refreshData} />
      </main>
      <SupportAgent />
    </div>
  );
};

export default App;
