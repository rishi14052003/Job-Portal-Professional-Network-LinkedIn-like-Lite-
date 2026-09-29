export const BASE_URL = (import.meta.env.VITE_APP_BASE_URL || (import.meta.env.DEV ? 'http://localhost:5000' : '')).replace(/\/+$/, '');
