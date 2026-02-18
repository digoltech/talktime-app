// Mock database module
import { jest } from '@jest/globals';
import { PrismaClient } from '@prisma/client';
import { mockDeep, type DeepMockProxy } from 'jest-mock-extended';

export const prisma = mockDeep<PrismaClient>() as DeepMockProxy<PrismaClient>;
export const connectToDatabase = jest.fn();
export const disconnectFromDatabase = jest.fn();
