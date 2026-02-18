import { describe, it, expect, jest, beforeEach } from '@jest/globals';

import { GupShupClient } from '../../src/workers/gupshup/gupshupClient.js';
import { GupShupConfig } from '../../src/workers/gupshup/gupshupTypes.js';

// Mock global fetch
global.fetch = jest.fn() as unknown as jest.Mock;

describe('GupShupClient', () => {
  const mockConfig: GupShupConfig = {
    storeId: 1,
    apiKey: 'test-api-key',
    sourceNumber: '919876543210',
    appName: 'TestApp',
  };

  let client: GupShupClient;

  beforeEach(() => {
    client = new GupShupClient(mockConfig);
    (global.fetch as jest.Mock).mockClear();
  });

  it('should format Indian numbers correctly', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'submitted', messageId: 'msg-123' }),
    });

    await client.sendTemplate('9876543210', 'test_template', []);

    // Check that destination param in formData is formatted
    const callArgs = (global.fetch as jest.Mock).mock.calls[0];
    const formData = callArgs[1].body as URLSearchParams;
    expect(formData.get('destination')).toBe('919876543210');
  });

  it('should send template message successfully', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'submitted', messageId: 'msg-123' }),
    });

    const result = await client.sendTemplate('919876543210', 'welcome_msg', ['John']);

    expect(result.success).toBe(true);
    expect(result.messageId).toBe('msg-123');
  });

  it('should handle API errors', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => 'Unauthorized',
    });

    const result = await client.sendTemplate('919876543210', 'test', []);

    expect(result.success).toBe(false);
    expect(result.error).toContain('GupShup Error: 401 - Unauthorized');
  });
});
