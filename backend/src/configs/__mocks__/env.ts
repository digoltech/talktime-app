export const envConfig = {
  PORT: 8000,
  DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
  ACCESS_SECRET_KEY: 'test-secret',
  REFRESH_SECRET_KEY: 'test-refresh',
  NODE_ENV: 'test',
  EMAIL_USERNAME: 'test@example.com',
  EMAIL_PASSWORD: 'password',
  EMAIL_HOST: 'smtp.example.com',
  EMAIL_PORT: 587,
  BILLING_API_URL: 'http://billing-api.test',
  BILLING_API_KEY: 'test-billing-key',
  CORS_ALLOWED_ORIGINS: '*',
};
