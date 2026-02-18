/* eslint-disable @typescript-eslint/no-explicit-any */


// Customer Controller Tests
import { describe, it, expect } from '@jest/globals';


import * as customerController from '../../src/controllers/customerController';
import { prismaMock } from '../setup';
import {
  createMockRequest,
  createMockResponse,
  sampleCustomer,
} from '../utils/testHelpers';

describe('CustomerController', () => {
  describe('createCustomer', () => {
    it('should create a customer and return 201', async () => {
      const req = createMockRequest({
        body: {
          name: 'New Customer',
          phoneNumber: '9876543210',
          email: 'new@example.com',
          address: '123 Street',
          pinCode: '123456',
          district: 'District',
          city: 'City',
          state: 'State',
          country: 'India',
        },
      });
      const res = createMockResponse();

      prismaMock.customer.create.mockResolvedValue(sampleCustomer() as any);

      await customerController.createCustomer(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Customer created successfully',
          customer: expect.any(Object),
        })
      );
    });

    it('should return 500 on database error', async () => {
      const req = createMockRequest({
        body: { name: 'Test', phoneNumber: '1234567890' },
      });
      const res = createMockResponse();

      prismaMock.customer.create.mockRejectedValue(new Error('DB Error'));

      await customerController.createCustomer(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('updateCustomer', () => {
    it('should update customer and return 200', async () => {
      const req = createMockRequest({
        params: { id: '1' },
        body: { name: 'Updated Name' },
      });
      const res = createMockResponse();

      prismaMock.customer.findUnique.mockResolvedValue(sampleCustomer() as any);
      prismaMock.customer.update.mockResolvedValue({
        ...sampleCustomer(),
        name: 'Updated Name',
      } as any);

      await customerController.updateCustomer(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Customer updated successfully' })
      );
    });

    it('should return 404 if customer not found', async () => {
      const req = createMockRequest({
        params: { id: '999' },
        body: { name: 'Test' },
      });
      const res = createMockResponse();

      prismaMock.customer.findUnique.mockResolvedValue(null);

      await customerController.updateCustomer(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('deleteCustomer', () => {
    it('should delete customer and return 200', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.customer.findUnique.mockResolvedValue({
        ...sampleCustomer(),
        sales: [],
        oldPhonesSold: [],
        leads: [],
      } as any);
      prismaMock.customer.delete.mockResolvedValue(sampleCustomer() as any);

      await customerController.deleteCustomer(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Customer deleted successfully' })
      );
    });

    it('should return 404 if customer not found', async () => {
      const req = createMockRequest({ params: { id: '999' } });
      const res = createMockResponse();

      prismaMock.customer.findUnique.mockResolvedValue(null);

      await customerController.deleteCustomer(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should return 400 if customer has associated records', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.customer.findUnique.mockResolvedValue({
        ...sampleCustomer(),
        sales: [{ id: 1 }],
        oldPhonesSold: [],
        leads: [],
      } as any);

      await customerController.deleteCustomer(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  describe('getCustomerById', () => {
    it('should return customer with 200', async () => {
      const req = createMockRequest({ params: { id: '1' } });
      const res = createMockResponse();

      prismaMock.customer.findUnique.mockResolvedValue(sampleCustomer() as any);

      await customerController.getCustomerById(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ customer: expect.any(Object) })
      );
    });

    it('should return 404 if customer not found', async () => {
      const req = createMockRequest({ params: { id: '999' } });
      const res = createMockResponse();

      prismaMock.customer.findUnique.mockResolvedValue(null);

      await customerController.getCustomerById(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('getCustomers', () => {
    it('should return paginated customers list', async () => {
      const req = createMockRequest({
        query: { page: '1', limit: '15' },
      });
      const res = createMockResponse();

      prismaMock.customer.findMany.mockResolvedValue([sampleCustomer()] as any);
      prismaMock.customer.count.mockResolvedValue(1);

      await customerController.getCustomers(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          customers: expect.any(Array),
          total: 1,
        })
      );
    });

    it('should return 404 if no customers found', async () => {
      const req = createMockRequest({ query: {} });
      const res = createMockResponse();

      prismaMock.customer.findMany.mockResolvedValue([]);
      prismaMock.customer.count.mockResolvedValue(0);

      await customerController.getCustomers(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('should filter customers by search term', async () => {
      const req = createMockRequest({
        query: { search: 'Test' },
      });
      const res = createMockResponse();

      prismaMock.customer.findMany.mockResolvedValue([sampleCustomer()] as any);
      prismaMock.customer.count.mockResolvedValue(1);

      await customerController.getCustomers(req as any, res as any);

      expect(res.status).toHaveBeenCalledWith(200);
    });
  });
});
