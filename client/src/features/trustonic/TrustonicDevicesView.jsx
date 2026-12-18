import { useState, useEffect } from 'react';
import { Search, RefreshCw, Edit, X, MessageSquare, Eye, MoreVertical, Lock, Unlock, Ban, CheckCircle2, Bell, KeyRound } from 'lucide-react';
import { API } from '../../api/config';
import { TrustonicActionModal } from './TrustonicActionModal';
import { t } from '../../shared/t';
import { PageHeader } from '../../shared/ui/PageHeader';
import { Table } from '../../shared/ui/Table';
import { api } from '../../api/http.js';

export const TrustonicDevicesView = ({ data, logs = [], onSync, syncing, onEdit, onCreate, session, onRefresh }) => {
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

  // Auto-refresco: refleja cambios llegados por webhook/sincronización sin recargar la página
  useEffect(() => {
    if (!onRefresh) return;
    const busy = actionModalState.open || executingAction || !!selectedDevice || syncing;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible' && !busy) onRefresh();
    }, 60000);
    return () => clearInterval(id);
  }, [onRefresh, actionModalState.open, executingAction, selectedDevice, syncing]);

  const handleOpenActionModal = (actionType, device) => {
    setOpenMenuImei(null);
    setActionModalState({ open: true, device, actionType });
  };

  const handleConfirmActionModal = async (actionData) => {
    // Liberar es irreversible: confirmación extra escribiendo el IMEI
    if (actionData.action === 'liberar') {
      const typed = window.prompt(`⚠️ LIBERAR es IRREVERSIBLE: el equipo dejará de estar gestionado y no podrá volver a enrolarse.\n\nEscribe el IMEI ${actionData.imei} para confirmar:`);
      if ((typed || '').trim() !== String(actionData.imei)) {
        if (typed !== null) alert('El IMEI no coincide. No se liberó el equipo.');
        return;
      }
    }
    setExecutingAction(true);
    try {
      const payload = { ...actionData, tenantId: session?.tenantId };
      const res = await api.post(`/backoffice/trustonic-actions`, payload);
      if (res.data.success) {
        const pin = res.data.result?.pin;
        if (actionData.action === 'pin_unlock') {
          alert(pin
            ? `🔑 PIN de desbloqueo para IMEI ${actionData.imei}:\n\n${pin}\n\nDíctaselo al cliente para que lo ingrese en el equipo.`
            : `✅ PIN Unlock solicitado para IMEI ${actionData.imei}, pero Trustonic no devolvió un PIN.`);
        } else {
          alert(`✅ Acción "${actionData.action.toUpperCase()}" ejecutada exitosamente para IMEI ${actionData.imei}`);
        }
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
