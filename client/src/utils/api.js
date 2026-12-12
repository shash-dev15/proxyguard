import axios from 'axios';
import { Capacitor } from '@capacitor/core';

const rawUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
export const SERVER_URL = rawUrl.replace(/\/api\/?$/, '').replace(/\/$/, '');
const API_BASE = `${SERVER_URL}/api`;

const api = axios.create({
  baseURL: API_BASE,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('proxyguard_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (Capacitor.isNativePlatform()) {
    config.headers['X-Client-Platform'] = 'android-apk';
  }
  return config;
});

export default api;
