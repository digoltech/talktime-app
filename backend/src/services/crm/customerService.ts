import { prisma } from '../../configs/database';

interface UpsertCustomerInput {
  name: string;
  phoneNumber: string;
  email?: string;
  address?: string;
  city?: string;
  pinCode?: string;
  state?: string;
}

export const customerService = {
  async upsertByPhone(input: UpsertCustomerInput) {
    return prisma.customer.upsert({
      where: { phoneNumber: input.phoneNumber },
      update: {
        name: input.name,
        email: input.email,
        address: input.address,
        city: input.city,
        pinCode: input.pinCode,
        state: input.state,
        lastInteraction: new Date(),
      },
      create: {
        name: input.name,
        phoneNumber: input.phoneNumber,
        email: input.email,
        address: input.address,
        city: input.city,
        pinCode: input.pinCode,
        state: input.state,
      },
    });
  },

  async getById(id: number) {
    return prisma.customer.findUnique({
      where: { id },
    });
  },

  async getByPhone(phoneNumber: string) {
    return prisma.customer.findUnique({
      where: { phoneNumber },
    });
  },
};
