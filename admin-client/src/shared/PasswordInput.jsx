import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

// Campo de contraseña con botón para mostrar/ocultar
export const PasswordInput = ({ style, ...props }) => {
  const [show, setShow] = useState(false);
  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <input {...props} type={show ? 'text' : 'password'} style={{ ...style, width: '100%', paddingRight: '2.75rem', boxSizing: 'border-box' }} />
      <button type="button" onClick={() => setShow(v => !v)} aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'} title={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        style={{ position: 'absolute', right: '0.6rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', padding: 4, cursor: 'pointer', color: '#64748b', display: 'flex' }}>
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
};

export default PasswordInput;
