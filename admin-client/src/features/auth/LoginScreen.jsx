import React from 'react';
import { Building2, AlertCircle, RefreshCw } from 'lucide-react';
import { PasswordInput } from '../../shared/PasswordInput';

export default function LoginScreen({ handleLogin, loading, loginData, loginError, setLoginData }) {
  return (
      <div className="login-container">
        <div className="login-card">
          <div className="logo-section">
            <div className="logo-box">
              <Building2 size={28} className="logo-icon" />
            </div>
            <h2>Bantos Cloud</h2>
            <p>Panel de Administración Global</p>
          </div>
          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label>Usuario Super Admin</label>
              <input 
                type="text" 
                placeholder="Ingresa tu usuario"
                value={loginData.username}
                onChange={e => setLoginData({ ...loginData, username: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label>Contraseña</label>
              <PasswordInput 
                placeholder="Ingresa tu contraseña"
                value={loginData.password}
                onChange={e => setLoginData({ ...loginData, password: e.target.value })}
                required
              />
            </div>
            {loginError && (
              <div className="login-error">
                <AlertCircle size={16} />
                <span>{loginError}</span>
              </div>
            )}
            <button type="submit" disabled={loading} className="btn btn-primary btn-block">
              {loading ? <RefreshCw className="animate-spin" size={16} /> : 'Iniciar Sesión'}
            </button>
          </form>
        </div>
      </div>
  );
}
