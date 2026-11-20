export const API_BASE = 'https://bantos.cloud/datacenter-api';
export const isLocal = window.location.hostname === 'localhost';
export const API = isLocal ? 'http://localhost:4000/api' : API_BASE;
