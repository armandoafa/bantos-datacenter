import React from 'react';
import { Smartphone, RefreshCw } from 'lucide-react';

export default function TrustonicView({ activeView, handleSyncTrustonic, syncMessage, syncing, trustonicData }) {
  if (!(activeView === 'trustonic')) return null;
  return (
        <div className="dashboard-content">
          {/* Sync Header */}
          <div className="trustonic-sync-header">
            <div>
              <h2 style={{margin:0}}>Sincronización Web Scraper</h2>
              <p className="text-muted" style={{marginTop:'4px'}}>Obtén las últimas actualizaciones de la plataforma Trustonic</p>
            </div>
            <div style={{display: 'flex', alignItems: 'center', gap: '15px'}}>
              {syncMessage && (
                <span className={`badge badge-${syncMessage.type === 'success' ? 'success' : 'danger'}`}>
                  {syncMessage.text}
                </span>
              )}
              <button 
                className="btn-primary" 
                onClick={handleSyncTrustonic}
                disabled={syncing}
                style={{display: 'flex', alignItems: 'center', gap: '8px'}}
              >
                <RefreshCw size={18} className={syncing ? 'animate-spin' : ''} />
                {syncing ? 'Sincronizando...' : 'Sincronizar Datos'}
              </button>
            </div>
          </div>

          <div className="kpi-grid" style={{marginTop: '20px'}}>
            <div className="kpi-card card-gradient">
              <div className="kpi-icon"><Smartphone size={24} /></div>
              <div>
                <h3>Dispositivos Sincronizados</h3>
                <p className="kpi-value">{trustonicData?.total?.toLocaleString() || 0}</p>
                <span>Total en base de datos local</span>
              </div>
            </div>
          </div>

          <div className="charts-grid">
            {/* Status Breakdown */}
            <div className="chart-card">
              <h3>Estado de Dispositivos</h3>
              <p className="chart-subtitle">Distribución por estado (Active, Inactive, etc)</p>
              <div className="status-list">
                {trustonicData?.statusBreakdown && trustonicData.statusBreakdown.length > 0 ? (
                  trustonicData.statusBreakdown.map((s, idx) => (
                    <div key={idx} className="status-item">
                      <div className="status-meta">
                        <span className="status-dot" style={{ backgroundColor: s.status === 'Active' ? 'var(--color-success)' : s.status === 'Locked' ? 'var(--color-danger)' : '#64748b' }} />
                        <span className="status-name">{s.status || 'Desconocido'}</span>
                      </div>
                      <div className="status-bar-bg">
                        <div 
                          className="status-bar-fill" 
                          style={{ 
                            width: `${(s.count / (trustonicData?.total || 1)) * 100}%`,
                            backgroundColor: s.status === 'Active' ? 'var(--color-success)' : s.status === 'Locked' ? 'var(--color-danger)' : '#64748b'
                          }} 
                        />
                      </div>
                      <span className="status-count font-bold">{s.count.toLocaleString()}</span>
                    </div>
                  ))
                ) : (
                  <div className="chart-empty">No hay datos de estado.</div>
                )}
              </div>
            </div>

            {/* Brands Breakdown */}
            <div className="chart-card">
              <h3>Top Marcas</h3>
              <p className="chart-subtitle">Dispositivos por fabricante</p>
              <div className="status-list">
                {trustonicData?.brandBreakdown && trustonicData.brandBreakdown.length > 0 ? (
                  trustonicData.brandBreakdown.map((b, idx) => (
                    <div key={idx} className="status-item">
                      <div className="status-meta">
                        <span className="status-name">{b.brand || 'Desconocido'}</span>
                      </div>
                      <div className="status-bar-bg">
                        <div 
                          className="status-bar-fill" 
                          style={{ 
                            width: `${(b.count / (trustonicData?.total || 1)) * 100}%`,
                            backgroundColor: 'var(--color-indigo)'
                          }} 
                        />
                      </div>
                      <span className="status-count font-bold">{b.count.toLocaleString()}</span>
                    </div>
                  ))
                ) : (
                  <div className="chart-empty">No hay datos de marcas.</div>
                )}
              </div>
            </div>
            
            {/* Growth */}
            <div className="chart-card">
              <h3>Crecimiento Mensual</h3>
              <p className="chart-subtitle">Dispositivos registrados por mes</p>
              <div className="bar-chart-container">
                {trustonicData?.growth && trustonicData.growth.length > 0 ? (
                  trustonicData.growth.map((g, idx) => (
                    <div key={idx} className="chart-bar-item">
                      <div className="bar-wrapper">
                        <div 
                          className="bar-fill" 
                          style={{ height: `${Math.min(100, (g.count / Math.max(...trustonicData.growth.map(item => item.count))) * 100)}%` }}
                          title={`${g.count} dispositivos`}
                        />
                      </div>
                      <span className="bar-label">
  			{g.month && g.month.includes('-') 
    			? `${g.month.split('-')[1]}/${g.month.split('-')[0]}` 
    			: g.month}
		      </span>
                    </div>
                  ))
                ) : (
                  <div className="chart-empty">No hay datos de crecimiento.</div>
                )}
              </div>
            </div>

          </div>
        </div>
  );
}
