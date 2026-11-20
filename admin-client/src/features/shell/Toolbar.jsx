import React from 'react';
import { Search, RefreshCw } from 'lucide-react';

export default function Toolbar({ activeTab, deviceFilterMarca, deviceFilterModelo, deviceFilterService, deviceFilterStatus, deviceFilterTenant, handleSyncTrustonic, licenses, searchQuery, setDeviceFilterMarca, setDeviceFilterModelo, setDeviceFilterService, setDeviceFilterStatus, setDeviceFilterTenant, setSearchQuery, tenants, trustonicInventory, trustonicSyncStatus, users }) {
  if (!(activeTab !== 'dashboard')) return null;
  return (
          <div className="toolbar">
            <div className="search-box">
              <Search size={18} className="search-icon" />
              <input 
                type="text" 
                placeholder={`Buscar en ${activeTab === 'tenants' ? 'tenants' : activeTab === 'users' ? 'usuarios' : activeTab === 'licenses' ? 'licencias' : 'dispositivos'}...`}
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>
            {activeTab === 'devices' && (
              <>
                <select className="filter-select" value={deviceFilterTenant} onChange={e => setDeviceFilterTenant(e.target.value)}>
                  <option value="">Todos los Tenants</option>
                  {[...new Set(trustonicInventory.map(d => d.tenant).filter(Boolean))].map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
                <select className="filter-select" value={deviceFilterService} onChange={e => setDeviceFilterService(e.target.value)}>
                  <option value="">Todos los Servicios</option>
                  {[...new Set(trustonicInventory.map(d => d.service).filter(Boolean))].map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <select className="filter-select" value={deviceFilterMarca} onChange={e => setDeviceFilterMarca(e.target.value)}>
                  <option value="">Todas las Marcas</option>
                  {[...new Set(trustonicInventory.map(d => d.brand).filter(Boolean))].map(b => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
                <select className="filter-select" value={deviceFilterModelo} onChange={e => setDeviceFilterModelo(e.target.value)}>
                  <option value="">Todos los Modelos</option>
                  {[...new Set(trustonicInventory.filter(d => !deviceFilterMarca || d.brand === deviceFilterMarca).map(d => d.model).filter(Boolean))].map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
                <select className="filter-select" value={deviceFilterStatus} onChange={e => setDeviceFilterStatus(e.target.value)}>
                  <option value="">Todos los Status</option>
                  {[...new Set(trustonicInventory.map(d => d.status).filter(Boolean))].map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>

                <div className="flex flex-col items-end gap-1 ml-auto">
                  <button 
                    className="btn btn-primary"
                    onClick={handleSyncTrustonic}
                    disabled={trustonicSyncStatus.isSyncing}
                  >
                    <RefreshCw size={16} className={trustonicSyncStatus.isSyncing ? "animate-spin" : ""} />
                    {trustonicSyncStatus.isSyncing ? 'Conciliando...' : 'Conciliar con Trustonic'}
                  </button>
                  <span className="text-xs text-slate-500 font-medium mt-1">
                    {trustonicSyncStatus.isSyncing 
                      ? 'Sincronización con Trustonic en curso...' 
                      : trustonicSyncStatus.lastSync 
                        ? `Sincronizado con fecha: ${new Date(trustonicSyncStatus.lastSync).toLocaleString()}` 
                        : 'No se ha sincronizado'}
                  </span>
                </div>
              </>
            )}
          </div>
  );
}
