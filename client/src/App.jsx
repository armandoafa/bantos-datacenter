import { useState, useEffect, useCallback } from 'react';
import { LoginScreen } from './features/shell/LoginScreen.jsx';
import { Sidebar } from './features/shell/Sidebar.jsx';
import { TopBar } from './features/shell/TopBar.jsx';
import { ViewRouter } from './features/shell/ViewRouter.jsx';
import { AppModals } from './features/shell/AppModals.jsx';
import { useAppActions } from './features/shell/useAppActions.js';
import { buildNavItems, filterNavForRole } from './features/shell/navigation.js';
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
import { api } from './api/http.js';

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
      const res = await api.get(`/backoffice/settings?tenantId=${tenantId}`);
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
        api.get(`/backoffice/summary`, config),
        api.get(`/backoffice/clients`, config),
        api.get(`/backoffice/contracts`, config),
        api.get(`/backoffice/inventory`, config),
        api.get(`/backoffice/payments`, config),
        api.get(`/backoffice/products`, config),
        api.get(`/backoffice/payment-plans`, config),
        api.get(`/backoffice/org-structure`, config),
        api.get(`/backoffice/actions`, config),
        api.get(`/backoffice/data-collections`, config),
        api.get(`/backoffice/audit`, config),
        api.get(`/backoffice/trustonic-devices`, config),
        api.get(`/backoffice/trustonic-logs`, config),
        api.get(`/backoffice/users`, config),
        api.get(`/backoffice/drafts`, config)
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
            const r = await api.get(`/backoffice/audit`, { params: {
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

  const { handleAddInventory, handleEditInventory, handleSync, handleSyncTrustonic, handleSyncTrustonicLogs, handleSavePayment, handleSaveContract, handleSaveSignature, handleSaveProduct, handleDeleteProduct, handleSaveTerm, handleDeleteTerm, handleSaveCollection, handleSaveAction, handleSaveDevice, handleSaveClient, handleGenerateWallet, handleNewContract, handleOpenPaymentForContract } = useAppActions({ session, refreshData, setSyncing, setSyncingTrustonic, setSyncingTrustonicLogs, data, modalState, setModalState });

  if (!session) return <LoginScreen isRegistering={isRegistering} loginError={loginError} loginStep={loginStep} showPassword={showPassword} setShowPassword={setShowPassword} loginLoading={loginLoading} setLoginError={setLoginError} setLoginLoading={setLoginLoading} setLoginCredentials={setLoginCredentials} setAvailableTenants={setAvailableTenants} setSelectedTenantId={setSelectedTenantId} setLoginStep={setLoginStep} setSession={setSession} selectedTenantId={selectedTenantId} availableTenants={availableTenants} loginCredentials={loginCredentials} setIsRegistering={setIsRegistering} />;

  const isAdmin = session?.role === 'admin' || session?.role === 'superadmin' || session?.tenant_id === 'Super Admin Global' || session?.tenantId === 'Super Admin Global';

  const navItems = buildNavItems(t, isAdmin);
  const filteredNavItems = filterNavForRole(navItems, session);

  return (
    <div className="flex min-h-dvh bg-slate-50 font-sans text-slate-800">
      <Sidebar isMobileMenuOpen={isMobileMenuOpen} setIsMobileMenuOpen={setIsMobileMenuOpen} whitelabel={whitelabel} session={session} activeScope={activeScope} data={data} setActiveScope={setActiveScope} setSession={setSession} filteredNavItems={filteredNavItems} setExpandedMenus={setExpandedMenus} setView={setView} view={view} expandedMenus={expandedMenus} />

      <main className="flex-1 flex flex-col h-dvh overflow-hidden bg-slate-50 w-full">
        <TopBar setIsMobileMenuOpen={setIsMobileMenuOpen} session={session} />
        <div className="flex-1 overflow-y-auto px-12 pb-12 pt-8">
        <AnimatePresence mode="wait">
          <motion.div key={view} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.18 }}>
            <ViewRouter view={view} summary={summary} session={session} data={data} setView={setView} setActionFormState={setActionFormState} setModalState={setModalState} refreshData={refreshData} handleNewContract={handleNewContract} handleSyncTrustonic={handleSyncTrustonic} syncingTrustonic={syncingTrustonic} handleSyncTrustonicLogs={handleSyncTrustonicLogs} syncingTrustonicLogs={syncingTrustonicLogs} handleSync={handleSync} syncing={syncing} handleDeleteProduct={handleDeleteProduct} handleDeleteTerm={handleDeleteTerm} actionFormState={actionFormState} incompleteActions={incompleteActions} globalSettings={globalSettings} handleSaveContract={handleSaveContract} handleSavePayment={handleSavePayment} navItems={navItems} />
          </motion.div>
        </AnimatePresence>
        </div>

        <AppModals modalState={modalState} setModalState={setModalState} handleSaveProduct={handleSaveProduct} data={data} handleAddInventory={handleAddInventory} handleEditInventory={handleEditInventory} refreshData={refreshData} session={session} activeScope={activeScope} handleSaveTerm={handleSaveTerm} globalSettings={globalSettings} handleSaveCollection={handleSaveCollection} handleSaveAction={handleSaveAction} handleSavePayment={handleSavePayment} handleSaveContract={handleSaveContract} handleOpenPaymentForContract={handleOpenPaymentForContract} handleSaveSignature={handleSaveSignature} handleSaveDevice={handleSaveDevice} handleSaveClient={handleSaveClient} handleGenerateWallet={handleGenerateWallet} />
      </main>
      <SupportAgent />
    </div>
  );
};

export default App;
