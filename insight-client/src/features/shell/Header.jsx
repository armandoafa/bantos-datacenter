import React from 'react';
import { BarChart3, RefreshCw } from 'lucide-react';

export default function Header({ fetchDashboard, fetchReports, fetchTrustonicStats, isLiveConnected, loading, selectedTenant, setSelectedTenant, tenants }) {
  return (
  <>
      <header className="insight-header">
        <div className="header-left">
          <div className="header-logo">
            <BarChart3 size={24} />
          </div>
          <div>
            <h1>Bantos InSight</h1>
            <p>Monitoreo y Analíticas de Operaciones Multitenant</p>
          </div>
        </div>

        <div className="header-actions">
          {isLiveConnected && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: '#ecfdf5', color: '#059669', padding: '4px 10px', borderRadius: '20px', fontSize: '12px', fontWeight: 'bold', border: '1px solid #a7f3d0' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#10b981', display: 'inline-block' }}></span>
              ⚡ En Vivo
            </div>
          )}
          {/* Global Tenant Filter */}
          <div className="filter-group">
            <label>Filtrar por Tenant:</label>
            <select 
              value={selectedTenant}
              onChange={e => setSelectedTenant(e.target.value)}
              className="tenant-selector"
            >
              <option value="">Todos los Tenants (Consolidado)</option>
              {tenants.map(t => (
                <option key={t.id} value={t.tenant_id}>{t.company_name || t.tenant_id} ({t.tenant_id})</option>
              ))}
            </select>
          </div>

          <button 
            onClick={() => { fetchDashboard(); fetchReports(); fetchTrustonicStats(); }} 
            className="btn-refresh" 
            title="Refrescar datos"
          >
            <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </header>
  </>
  );
}
