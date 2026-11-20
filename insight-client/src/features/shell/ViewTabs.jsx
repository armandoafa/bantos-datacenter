import React from 'react';
import { FileText, DollarSign, Smartphone, TrendingUp } from 'lucide-react';

export default function ViewTabs({ activeView, reports, setActiveView }) {
  return (
  <>
      {/* Tabs */}
      <div className="tab-navigation">
        <button 
          className={`tab-btn ${activeView === 'dashboard' ? 'active' : ''}`}
          onClick={() => setActiveView('dashboard')}
        >
          <TrendingUp size={18} />
          <span>Dashboard Analítico</span>
        </button>
        <button 
          className={`tab-btn ${activeView === 'reports' ? 'active' : ''}`}
          onClick={() => setActiveView('reports')}
        >
          <FileText size={18} />
          <span>Reportes de Operaciones</span>
        </button>
        <button 
          className={`tab-btn ${activeView === 'trustonic' ? 'active' : ''}`}
          onClick={() => setActiveView('trustonic')}
        >
          <Smartphone size={18} />
          <span>Auditoría de Dispositivos (Trustonic)</span>
        </button>
        <button 
          className={`tab-btn ${activeView === 'clearing' ? 'active' : ''}`}
          onClick={() => setActiveView('clearing')}
        >
          <DollarSign size={18} />
          <span>Conciliación (Clearing)</span>
        </button>
      </div>
  </>
  );
}
