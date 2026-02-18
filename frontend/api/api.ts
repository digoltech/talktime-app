import axios from 'axios';
import Constants from 'expo-constants';

const extra = Constants.expoConfig?.extra ?? Constants.manifest?.extra ?? {};

// const apiUrl = 'https://talktime-app-backend.onrender.com/api/v1/';or
const apiUrl = 'https://6c53-2a09-bac5-3c90-7eb-00-ca-1a2.ngrok-free.app/api/v1/';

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
