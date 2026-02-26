import axios from 'axios';

import { env } from '../env';

const apiUrl = env.apiUrl;

const api = axios.create({
  baseURL: apiUrl,
  headers: { 'Content-Type': 'application/json' },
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
        url: error?.config?.url ?? 'unknown',
        method: error?.config?.method ?? 'unknown',
        status: error?.response?.status ?? 'No status',
        code: error?.code ?? 'No code',
        message: error?.message ?? 'No message',
      };
      console.log('API ERROR:', safeError);
    }
    return Promise.reject(error);
  },
);

export default api;
