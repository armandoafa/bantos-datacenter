import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { LayoutDashboard, Users, FileText, Clock, CreditCard, Tag, Mail, Smartphone, Settings2, ShieldCheck, LogOut, ChevronDown, ChevronRight, Building2, X, BookOpen, Zap, AlertCircle, Activity, Menu, Eye, EyeOff, KeyRound, ArrowRightLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import SupportAgent from './SupportAgent';
import MessagingSetup from './MessagingSetup';
import ConfigSetup from './ConfigSetup';
import { API } from './api/config';
import { ActionFormView } from './features/actions/ActionFormView';
import { ActionModal } from './features/actions/ActionModal';
import { ActionsView } from './features/actions/ActionsView';
import { ApiKeyManagementView } from './features/apiKeys/ApiKeyManagementView';
import { AuditView } from './features/audit/AuditView';
import { ClientModal } from './features/clients/ClientModal';
import { ClientsView } from './features/clients/ClientsView';
import { ContractModal } from './features/contracts/ContractModal';
import { ContractsView } from './features/contracts/ContractsView';
import { SettlementModal } from './features/contracts/SettlementModal';
import { SignatureModal } from './features/contracts/SignatureModal';
import { DashboardView } from './features/dashboard/DashboardView';
import { DataCollectionModal } from './features/dataCollections/DataCollectionModal';
import { DataCollectionView } from './features/dataCollections/DataCollectionView';
import { OrganizationView } from './features/organization/OrganizationView';
import { PaymentModal } from './features/payments/PaymentModal';
import { PaymentsView } from './features/payments/PaymentsView';
import { ProductModal } from './features/products/ProductModal';
import { ProductsView } from './features/products/ProductsView';
import { MobileDocScannerView } from './features/scanner/MobileDocScannerView';
import { SyncView } from './features/sync/SyncView';
import { TermModal } from './features/terms/TermModal';
import { TermsView } from './features/terms/TermsView';
import { TransferenciasView } from './features/transfers/TransferenciasView';
import { TrustonicDeviceModal } from './features/trustonic/TrustonicDeviceModal';
import { TrustonicDevicesView } from './features/trustonic/TrustonicDevicesView';
import { TrustonicLogsView } from './features/trustonic/TrustonicLogsView';
import { UsersView } from './features/users/UsersView';
import { ViewErrorBoundary } from './shared/ViewErrorBoundary';
import { t } from './shared/t';
import { LangSwitch } from './shared/ui/LangSwitch';
import { PlaceholderView } from './shared/ui/PlaceholderView';

if (typeof window !== 'undefined') {
  if (window.location.search.includes('3ds=done')) {
    window.opener?.postMessage('DYNAMICORE_3DS_DONE', '*');
    window.close();
  } else if (window.location.search.includes('3ds=cancel')) {
    window.opener?.postMessage('DYNAMICORE_3DS_CANCEL', '*');
    window.close();
  }
}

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
