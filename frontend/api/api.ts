import axios from 'axios';

import { env } from '../env';

const apiUrl = env.apiUrl;

const api = axios.create({
  baseURL: apiUrl,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.response.use(
  response => {
    console.log(
      `API RESPONSE:\n` + `URL: ${response.config.url}\n` + `Method: ${response.config.method}\n`,
      `Status: ${response.status}\n`,
      // `Data: ${JSON.stringify(response.data)}`,
    );
    return response;
  },
  error => {
    console.log(
      `API ERROR:\n` +
        `URL: ${error.config.url}\n` +
        `Method: ${error.config.method}\n` +
        `Status Code: ${error?.response.status?.toString() || 'No status'}` +
        `Message: ${error.message}\n` +
        `Error: ${error.message}\n` +
        `Data: ${JSON.stringify(error?.response?.data) || error?.response?.data?.message || 'No data'}\n`,
    );
    return Promise.reject(error);
  },
);

export default api;
