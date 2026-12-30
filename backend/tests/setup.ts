// Mock Prisma Client for testing
import { beforeEach, jest } from '@jest/globals';
import { mockReset } from 'jest-mock-extended';

import { prisma } from '../src/configs/__mocks__/database';
import { clearRecordedTraces } from '../src/observability/tracer';
import { resetAllCircuitBreakers } from '../src/utils/circuitBreaker';

// Export the mock so it can be used in tests
export const prismaMock = prisma;

// Reset mocks before each test
beforeEach(() => {
  mockReset(prismaMock);
  resetAllCircuitBreakers();
  clearRecordedTraces();
});

// Global test timeout
jest.setTimeout(10000);

// Mock environment variables
process.env.BILLING_API_URL = 'http://test-billing-api.com';
process.env.ACCESS_SECRET_KEY = 'test-secret-key';
process.env.REFRESH_SECRET_KEY = 'test-refresh-key';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
process.env.EMAIL_USERNAME = 'test@test.com';
process.env.EMAIL_PASSWORD = 'password';
process.env.EMAIL_HOST = 'smtp.test.com';
process.env.EMAIL_PORT = '587';
process.env.BILLING_API_KEY = 'test-billing-key';
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-supabase-service-role-key-0123456789';

export default prismaMock;
