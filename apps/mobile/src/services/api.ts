import axios from 'axios';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { useAuthStore } from '../store/useAuthStore';

// The CineMatch API is exposed on host port 3001 (3000 is taken by another app).
const API_PORT = 3001;

// EXPO_PUBLIC_API_URL wins. Otherwise assume the API runs on the same machine
// that serves the JS bundle: Expo Go reports that host in `hostUri`, which is
// the dev machine's LAN IP on a physical device, so no per-developer config is
// needed.
function resolveDevHost(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return window.location.hostname;
  }
  const bundlerHost = Constants.expoConfig?.hostUri?.split(':')[0];
  if (bundlerHost) return bundlerHost;
  return Platform.OS === 'android' ? '10.0.2.2' : 'localhost';
}

export const API_URL = process.env.EXPO_PUBLIC_API_URL || `http://${resolveDevHost()}:${API_PORT}`;

export const api = axios.create({
  baseURL: `${API_URL}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Intercept requests to add the Authorization header if we have a token
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Optionally handle 401 Unauthorized responses to logout the user
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout();
    }
    return Promise.reject(error);
  }
);
