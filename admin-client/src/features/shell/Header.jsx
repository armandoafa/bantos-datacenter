import React from 'react';
import { Plus } from 'lucide-react';

export default function Header({ activeTab, licenses, openNewTenantModal, openNewUserModal, setShowLicenseModal, tenants, users }) {
  return (
        <header className="content-header">
          <div>
            <h2>
              {activeTab === 'dashboard' && 'Dashboard de Volumen Multitenant'}
              {activeTab === 'tenants' && 'Aprovisionamiento de Tenants'}
              {activeTab === 'users' && 'Gestión de Usuarios y Permisos'}
              {activeTab === 'licenses' && 'Gestión de Licencias'}
              {activeTab === 'devices' && 'Inventario de Dispositivos'}
            </h2>
            <p>Infraestructura global, control de autenticación y flujos de datos.</p>
          </div>
          {activeTab !== 'dashboard' && activeTab !== 'devices' && (
            <button 
              className="btn btn-primary"
              onClick={() => {
                if (activeTab === 'tenants') openNewTenantModal();
                else if (activeTab === 'users') openNewUserModal();
                else if (activeTab === 'licenses') setShowLicenseModal(true);
              }}
            >
              <Plus size={18} />
              <span>
                {activeTab === 'tenants' && 'Nuevo Tenant'}
                {activeTab === 'users' && 'Nuevo Usuario'}
                {activeTab === 'licenses' && 'Generar Licencias'}
              </span>
            </button>
          )}
        </header>
  );
}
