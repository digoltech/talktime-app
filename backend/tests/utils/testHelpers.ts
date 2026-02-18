import { jest } from '@jest/globals';
// Test helper utilities
/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Create a mock Express Request object
 */
export const createMockRequest = (overrides: Record<string, any> = {}): any => ({
  body: {},
  params: {},
  query: {},
  headers: {},
  user: undefined,
  ...overrides,
});

/**
 * Create a mock Express Response object with spy functions
 */
export const createMockResponse = (): any => {
  const res: any = {
    _status: 200,
    _json: null,
    headersSent: false,
    status: jest.fn(function (this: any, code: number) {
      this._status = code;
      return this;
    }),
    json: jest.fn(function (this: any, data: unknown) {
      this._json = data;
      return this;
    }),
    send: jest.fn(function (this: any, data: unknown) {
      this._json = data;
      this.headersSent = true;
      return this;
    }),
  };
  return res;
};

/**
 * Create a mock authenticated request with user context
 */
export const createAuthenticatedRequest = (
  userId = 1,
  role = 'ADMIN',
  storeId: number | null = 1,
  overrides: Record<string, any> = {}
): any => ({
  ...createMockRequest(overrides),
  user: { id: userId, role, storeId },
});

// Sample test data factories
export const sampleUser = (overrides = {}) => ({
  id: 1,
  name: 'Test User',
  email: 'test@example.com',
  phone: '1234567890',
  role: 'ADMIN',
  storeId: 1,
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

export const sampleCustomer = (overrides = {}) => ({
  id: 1,
  name: 'Test Customer',
  phoneNumber: '9876543210',
  email: 'customer@example.com',
  address: '123 Test Street',
  pinCode: '123456',
  district: 'Test District',
  city: 'Test City',
  state: 'Test State',
  country: 'India',
  role: 'CUSTOMER',
  tags: [],
  lastInteraction: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

export const sampleStore = (overrides = {}) => ({
  id: 1,
  name: 'Test Store',
  address: '456 Store Lane',
  city: 'Test City',
  state: 'Test State',
  pinCode: '654321',
  phone: '1122334455',
  whatsappPhoneNumberId: null,
  whatsappBusinessAccId: null,
  whatsappAccessToken: null,
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

export const sampleCampaign = (overrides = {}) => ({
  id: 1,
  title: 'Test Campaign',
  message: 'Test message content',
  offerLink: 'https://example.com/offer',
  mediaUrl: null,
  mediaType: null,
  channel: 'WHATSAPP',
  status: 'DRAFT',
  whatsappTemplateName: 'test_template',
  createdById: 1,
  storeId: 1,
  sentToCount: 0,
  failedCount: 0,
  deliveredCount: 0,
  readCount: 0,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

export const sampleActivity = (overrides = {}) => ({
  id: 1,
  customerId: 1,
  activityType: 'PURCHASE',
  entity: 'Sale',
  entityId: 1,
  description: 'Test activity description',
  createdAt: new Date(),
  ...overrides,
});

export const sampleNotification = (overrides = {}) => ({
  id: 1,
  userId: 1,
  title: 'Test Notification',
  message: 'Test notification message',
  type: 'INFO',
  isRead: false,
  createdAt: new Date(),
  ...overrides,
});

// WhatsApp CRM sample data
export const sampleTemplate = (overrides = {}) => ({
  id: 1,
  name: 'test_template',
  displayName: 'Test Template',
  type: 'WHATSAPP',
  category: 'MARKETING',
  language: 'en',
  headerType: null,
  headerContent: null,
  bodyContent: 'Hello {{customer_name}}, check out our offer!',
  footerContent: null,
  variables: ['customer_name'],
  sampleValues: { customer_name: 'John' },
  buttons: null,
  mediaUrl: null,
  mediaType: null,
  storeId: 1,
  createdById: 1,
  whatsappTemplateName: 'test_template',
  whatsappStatus: 'DRAFT',
  whatsappTemplateId: null,
  rejectionReason: null,
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  _count: { campaigns: 0 },
  ...overrides,
});

export const sampleWhatsAppMessageLog = (overrides = {}) => ({
  id: 1,
  campaignId: 1,
  customerId: 1,
  storeId: 1,
  phoneNumber: '919876543210',
  templateName: 'test_template',
  messageContent: '{"bodyParams": ["John"]}',
  mediaUrl: null,
  messageId: 'wamid.xxxxx',
  status: 'PENDING',
  deliveryDetails: null,
  sentAt: null,
  deliveredAt: null,
  readAt: null,
  failedAt: null,
  failureReason: null,
  retryCount: 0,
  lastRetryAt: null,
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

export const sampleCampaignRecipient = (overrides = {}) => ({
  id: 1,
  campaignId: 1,
  customerId: 1,
  storeId: 1,
  status: 'PENDING',
  whatsappMessageId: null,
  deliveryStatus: 'PENDING',
  deliveredAt: null,
  readAt: null,
  failureReason: null,
  sentAt: null,
  isActive: true,
  createdAt: new Date(),
  ...overrides,
});

export const sampleWebhookEvent = () => ({
  object: 'whatsapp_business_account',
  entry: [
    {
      id: '123456789',
      changes: [
        {
          value: {
            messaging_product: 'whatsapp',
            metadata: {
              display_phone_number: '15550000000',
              phone_number_id: '123456',
            },
            statuses: [
              {
                id: 'wamid.xxxxx',
                status: 'delivered',
                timestamp: Math.floor(Date.now() / 1000).toString(),
                recipient_id: '919876543210',
              },
            ],
          },
          field: 'messages',
        },
      ],
    },
  ],
});
