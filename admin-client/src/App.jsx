import React, { useState, useEffect, useRef } from 'react';
import { 
  Building2, Users, ShieldCheck, Plus, Search, LogOut, Check, X, Edit2, AlertCircle, RefreshCw, Trash2, ShieldAlert, Key, Smartphone
} from 'lucide-react';
import './App.css';

import { API } from './api/config';
import './api/http';
import { PasswordInput } from './shared/PasswordInput';
import LoginScreen from './features/auth/LoginScreen';
import Sidebar from './features/shell/Sidebar';
import Header from './features/shell/Header';
import Toolbar from './features/shell/Toolbar';
import DashboardTab from './features/dashboard/DashboardTab';
import TenantsTab from './features/tenants/TenantsTab';
import UsersTab from './features/users/UsersTab';
import LicensesTab from './features/licenses/LicensesTab';
import DevicesTab from './features/devices/DevicesTab';
import TenantModal from './features/tenants/TenantModal';
import UserModal from './features/users/UserModal';
import ScopeModal from './features/users/ScopeModal';
import LicenseModal from './features/licenses/LicenseModal';
import EditLicenseModal from './features/licenses/EditLicenseModal';

import { LICENSES_PER_PAGE, DEVICES_PER_PAGE } from './shared/constants';

function App() {
  const [session, setSession] = useState(() => {
    const saved = localStorage.getItem('bantos_superadmin_session');
    return saved ? JSON.parse(saved) : null;
  });

  const [loginData, setLoginData] = useState({ username: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [loading, setLoading] = useState(false);

  // Tabs: dashboard, tenants, users
  const [activeTab, setActiveTab] = useState('dashboard');

  // Stats / Data
  const [tenantsWithStats, setTenantsWithStats] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [users, setUsers] = useState([]);
  const [licenses, setLicenses] = useState([]);
  const [trustonicInventory, setTrustonicInventory] = useState([]);
  const [trustonicSyncStatus, setTrustonicSyncStatus] = useState({ isSyncing: false, lastSync: null });
  const [deviceFilterTenant, setDeviceFilterTenant] = useState('');
  const [deviceFilterService, setDeviceFilterService] = useState('');
  const [deviceFilterMarca, setDeviceFilterMarca] = useState('');
  const [deviceFilterModelo, setDeviceFilterModelo] = useState('');
  const [deviceFilterStatus, setDeviceFilterStatus] = useState('');

  // Auto-update effect
  const prevSyncingRef = useRef(false);
  useEffect(() => {
    if (prevSyncingRef.current && !trustonicSyncStatus.isSyncing) {
      // It just finished syncing
      fetchTrustonicInventory();
    }
    prevSyncingRef.current = trustonicSyncStatus.isSyncing;
  }, [trustonicSyncStatus.isSyncing]);

  // Modals & CRUD state
  const [showTenantModal, setShowTenantModal] = useState(false);
  const [editingTenant, setEditingTenant] = useState(null);
  const [tenantForm, setTenantForm] = useState({
    tenant_id: '',
    company_name: '',
    upya_user: '',
    upya_pass: '',
    status: 'active'
  });

  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [userForm, setUserForm] = useState({
    username: '',
    email: '',
    password: '',
    tenant_id: '',
    role: 'agent',
    status: 'active'
  });

  const [showScopeModal, setShowScopeModal] = useState(false);
  const [editingUserForScope, setEditingUserForScope] = useState(null);
  const [scopeForm, setScopeForm] = useState({
    org_id: '',
    role: 'STAFF',
    tenant_id: ''
  });

  const [showLicenseModal, setShowLicenseModal] = useState(false);
  const [licenseForm, setLicenseForm] = useState({
    tenant_id: '',
    quantity: 1,
    unit_cost: 0
  });

  const [showEditLicenseModal, setShowEditLicenseModal] = useState(false);
  const [editingLicense, setEditingLicense] = useState(null);
  const [editLicenseForm, setEditLicenseForm] = useState({ device_imei: '', status: 'available', unit_cost: '' });

  // Search Filters
  const [searchQuery, setSearchQuery] = useState('');

  // Filtros de la tabla de Licencias
  const [licenseFilterTenant, setLicenseFilterTenant] = useState('');
  const [licenseFilterImei, setLicenseFilterImei] = useState('');
  const [licensePage, setLicensePage] = useState(1);

  useEffect(() => {
    setLicensePage(1);
  }, [licenseFilterTenant, licenseFilterImei, searchQuery]);

  // Pagination
  const [devicePage, setDevicePage] = useState(1);

  const openEditLicenseModal = (l) => {
    setEditingLicense(l);
    setEditLicenseForm({ device_imei: l.device_imei || '', status: l.status || 'available', unit_cost: l.unit_cost || '' });
    setShowEditLicenseModal(true);
  };

  const handleSaveLicenseEdit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${API}/superadmin/licenses/${editingLicense.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editLicenseForm)
      });
      const data = await res.json();
      if (data.success) {
        setShowEditLicenseModal(false);
        setEditingLicense(null);
        fetchLicenses();
      } else {
        alert(data.error || 'Error al guardar licencia');
      }
    } catch (e) {
      alert('Error de red');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (session) {
      loadData();
    }
  }, [session, activeTab]);

  useEffect(() => {
    setDevicePage(1);
  }, [searchQuery, deviceFilterTenant, deviceFilterService, deviceFilterMarca, deviceFilterModelo, deviceFilterStatus]);

  const loadData = () => {
    fetchTenants();
    fetchUsers();
    fetchTenantsStats();
    if (activeTab === 'licenses') fetchLicenses();
    if (activeTab === 'devices' || activeTab === 'dashboard') {
      fetchTrustonicInventory();
      if (activeTab === 'devices') fetchTrustonicSyncStatus();
    }
  };

  const fetchTrustonicInventory = async () => {
    try {
      const res = await fetch(`${API}/superadmin/trustonic-inventory`);
      const data = await res.json();
      if (Array.isArray(data)) setTrustonicInventory(data);
    } catch (e) {
      console.error('Error fetching trustonic inventory:', e);
    }
  };

  const fetchTrustonicSyncStatus = async () => {
    try {
      const res = await fetch(`${API}/superadmin/trustonic-inventory/sync-status`);
      const data = await res.json();
      setTrustonicSyncStatus(data);
    } catch (e) {
      console.error('Error fetching trustonic sync status:', e);
    }
  };

  const handleSyncTrustonic = async () => {
    try {
      setTrustonicSyncStatus(prev => ({ ...prev, isSyncing: true }));
      const res = await fetch(`${API}/superadmin/trustonic-inventory/sync`, { method: 'POST' });
      const data = await res.json();
      if (!data.success) {
        alert(data.error || 'Error al iniciar sincronización');
        setTrustonicSyncStatus(prev => ({ ...prev, isSyncing: false }));
      }
    } catch (e) {
      alert('Error de red al iniciar sincronización');
      setTrustonicSyncStatus(prev => ({ ...prev, isSyncing: false }));
    }
  };

  useEffect(() => {
    let interval;
    if (activeTab === 'devices' && trustonicSyncStatus.isSyncing) {
      interval = setInterval(() => {
        fetchTrustonicSyncStatus();
      }, 5000);
    }
    return () => clearInterval(interval);
  }, [activeTab, trustonicSyncStatus.isSyncing]);

  const fetchTenantsStats = async () => {
    try {
      const res = await fetch(`${API}/superadmin/tenants/stats`);
      const data = await res.json();
      if (Array.isArray(data)) setTenantsWithStats(data);
    } catch (e) {
      console.error('Error fetching tenant stats:', e);
    }
  };

  const fetchTenants = async () => {
    try {
      const res = await fetch(`${API}/superadmin/tenants`);
      const data = await res.json();
      if (Array.isArray(data)) setTenants(data);
    } catch (e) {
      console.error('Error fetching tenants:', e);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await fetch(`${API}/superadmin/users`);
      const data = await res.json();
      if (Array.isArray(data)) setUsers(data);
    } catch (e) {
      console.error('Error fetching users:', e);
    }
  };

  const fetchLicenses = async () => {
    try {
      const res = await fetch(`${API}/superadmin/licenses`);
      const data = await res.json();
      if (Array.isArray(data)) setLicenses(data);
    } catch (e) {
      console.error('Error fetching licenses:', e);
    }
  };

  const handleGenerateLicenses = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${API}/superadmin/licenses/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(licenseForm)
      });
      const data = await res.json();
      if (data.success) {
        setShowLicenseModal(false);
        setLicenseForm({ tenant_id: '', quantity: 1, unit_cost: 0 });
        loadData();
      } else {
        alert(data.error || 'Error al generar licencias');
      }
    } catch (e) {
      alert('Error de red');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleLicenseStatus = async (id, currentStatus) => {
    const newStatus = currentStatus === 'suspended' ? 'available' : 'suspended';
    try {
      const res = await fetch(`${API}/superadmin/licenses/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      const data = await res.json();
      if (data.success) {
        loadData();
      } else {
        alert(data.error || 'Error al actualizar licencia');
      }
    } catch (e) {
      alert('Error de red');
    }
  };

  const handleDeleteLicense = async (id) => {
    if (!confirm('¿Estás seguro de eliminar esta licencia?')) return;
    try {
      const res = await fetch(`${API}/superadmin/licenses/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        loadData();
      } else {
        alert(data.error || 'Error al eliminar licencia');
      }
    } catch (e) {
      alert('Error de red');
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setLoginError('');
    try {
      const res = await fetch(`${API}/superadmin/auth`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginData)
      });
      const data = await res.json();
      if (data.success) {
        const u = { ...data.user, token: data.token, refreshToken: data.refreshToken };
        localStorage.setItem('bantos_superadmin_session', JSON.stringify(u));
        setSession(u);
      } else {
        setLoginError(data.message || 'Credenciales inválidas');
      }
    } catch (err) {
      setLoginError('Error de conexión.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('bantos_superadmin_session');
    setSession(null);
  };

  // --- TENANT CRUD ---
  const openNewTenantModal = () => {
    setEditingTenant(null);
    setTenantForm({ tenant_id: '', company_name: '', upya_user: '', upya_pass: '', status: 'active' });
    setShowTenantModal(true);
  };

  const openEditTenantModal = (t) => {
    setEditingTenant(t);
    setTenantForm({
      tenant_id: t.tenant_id,
      company_name: t.company_name || '',
      upya_user: t.upya_user || '',
      upya_pass: t.upya_pass || '',
      status: t.status || 'active'
    });
    setShowTenantModal(true);
  };

  const handleSaveTenant = async (e) => {
    e.preventDefault();
    setLoading(true);
    const isEdit = !!editingTenant;
    const url = isEdit ? `${API}/superadmin/tenants/${editingTenant.tenant_id}` : `${API}/superadmin/tenants`;
    const method = isEdit ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(tenantForm)
      });
      const data = await res.json();
      if (data.success) {
        setShowTenantModal(false);
        loadData();
      } else {
        alert(data.error || 'Error al guardar tenant');
      }
    } catch (e) {
      alert('Error de red');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteTenant = async (tenantId) => {
    if (!confirm(`¿Estás seguro de eliminar el Tenant "${tenantId}"? Se perderán las referencias en cascada.`)) return;
    try {
      const res = await fetch(`${API}/superadmin/tenants/${tenantId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        loadData();
      } else {
        alert(data.error || 'Error al eliminar tenant');
      }
    } catch (e) {
      alert('Error de red');
    }
  };

  // --- USER CRUD ---
  const openNewUserModal = () => {
    setEditingUser(null);
    setUserForm({ username: '', email: '', password: '', tenant_id: '', role: 'agent', status: 'active' });
    setShowUserModal(true);
  };

  const openEditUserModal = (u) => {
    setEditingUser(u);
    setUserForm({
      username: u.username,
      email: u.email || '',
      password: '', // Dejar vacío si no se cambia
      tenant_id: u.tenant_id || '',
      role: u.role || 'agent',
      status: u.status || 'active'
    });
    setShowUserModal(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    setLoading(true);
    const isEdit = !!editingUser;
    const url = isEdit ? `${API}/superadmin/users/${editingUser.id}` : `${API}/superadmin/users`;
    const method = isEdit ? 'PUT' : 'POST';

    const payload = { ...userForm };
    if (isEdit && !payload.password) {
      delete payload.password; // No actualizar pass si está vacío
    }

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        setShowUserModal(false);
        loadData();
      } else {
        alert(data.error || 'Error al guardar usuario');
      }
    } catch (e) {
      alert('Error de red');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!confirm('¿Estás seguro de eliminar este usuario?')) return;
    try {
      const res = await fetch(`${API}/superadmin/users/${userId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        loadData();
      } else {
        alert(data.error || 'Error al eliminar usuario');
      }
    } catch (e) {
      alert('Error de red');
    }
  };

  const handleUpdateScopes = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${API}/superadmin/users/${editingUserForScope.id}/scopes`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(scopeForm)
      });
      const data = await res.json();
      if (data.success) {
        setShowScopeModal(false);
        setEditingUserForScope(null);
        loadData();
      } else {
        alert(data.error || 'Error al actualizar scopes');
      }
    } catch (e) {
      alert('Error de red');
    } finally {
      setLoading(false);
    }
  };

  if (!session) return (
    <LoginScreen handleLogin={handleLogin} loading={loading} loginData={loginData} loginError={loginError} setLoginData={setLoginData} />
  );

  // Aggregate Metrics for Dashboard Cards
  const totalVolume = tenantsWithStats.reduce((acc, t) => ({
    devices: acc.devices + (t.devices_count || 0),
    plans: acc.plans + (t.plans_count || 0),
    contracts: acc.contracts + (t.contracts_count || 0),
    payments: acc.payments + (t.payments_count || 0)
  }), { devices: 0, plans: 0, contracts: 0, payments: 0 });

  return (
    <div className="dashboard-layout">
      {/* Sidebar */}
      <Sidebar activeTab={activeTab} handleLogout={handleLogout} licenses={licenses} session={session} setActiveTab={setActiveTab} setDeviceFilterMarca={setDeviceFilterMarca} setDeviceFilterModelo={setDeviceFilterModelo} setDeviceFilterStatus={setDeviceFilterStatus} setSearchQuery={setSearchQuery} tenants={tenants} users={users} />

      {/* Main Content */}
      <main className="main-content">
        <Header activeTab={activeTab} licenses={licenses} openNewTenantModal={openNewTenantModal} openNewUserModal={openNewUserModal} setShowLicenseModal={setShowLicenseModal} tenants={tenants} users={users} />

        {/* Global Toolbar for Search (except dashboard) */}
        <Toolbar activeTab={activeTab} deviceFilterMarca={deviceFilterMarca} deviceFilterModelo={deviceFilterModelo} deviceFilterService={deviceFilterService} deviceFilterStatus={deviceFilterStatus} deviceFilterTenant={deviceFilterTenant} handleSyncTrustonic={handleSyncTrustonic} licenses={licenses} searchQuery={searchQuery} setDeviceFilterMarca={setDeviceFilterMarca} setDeviceFilterModelo={setDeviceFilterModelo} setDeviceFilterService={setDeviceFilterService} setDeviceFilterStatus={setDeviceFilterStatus} setDeviceFilterTenant={setDeviceFilterTenant} setSearchQuery={setSearchQuery} tenants={tenants} trustonicInventory={trustonicInventory} trustonicSyncStatus={trustonicSyncStatus} users={users} />

        {/* 1. DASHBOARD VIEW */}
        <DashboardTab activeTab={activeTab} tenantsWithStats={tenantsWithStats} totalVolume={totalVolume} trustonicInventory={trustonicInventory} />

        {/* 2. TENANTS MANAGEMENT VIEW */}
        <TenantsTab activeTab={activeTab} handleDeleteTenant={handleDeleteTenant} openEditTenantModal={openEditTenantModal} searchQuery={searchQuery} tenants={tenants} />

        {/* 3. USERS MANAGEMENT VIEW */}
        <UsersTab activeTab={activeTab} handleDeleteUser={handleDeleteUser} openEditUserModal={openEditUserModal} searchQuery={searchQuery} setEditingUserForScope={setEditingUserForScope} setScopeForm={setScopeForm} setShowScopeModal={setShowScopeModal} users={users} />

        {/* 4. LICENSES MANAGEMENT VIEW */}
        <LicensesTab activeTab={activeTab} handleDeleteLicense={handleDeleteLicense} handleToggleLicenseStatus={handleToggleLicenseStatus} licenseFilterImei={licenseFilterImei} licenseFilterTenant={licenseFilterTenant} licensePage={licensePage} licenses={licenses} openEditLicenseModal={openEditLicenseModal} searchQuery={searchQuery} setLicenseFilterImei={setLicenseFilterImei} setLicenseFilterTenant={setLicenseFilterTenant} setLicensePage={setLicensePage} tenants={tenants} />
        <DevicesTab activeTab={activeTab} deviceFilterMarca={deviceFilterMarca} deviceFilterModelo={deviceFilterModelo} deviceFilterService={deviceFilterService} deviceFilterStatus={deviceFilterStatus} deviceFilterTenant={deviceFilterTenant} devicePage={devicePage} searchQuery={searchQuery} setDevicePage={setDevicePage} trustonicInventory={trustonicInventory} />
      </main>

      {/* TENANT MODAL (Create / Edit) */}
      <TenantModal editingTenant={editingTenant} handleSaveTenant={handleSaveTenant} loading={loading} setShowTenantModal={setShowTenantModal} setTenantForm={setTenantForm} showTenantModal={showTenantModal} tenantForm={tenantForm} />

      {/* USER MODAL (Create / Edit) */}
      <UserModal editingUser={editingUser} handleSaveUser={handleSaveUser} loading={loading} setShowUserModal={setShowUserModal} setUserForm={setUserForm} showUserModal={showUserModal} tenants={tenants} userForm={userForm} />

      {/* SCOPE MODAL */}
      <ScopeModal editingUserForScope={editingUserForScope} handleUpdateScopes={handleUpdateScopes} loading={loading} scopeForm={scopeForm} setScopeForm={setScopeForm} setShowScopeModal={setShowScopeModal} showScopeModal={showScopeModal} />

      {/* LICENSE MODAL */}
      <LicenseModal handleGenerateLicenses={handleGenerateLicenses} licenseForm={licenseForm} loading={loading} setLicenseForm={setLicenseForm} setShowLicenseModal={setShowLicenseModal} showLicenseModal={showLicenseModal} tenants={tenants} />
      <EditLicenseModal editLicenseForm={editLicenseForm} editingLicense={editingLicense} handleSaveLicenseEdit={handleSaveLicenseEdit} loading={loading} setEditLicenseForm={setEditLicenseForm} setShowEditLicenseModal={setShowEditLicenseModal} showEditLicenseModal={showEditLicenseModal} />
    </div>
  );
}

export default App;
