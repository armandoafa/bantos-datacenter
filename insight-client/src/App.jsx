import React, { useState, useEffect } from 'react';
import { 
  BarChart3, FileText, Users, DollarSign, Smartphone, Calendar, Search, RefreshCw, Layers, TrendingUp, Info, Download
} from 'lucide-react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import './App.css';
import Header from './features/shell/Header';
import ViewTabs from './features/shell/ViewTabs';
import TrustonicView from './features/trustonic/TrustonicView';
import DashboardView from './features/dashboard/DashboardView';
import ReportsView from './features/reports/ReportsView';
import ClearingView from './features/clearing/ClearingView';

import { API } from './api/config';

function App() {
  const [tenants, setTenants] = useState([]);
  const [selectedTenant, setSelectedTenant] = useState('');
  const [dashboardData, setDashboardData] = useState(null);
  const [reports, setReports] = useState([]);
  const [reportType, setReportType] = useState('');
  const [trustonicData, setTrustonicData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState(null);
  const [clearingData, setClearingData] = useState([]);
  const [activeView, setActiveView] = useState('dashboard'); // dashboard, reports, trustonic, clearing
  const [isLiveConnected, setIsLiveConnected] = useState(false);
  const [exportEndDate, setExportEndDate] = useState(new Date());
  const [exportStartDate, setExportStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d;
  });

  useEffect(() => {
    fetchTenants();
  }, []);

  useEffect(() => {
    let eventSource;
    try {
      eventSource = new EventSource(`${API}/insight/stream`);
      
      eventSource.onopen = () => {
        console.log('⚡ Conectado al canal SSE en tiempo real de Bantos Insight');
        setIsLiveConnected(true);
      };

      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'PAYMENT_UPDATED') {
            console.log('⚡ Evento PAYMENT_UPDATED recibido vía SSE. Actualizando vistas en tiempo real...', data);
            fetchClearing();
            fetchDashboard();
          }
        } catch (err) {
          console.error('Error parsing SSE event data:', err);
        }
      };

      eventSource.onerror = () => {
        setIsLiveConnected(false);
      };
    } catch (e) {
      console.error('Error creando EventSource SSE:', e);
    }

    return () => {
      if (eventSource) eventSource.close();
    };
  }, [selectedTenant]);

  useEffect(() => {
    fetchDashboard();
    fetchReports();
    fetchTrustonicStats();
    if (activeView === 'clearing') fetchClearing();
  }, [selectedTenant, reportType, activeView]);

  const fetchTenants = async () => {
    try {
      const res = await fetch(`${API}/superadmin/tenants`);
      const data = await res.json();
      if (Array.isArray(data)) setTenants(data);
    } catch (e) {
      console.error('Error fetching tenants list:', e);
    }
  };

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      const url = selectedTenant 
        ? `${API}/insight/dashboard?tenantId=${selectedTenant}` 
        : `${API}/insight/dashboard`;
      const res = await fetch(url);
      const data = await res.json();
      setDashboardData(data);
    } catch (e) {
      console.error('Error fetching dashboard:', e);
    } finally {
      setLoading(false);
    }
  };

  const fetchTrustonicStats = async () => {
    setLoading(true);
    try {
      const url = selectedTenant 
        ? `${API}/insight/trustonic-stats?tenantId=${selectedTenant}` 
        : `${API}/insight/trustonic-stats`;
      const res = await fetch(url);
      const data = await res.json();
      setTrustonicData(data);
    } catch (e) {
      console.error('Error fetching trustonic stats:', e);
    } finally {
      setLoading(false);
    }
  };

  const fetchClearing = async () => {
    setLoading(true);
    try {
      let url = `${API}/insight/clearing`;
      if (selectedTenant) url += `?tenantId=${selectedTenant}`;
      const res = await fetch(url);
      const data = await res.json();
      setClearingData(data);
    } catch (e) {
      console.error('Error fetching clearing data:', e);
    } finally {
      setLoading(false);
    }
  };

  const pollClearing = async () => {
    try {
      let url = `${API}/insight/clearing`;
      if (selectedTenant) url += `?tenantId=${selectedTenant}`;
      const res = await fetch(url);
      const data = await res.json();
      setClearingData(data);
    } catch (e) {
      console.error('Error polling clearing data:', e);
    }
  };

  useEffect(() => {
    let interval;
    if (activeView === 'clearing') {
      interval = setInterval(pollClearing, 10000);
    }
    return () => clearInterval(interval);
  }, [activeView, selectedTenant]);

  const exportClearingToCSV = () => {
    if (!clearingData || clearingData.length === 0) return;
    
    let filteredData = clearingData;
    
    if (exportStartDate || exportEndDate) {
      filteredData = clearingData.filter(c => {
        const d = new Date(c.payment_date);
        let valid = true;
        
        if (exportStartDate) {
          const start = new Date(exportStartDate);
          start.setHours(0, 0, 0, 0);
          if (d < start) valid = false;
        }
        if (exportEndDate) {
          const end = new Date(exportEndDate);
          end.setHours(23, 59, 59, 999);
          if (d > end) valid = false;
        }
        return valid;
      });
    }

    if (!filteredData || filteredData.length === 0) {
      alert('No hay transacciones en este período para exportar.');
      return;
    }

    const headers = ['Fecha', 'Tenant', 'Transaccion', 'ID Cliente', 'Cliente', 'Ultimos 4', 'Vencimiento', 'Tipo Tarjeta', 'Banco Emisor', 'Metodo', 'Monto Bruto', 'Comision', 'Monto Neto', 'Conciliacion', 'Estado Tx'];
    
    const rows = filteredData.map(c => {
      const d = new Date(c.payment_date);
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      const hours = String(d.getHours()).padStart(2, '0');
      const minutes = String(d.getMinutes()).padStart(2, '0');
      const seconds = String(d.getSeconds()).padStart(2, '0');
      const dateStr = `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
      
      const tenant = c.tenant_name || c.tenant_id || 'Comercializadora Romel';
      const txId = c.transaction_id || 'N/A';
      const customerId = c.customer_id || 'N/A';
      const customerName = c.customer_name || 'N/A';
      const last4 = c.card_last4 ? `**** ${c.card_last4}` : 'N/A';
      const expDate = c.card_exp_date || 'N/A';
      const cardType = c.card_type || 'N/A';
      const bank = c.issuing_bank || 'N/A';
      const method = c.method || 'Tarjeta Automatica';
      const reconciled = c.is_reconciled ? 'Conciliado' : 'Pendiente';
      const status = c.status?.toUpperCase() || 'PENDING';
      
      return [
        `"${dateStr}"`,
        `"${tenant}"`,
        `"${txId}"`,
        `"${customerId}"`,
        `"${customerName}"`,
        `"${last4}"`,
        `"${expDate}"`,
        `"${cardType}"`,
        `"${bank}"`,
        `"${method}"`,
        c.amount,
        c.estimated_fee,
        c.estimated_net,
        `"${reconciled}"`,
        `"${status}"`
      ];
    });
    
    const csvContent = [
      headers.join(','),
      ...rows.map(e => e.join(','))
    ].join('\n');
    
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Conciliacion_Clearing_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSyncTrustonic = async () => {
    if (!window.confirm('¿Iniciar sincronización manual con Trustonic? Esto puede demorar unos minutos por el scraping.')) return;
    setSyncing(true);
    setSyncMessage(null);
    try {
      const res = await fetch(`${API}/insight/trustonic-sync`, { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.success) {
        setSyncMessage({ type: 'success', text: data.message });
        fetchTrustonicStats(); // actualizar dashboard
        fetchReports(); // actualizar logs
      } else {
        setSyncMessage({ type: 'error', text: data.message || 'Error en sincronización' });
      }
    } catch (e) {
      setSyncMessage({ type: 'error', text: 'Error de red al intentar sincronizar' });
    } finally {
      setSyncing(false);
    }
  };

  const [reconciling, setReconciling] = useState(false);
  const [reconcileMessage, setReconcileMessage] = useState(null);

  const handleReconcileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('statement', file);

    setReconciling(true);
    setReconcileMessage(null);
    try {
      const res = await fetch(`${API}/insight/clearing/reconcile`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setReconcileMessage({ type: 'success', text: `Conciliados: ${data.successCount}. No conciliados: ${data.unReconciledCount}. Total depósitos en estado de cuenta: ${data.totalDepositsFound}` });
        fetchClearing(); // Refresh the table
      } else {
        setReconcileMessage({ type: 'error', text: data.error || 'Error en conciliación' });
      }
    } catch (err) {
      setReconcileMessage({ type: 'error', text: 'Error de red al intentar conciliar' });
    } finally {
      setReconciling(false);
      e.target.value = null; // reset file input
    }
  };

  const fetchReports = async () => {
    try {
      let url = `${API}/insight/reports?limit=30`;
      if (selectedTenant) url += `&tenantId=${selectedTenant}`;
      if (reportType) url += `&type=${reportType}`;
      
      const res = await fetch(url);
      const data = await res.json();
      if (Array.isArray(data)) setReports(data);
    } catch (e) {
      console.error('Error fetching reports:', e);
    }
  };

  return (
    <div className="insight-layout">
      {/* Header Bar */}
      <Header fetchDashboard={fetchDashboard} fetchReports={fetchReports} fetchTrustonicStats={fetchTrustonicStats} isLiveConnected={isLiveConnected} loading={loading} selectedTenant={selectedTenant} setSelectedTenant={setSelectedTenant} tenants={tenants} />

      <ViewTabs activeView={activeView} reports={reports} setActiveView={setActiveView} />

      <TrustonicView activeView={activeView} handleSyncTrustonic={handleSyncTrustonic} syncMessage={syncMessage} syncing={syncing} trustonicData={trustonicData} />

      <DashboardView activeView={activeView} dashboardData={dashboardData} />

      <ReportsView activeView={activeView} reportType={reportType} reports={reports} setReportType={setReportType} />

      <ClearingView activeView={activeView} clearingData={clearingData} exportClearingToCSV={exportClearingToCSV} exportEndDate={exportEndDate} exportStartDate={exportStartDate} fetchClearing={fetchClearing} handleReconcileUpload={handleReconcileUpload} loading={loading} reconcileMessage={reconcileMessage} reconciling={reconciling} reports={reports} setExportEndDate={setExportEndDate} setExportStartDate={setExportStartDate} />
    </div>
  );
}

export default App;
