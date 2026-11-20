import React from 'react';
import { FileText, Users, DollarSign, Smartphone } from 'lucide-react';

export default function DashboardView({ activeView, dashboardData }) {
  if (!(activeView === 'dashboard' && dashboardData)) return null;
  return (
        <div className="dashboard-content">
          {/* KPI Cards */}
          <div className="kpi-grid">
            <div className="kpi-card card-gradient">
              <div className="kpi-icon"><DollarSign size={24} /></div>
              <div>
                <h3>Recaudación Total</h3>
                <p className="kpi-value">${dashboardData.paidValue.toLocaleString()} MXN</p>
                <span>De un valor de contrato de ${dashboardData.totalValue.toLocaleString()} MXN</span>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-icon text-indigo"><FileText size={24} /></div>
              <div>
                <h3>Contratos Registrados</h3>
                <p className="kpi-value">{dashboardData.totalContracts}</p>
                <span>Total de contratos de crédito / ventas</span>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-icon text-emerald"><Users size={24} /></div>
              <div>
                <h3>Clientes Activos</h3>
                <p className="kpi-value">{dashboardData.totalClients}</p>
                <span>Clientes validados y registrados</span>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-icon text-blue"><Smartphone size={24} /></div>
              <div>
                <h3>Dispositivos Financiados</h3>
                <p className="kpi-value">{dashboardData.totalDevices}</p>
                <span>Celulares serializados en stock / asignados</span>
              </div>
            </div>
          </div>

          {/* Charts Section */}
          <div className="charts-grid">
            {/* Sales performance over months */}
            <div className="chart-card">
              <h3>Desempeño Mensual de Ventas</h3>
              <p className="chart-subtitle">Valor total registrado en los últimos meses</p>
              
              <div className="bar-chart-container">
                {dashboardData.monthlySales && dashboardData.monthlySales.length > 0 ? (
                  dashboardData.monthlySales.map((s, idx) => (
                    <div key={idx} className="chart-bar-item">
                      <div className="bar-wrapper">
                        <div 
                          className="bar-fill" 
                          style={{ height: `${Math.min(100, (Number(s.sales_val) / Math.max(...dashboardData.monthlySales.map(item => Number(item.sales_val) || 1))) * 100)}%` }}
                          title={`$${Number(s.sales_val).toLocaleString()}`}
                        />
                      </div>
                      <span className="bar-label">{s.month}</span>
                    </div>
                  ))
                ) : (
                  <div className="chart-empty">No hay suficientes datos de ventas para mostrar gráficos.</div>
                )}
              </div>
            </div>

            {/* Contract status breakdown */}
            <div className="chart-card">
              <h3>Distribución de Estados de Contratos</h3>
              <p className="chart-subtitle">Resumen actual de contratos por estado operativo</p>
              
              <div className="status-list">
                {dashboardData.contractsByStatus && dashboardData.contractsByStatus.length > 0 ? (
                  dashboardData.contractsByStatus.map((c, idx) => (
                    <div key={idx} className="status-item">
                      <div className="status-meta">
                        <span className="status-dot" style={{ backgroundColor: c.status === 'signed' || c.status === 'approved' ? 'var(--color-success)' : '#64748b' }} />
                        <span className="status-name">{c.status.toUpperCase()}</span>
                      </div>
                      <div className="status-bar-bg">
                        <div 
                          className="status-bar-fill" 
                          style={{ 
                            width: `${(c.count / dashboardData.totalContracts) * 100}%`,
                            backgroundColor: c.status === 'signed' || c.status === 'approved' ? 'var(--color-success)' : '#64748b'
                          }} 
                        />
                      </div>
                      <span className="status-count font-bold">{c.count}</span>
                    </div>
                  ))
                ) : (
                  <div className="chart-empty">No hay registros de contratos.</div>
                )}
              </div>
            </div>
          </div>
        </div>
  );
}
