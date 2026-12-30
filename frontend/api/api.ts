import axios from 'axios';

import { env } from '../env';

const apiUrl = env.apiUrl;

export const DEFAULT_API_TIMEOUT_MS = 25000;

const api = axios.create({
  baseURL: apiUrl,
  headers: { 'Content-Type': 'application/json' },
  timeout: DEFAULT_API_TIMEOUT_MS,
});

api.interceptors.response.use(
  response => {
    if (__DEV__) {
      console.log(
        `API RESPONSE:\n` +
          `URL: ${response.config.url ?? 'unknown'}\n` +
          `Method: ${response.config.method ?? 'unknown'}\n` +
          `Status: ${response.status}\n`,
        // `Data: ${JSON.stringify(response.data)}`,
      );
    }
    return response;
  },
  error => {
    if (__DEV__) {
      const safeError = {
        code: error?.code ?? 'No code',
        message: error?.message ?? 'No message',
        method: error?.config?.method ?? 'unknown',
        status: error?.response?.status ?? 'No status',
        url: error?.config?.url ?? 'unknown',
      };
      console.log('API ERROR:', safeError);
    }
    return Promise.reject(error);
  },
);

export default api;
