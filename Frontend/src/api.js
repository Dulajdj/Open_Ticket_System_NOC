import axios from 'axios';

const rawApiUrl = import.meta.env.VITE_API_URL?.trim();
const apiHost = rawApiUrl ? rawApiUrl.replace(/\/+$/, '') : '';
const API_BASE_URL = apiHost ? `${apiHost}/api` : '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export default api;
export { API_BASE_URL };
