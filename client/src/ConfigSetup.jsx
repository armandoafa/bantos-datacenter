import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Settings, Save, Mail, Server, Lock, User, Monitor, Image as ImageIcon, ShieldCheck } from 'lucide-react';
import { motion } from 'framer-motion';

import i18n from './i18n';
const t = (k, o) => i18n.t(k, o);

const API = import.meta.env.VITE_API_URL || (window.location.hostname === 'localhost' ? 'http://localhost:4000/api' : '/datacenter-api');

export default function ConfigSetup({ session }) {
  const [formData, setFormData] = useState({
    smtp_host: '',
    smtp_port: '',
    smtp_user: '',
    smtp_pass: '',
    smtp_secure: true
  });
  const [whitelabelData, setWhitelabelData] = useState({
    whitelabel_name: '',
    whitelabel_logo: ''
  });
  const [saleConfigData, setSaleConfigData] = useState({
    upfront_type: 'Monto',
    interest_type: 'Porciento'
  });
  const [tkey, setTkey] = useState({ allowed: false, configured: false, last4: null, updatedAt: null, updatedBy: null, source: null, input: '', busy: false, msg: '', ok: false });
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (session?.tenantId) {
      fetchSettings();
      fetchTrustonicKey();
    }
  }, [session?.tenantId]);

  const fetchSettings = async () => {
    try {
      const res = await axios.get(`${API}/backoffice/settings?tenantId=${session.tenantId}`);
      if (res.data) {
        setFormData({
          smtp_host: res.data.smtp_host || '',
          smtp_port: res.data.smtp_port || '',
          smtp_user: res.data.smtp_user || '',
          smtp_pass: '', // Never populate password for security
          smtp_secure: res.data.smtp_secure !== undefined ? res.data.smtp_secure : true
        });
        setWhitelabelData({
          whitelabel_name: res.data.whitelabel_name || '',
          whitelabel_logo: res.data.whitelabel_logo || ''
        });
        setSaleConfigData({
          upfront_type: res.data.upfront_type || 'Monto',
          interest_type: res.data.interest_type || 'Porciento'
        });
      }
    } catch (e) {
      console.error(e);
    }
  };

  // El interceptor global solo agrega X-Actor-Username en peticiones no-GET; aquí se envía siempre
  const actorHdr = () => ({ headers: { 'X-Actor-Username': session?.username || '' } });

  // La API solo responde a admin del tenant o usuario global (403 => se oculta la tarjeta)
  const fetchTrustonicKey = async () => {
    try {
      const res = await axios.get(`${API}/backoffice/settings/trustonic?tenantId=${session.tenantId}`, actorHdr());
      setTkey(t => ({ ...t, allowed: true, configured: !!res.data.configured, last4: res.data.last4, updatedAt: res.data.updatedAt, updatedBy: res.data.updatedBy, source: res.data.source }));
    } catch (e) {
      setTkey(t => ({ ...t, allowed: false }));
    }
  };

  const handleSaveTrustonicKey = async () => {
    setTkey(t => ({ ...t, busy: true, msg: '' }));
    try {
      await axios.put(`${API}/backoffice/settings/trustonic`, { tenantId: session.tenantId, apiKey: tkey.input.trim() }, actorHdr());
      await fetchTrustonicKey();
      setTkey(t => ({ ...t, input: '', busy: false, ok: true, msg: 'API Key validada y guardada correctamente.' }));
    } catch (e) {
      setTkey(t => ({ ...t, busy: false, ok: false, msg: e.response?.data?.error || e.message }));
    }
  };

  const handleTestTrustonicKey = async () => {
    setTkey(t => ({ ...t, busy: true, msg: '' }));
    try {
      await axios.post(`${API}/backoffice/settings/trustonic/test`, { tenantId: session.tenantId }, actorHdr());
      setTkey(t => ({ ...t, busy: false, ok: true, msg: 'Conexión con Trustonic exitosa.' }));
    } catch (e) {
      setTkey(t => ({ ...t, busy: false, ok: false, msg: e.response?.data?.error || e.message }));
    }
  };

  const handleDeleteTrustonicKey = async () => {
    if (!window.confirm('¿Eliminar la API Key de Trustonic de este tenant? Las acciones sobre dispositivos dejarán de funcionar hasta registrar otra.')) return;
    setTkey(t => ({ ...t, busy: true, msg: '' }));
    try {
      await axios.delete(`${API}/backoffice/settings/trustonic?tenantId=${session.tenantId}`, actorHdr());
      await fetchTrustonicKey();
      setTkey(t => ({ ...t, busy: false, ok: true, msg: 'API Key eliminada.' }));
    } catch (e) {
      setTkey(t => ({ ...t, busy: false, ok: false, msg: e.response?.data?.error || e.message }));
    }
  };

  const handleSaveWhitelabel = async () => {
    setLoading(true);
    setSuccessMsg('');
    try {
      await axios.post(`${API}/backoffice/settings`, {
        tenantId: session.tenantId,
        ...whitelabelData
      });
      // Trigger a window event so App.jsx re-fetches the config
      window.dispatchEvent(new Event('whitelabel-updated'));
      setSuccessMsg('Personalización guardada exitosamente.');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      console.error('Error saving whitelabel data:', err);
      alert('Error guardando la personalización: ' + err.message);
    }
    setLoading(false);
  };

  const handleSaveSaleConfig = async () => {
    setLoading(true);
    setSuccessMsg('');
    try {
      await axios.post(`${API}/backoffice/settings`, {
        tenantId: session.tenantId,
        ...saleConfigData
      });
      window.dispatchEvent(new Event('whitelabel-updated')); // triggers App.jsx reload of global settings
      setSuccessMsg('Configuración de venta guardada exitosamente.');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      console.error('Error saving sale config:', err);
      alert('Error guardando la configuración de venta: ' + err.message);
    }
    setLoading(false);
  };

  const handleSaveSMTP = async () => {
    setLoading(true);
    setSuccessMsg('');
    try {
      await axios.post(`${API}/backoffice/settings`, {
        tenantId: session.tenantId,
        ...formData
      });
      setSuccessMsg('Configuración SMTP guardada exitosamente.');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (e) {
      console.error(e);
      alert('Hubo un error guardando la configuración SMTP: ' + e.message);
    }
    setLoading(false);
  };

  return (
    <div className="animate-in fade-in duration-300 max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600 border border-emerald-100 shadow-sm">
          <Settings size={24} />
        </div>
        <div>
          <h2 className="text-2xl font-black text-slate-800 tracking-tight">{t('Configuración del Sistema')}</h2>
          <p className="text-slate-500 text-sm mt-0.5">{t('Administra los parámetros técnicos y de integración de tu plataforma')}</p>
        </div>
      </div>

      {/* Personalización White Label */}
      <div className="bg-white rounded-[24px] border-2 border-slate-100 shadow-sm overflow-hidden mb-6">
        <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex items-center gap-3">
          <Monitor className="text-slate-400" size={20} />
          <h3 className="font-bold text-slate-800">{t('Personalización (White Label)')}</h3>
        </div>
        <div className="p-6 md:p-8 space-y-6">
          <p className="text-sm text-slate-500 mb-2">
            {t('Configura el nombre y logotipo de tu plataforma para personalizar la experiencia de tus usuarios.')}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Nombre del Tenant (Empresa)')}</label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input 
                  type="text"
                  placeholder={t('ej. Mi Empresa S.A.')}
                  className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 pl-12 pr-5 font-bold text-slate-700 focus:border-blue-500 outline-none transition-all"
                  value={whitelabelData.whitelabel_name}
                  onChange={e => setWhitelabelData({...whitelabelData, whitelabel_name: e.target.value})}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Logotipo (Subir Imagen)')}</label>
              <div className="flex items-center gap-4">
                {whitelabelData.whitelabel_logo ? (
                  <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-200 p-1 flex-shrink-0">
                    <img src={whitelabelData.whitelabel_logo} alt={t('Logo preview')} className="w-full h-full object-contain" />
                  </div>
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center flex-shrink-0">
                    <ImageIcon className="text-slate-400" size={20} />
                  </div>
                )}
                <div className="flex-1">
                  <input 
                    type="file"
                    accept="image/*"
                    className="w-full text-sm text-slate-500 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 transition-all cursor-pointer"
                    onChange={e => {
                      const file = e.target.files[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onloadend = () => {
                          setWhitelabelData({...whitelabelData, whitelabel_logo: reader.result});
                        };
                        reader.readAsDataURL(file);
                      }
                    }}
                  />
                  {whitelabelData.whitelabel_logo && (
                    <button 
                      onClick={() => setWhitelabelData({...whitelabelData, whitelabel_logo: ''})}
                      className="text-[10px] font-bold text-red-500 mt-1 hover:text-red-600 transition-colors"
                    >
                      {t('Remover Logotipo')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="p-6 md:p-8 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button 
            type="button" 
            onClick={handleSaveWhitelabel}
            disabled={loading}
            className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3.5 rounded-2xl font-black text-sm uppercase tracking-widest shadow-xl shadow-blue-600/30 transition-all active:scale-95 flex items-center gap-2 disabled:opacity-50"
          >
            <Save size={18} /> {loading ? t('Guardando...') : t('Guardar Personalización')}
          </button>
        </div>
      </div>

      {/* Integración Trustonic (solo admin del tenant o usuario global) */}
      {tkey.allowed && (
      <div className="bg-white rounded-[24px] border-2 border-slate-100 shadow-sm overflow-hidden mb-6" id="trustonic-integration-card">
        <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex items-center gap-3">
          <ShieldCheck className="text-slate-400" size={20} />
          <h3 className="font-bold text-slate-800">{t('Integración Trustonic')}</h3>
          <span className={`ml-auto text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full ${tkey.configured ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-amber-50 text-amber-600 border border-amber-100'}`}>
            {tkey.configured ? t('Configurada') : t('Sin configurar')}
          </span>
        </div>
        <div className="p-6 md:p-8 space-y-5">
          <p className="text-sm text-slate-500">
            {t('API Key de Trustonic de')} <b>{t('este tenant')}</b>{t('. Se usa para desbloquear, recargar y administrar los dispositivos. Se guarda cifrada y nunca se vuelve a mostrar.')}
          </p>
          {tkey.configured && (
            <div className="text-xs text-slate-500 bg-slate-50 border border-slate-100 rounded-xl px-4 py-3">
              {t('Key actual:')} <span className="font-mono font-bold text-slate-700">••••••••{tkey.last4 || ''}</span>
              {tkey.updatedAt && <> {t('· actualizada')} {new Date(tkey.updatedAt).toLocaleString('es-MX')}{tkey.updatedBy ? ` por ${tkey.updatedBy}` : ''}</>}
              {tkey.source === 'env' && <> {t('· (definida en el servidor)')}</>}
            </div>
          )}
          <div className="space-y-1.5">
            <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{tkey.configured ? t('Reemplazar API Key') : t('API Key')}</label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input
                id="trustonic-api-key-input"
                type="password"
                autoComplete="new-password"
                placeholder={t('Pega aquí la API Key de Trustonic')}
                className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 pl-12 pr-5 font-mono text-slate-700 focus:border-blue-500 outline-none transition-all"
                value={tkey.input}
                onChange={e => setTkey({ ...tkey, input: e.target.value })}
              />
            </div>
          </div>
          {tkey.msg && <p className={`text-sm font-bold ${tkey.ok ? 'text-emerald-600' : 'text-red-500'}`}>{tkey.msg}</p>}
        </div>
        <div className="p-6 md:p-8 bg-slate-50 border-t border-slate-100 flex flex-wrap justify-end gap-3">
          {tkey.configured && tkey.source === 'database' && (
            <button type="button" onClick={handleDeleteTrustonicKey} disabled={tkey.busy}
              className="px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest text-red-600 bg-red-50 hover:bg-red-100 transition-all disabled:opacity-50">
              {t('Eliminar')}
            </button>
          )}
          {tkey.configured && (
            <button type="button" onClick={handleTestTrustonicKey} disabled={tkey.busy}
              className="px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-widest text-slate-700 bg-white border-2 border-slate-200 hover:border-blue-400 transition-all disabled:opacity-50">
              {t('Probar conexión')}
            </button>
          )}
          <button type="button" onClick={handleSaveTrustonicKey} disabled={tkey.busy || !tkey.input.trim()}
            className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3.5 rounded-2xl font-black text-sm uppercase tracking-widest shadow-xl shadow-blue-600/30 transition-all active:scale-95 flex items-center gap-2 disabled:opacity-50">
            <Save size={18} /> {tkey.busy ? t('Validando...') : t('Validar y guardar')}
          </button>
        </div>
      </div>
      )}

      {/* Configuración de Venta */}
      <div className="bg-white rounded-[24px] border-2 border-slate-100 shadow-sm overflow-hidden mb-6">
        <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex items-center gap-3">
          <Settings className="text-slate-400" size={20} />
          <h3 className="font-bold text-slate-800">{t('Configuración de Venta')}</h3>
        </div>
        <div className="p-6 md:p-8 space-y-6">
          <p className="text-sm text-slate-500 mb-2">
            {t('Define cómo se expresarán y calcularán el enganche y el interés en los planes de financiamiento.')}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Tipo de Enganche')}</label>
              <select 
                className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-500 outline-none transition-all appearance-none"
                value={saleConfigData.upfront_type}
                onChange={e => setSaleConfigData({...saleConfigData, upfront_type: e.target.value})}
              >
                <option value="Monto">{t('Monto Fijo ($)')}</option>
                <option value="Porciento">{t('Porcentaje (%)')}</option>
              </select>
            </div>
            
            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Tipo de Interés')}</label>
              <select 
                className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 px-5 font-bold text-slate-800 focus:border-blue-500 outline-none transition-all appearance-none"
                value={saleConfigData.interest_type}
                onChange={e => setSaleConfigData({...saleConfigData, interest_type: e.target.value})}
              >
                <option value="Porciento">{t('Porcentaje (%)')}</option>
                <option value="Monto">{t('Monto Fijo ($)')}</option>
              </select>
            </div>
          </div>
        </div>
        <div className="p-6 md:p-8 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button 
            type="button" 
            onClick={handleSaveSaleConfig}
            disabled={loading}
            className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3.5 rounded-2xl font-black text-sm uppercase tracking-widest shadow-xl shadow-blue-600/30 transition-all active:scale-95 flex items-center gap-2 disabled:opacity-50"
          >
            <Save size={18} /> {loading ? t('Guardando...') : t('Guardar Configuración de Venta')}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-[24px] border-2 border-slate-100 shadow-sm overflow-hidden mb-6">
        <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex items-center gap-3">
          <Mail className="text-slate-400" size={20} />
          <h3 className="font-bold text-slate-800">{t('Servidor de Correos (SMTP)')}</h3>
        </div>
        <div className="p-6 md:p-8 space-y-6">
          <p className="text-sm text-slate-500 mb-2">
            {t('Configura las credenciales de tu servidor de correo para habilitar el envío automático de')} <b>{t('Estados de Cuenta (PDF)')}</b> {t('y')} <b>{t('Recordatorios de Pago')}</b> {t('a tus clientes.')}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Servidor (Host)')}</label>
              <div className="relative">
                <Server className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input 
                  type="text"
                  placeholder={t('ej. smtp.gmail.com')}
                  className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 pl-12 pr-5 font-bold text-slate-700 focus:border-emerald-500 outline-none transition-all"
                  value={formData.smtp_host}
                  onChange={e => setFormData({...formData, smtp_host: e.target.value})}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Puerto')}</label>
              <div className="relative">
                <Server className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input 
                  type="number"
                  placeholder={t('ej. 465 o 587')}
                  className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 pl-12 pr-5 font-bold text-slate-700 focus:border-emerald-500 outline-none transition-all"
                  value={formData.smtp_port}
                  onChange={e => setFormData({...formData, smtp_port: e.target.value})}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Usuario / Email')}</label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input 
                  type="text"
                  placeholder={t('ej. notificaciones@miempresa.com')}
                  className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 pl-12 pr-5 font-bold text-slate-700 focus:border-emerald-500 outline-none transition-all"
                  value={formData.smtp_user}
                  onChange={e => setFormData({...formData, smtp_user: e.target.value})}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-widest text-slate-400 ml-1">{t('Contraseña')}</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input 
                  type="password"
                  placeholder={t('Ingresa la contraseña')}
                  className="w-full bg-slate-50 border-2 border-slate-100 rounded-xl py-3.5 pl-12 pr-5 font-bold text-slate-700 focus:border-emerald-500 outline-none transition-all"
                  value={formData.smtp_pass}
                  onChange={e => setFormData({...formData, smtp_pass: e.target.value})}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <input 
              type="checkbox" 
              id="smtp_secure"
              className="w-5 h-5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
              checked={formData.smtp_secure}
              onChange={e => setFormData({...formData, smtp_secure: e.target.checked})}
            />
            <label htmlFor="smtp_secure" className="text-sm font-bold text-slate-700 cursor-pointer">
              {t('Usar conexión segura (SSL/TLS)')}
            </label>
          </div>
        </div>
        
        <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <div>
            {successMsg === 'Configuración SMTP guardada exitosamente.' && <span className="text-emerald-600 font-bold text-sm">{successMsg}</span>}
          </div>
          <button 
            onClick={handleSaveSMTP}
            disabled={loading}
            className="px-8 py-3 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 shadow-lg shadow-emerald-600/30 transition-all disabled:opacity-50 flex items-center gap-2"
          >
            <Save size={18} /> {loading ? t('Guardando...') : t('Guardar Configuración SMTP')}
          </button>
        </div>
      </div>
    </div>
  );
}
