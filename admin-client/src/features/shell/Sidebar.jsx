import React from 'react';
import { Building2, Users, LogOut, RefreshCw, Key, Smartphone } from 'lucide-react';

export default function Sidebar({ activeTab, handleLogout, licenses, session, setActiveTab, setDeviceFilterMarca, setDeviceFilterModelo, setDeviceFilterStatus, setSearchQuery, tenants, users }) {
  return (
      <aside className="sidebar">
        <div className="logo-section">
          <div className="logo-box">
            <Building2 size={24} className="logo-icon" />
          </div>
          <div>
            <h3>Bantos Admin</h3>
            <span>Super Admin Console</span>
          </div>
        </div>

        <nav className="nav-menu">
          <button 
            className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => { setActiveTab('dashboard'); setSearchQuery(''); }}
          >
            <RefreshCw size={18} />
            <span>Dashboard Global</span>
          </button>
          <button 
            className={`nav-item ${activeTab === 'tenants' ? 'active' : ''}`}
            onClick={() => { setActiveTab('tenants'); setSearchQuery(''); }}
          >
            <Building2 size={18} />
            <span>Aprovisionar Tenants</span>
          </button>
          <button 
            className={`nav-item ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => { setActiveTab('users'); setSearchQuery(''); }}
          >
            <Users size={18} />
            <span>Control de Usuarios</span>
          </button>
          <button 
            className={`nav-item ${activeTab === 'licenses' ? 'active' : ''}`}
            onClick={() => { setActiveTab('licenses'); setSearchQuery(''); }}
          >
            <Key size={18} />
            <span>Licencias</span>
          </button>
          <button 
            className={`nav-item ${activeTab === 'devices' ? 'active' : ''}`}
            onClick={() => { 
              setActiveTab('devices'); 
              setSearchQuery(''); 
              setDeviceFilterMarca('');
              setDeviceFilterModelo('');
              setDeviceFilterStatus('');
            }}
          >
            <Smartphone size={18} />
            <span>Dispositivos</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <div className="user-profile">
            <div className="avatar">SA</div>
            <div className="user-info">
              <p>{session.username}</p>
              <span>Global Administrator</span>
            </div>
          </div>
          <button onClick={handleLogout} className="btn-logout" title="Cerrar sesión">
            <LogOut size={18} />
          </button>
        </div>
      </aside>
  );
}
