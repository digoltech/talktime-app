/**
 * WhatsApp Cloud API Client
 * Handles communication with Meta's WhatsApp Cloud API
 */

import { getStoreRateLimiter } from './rateLimiter';
import type {
  StoreWhatsAppConfig,
  WhatsAppSendResult,
  TemplateParams,
  MetaSendMessageResponse,
  MetaErrorResponse,
  WhatsAppError,
} from './whatsappTypes';

export class WhatsAppClient {
  private readonly apiVersion: string;
  private readonly baseUrl: string;
  private readonly config: StoreWhatsAppConfig;

  constructor(config: StoreWhatsAppConfig) {
    this.config = config;
    this.apiVersion = process.env.WHATSAPP_API_VERSION || 'v18.0';
    this.baseUrl = 'https://graph.facebook.com';
  }

  /**
   * Format phone number to E.164 format
   * WhatsApp requires phone numbers without + prefix
   */
  private formatPhoneNumber(phone: string): string {
    // Remove all non-numeric characters
    let cleaned = phone.replace(/\D/g, '');

    // If starts with 0, assume it's an Indian number
    if (cleaned.startsWith('0')) {
      cleaned = '91' + cleaned.substring(1);
    }

    // If doesn't have country code, assume India (91)
    if (cleaned.length === 10) {
      cleaned = '91' + cleaned;
    }

    return cleaned;
  }

  /**
   * Send a template message
   */
  async sendTemplate(
    to: string,
    templateName: string,
    params: TemplateParams,
    language = 'en',
    mediaUrl?: string,
    mediaType?: 'image' | 'video' | 'document'
  ): Promise<WhatsAppSendResult> {
    // Acquire rate limit token
    const rateLimiter = getStoreRateLimiter(this.config.storeId);
    await rateLimiter.acquire();

    const formattedPhone = this.formatPhoneNumber(to);
    const url = `${this.baseUrl}/${this.apiVersion}/${this.config.phoneNumberId}/messages`;

    // Build template components
    const components: Record<string, unknown>[] = [];

    // Header component (if media or header params exist)
    if (mediaUrl && mediaType) {
      components.push({
        type: 'header',
        parameters: [
          {
            type: mediaType,
            [mediaType]: {
              link: mediaUrl,
            },
          },
        ],
      });
    } else if (params.headerParams && params.headerParams.length > 0) {
      components.push({
        type: 'header',
        parameters: params.headerParams.map((value) => ({
          type: 'text',
          text: value,
        })),
      });
    }

    // Body component
    if (params.bodyParams && params.bodyParams.length > 0) {
      components.push({
        type: 'body',
        parameters: params.bodyParams.map((value) => ({
          type: 'text',
          text: value,
        })),
      });
    }

    // Button components
    if (params.buttonParams && params.buttonParams.length > 0) {
      for (const button of params.buttonParams) {
        components.push({
          type: 'button',
          sub_type: button.type,
          index: button.index.toString(),
          parameters: button.value
            ? [
                {
                  type: 'text',
                  text: button.value,
                },
              ]
            : [],
        });
      }
    }

    const payload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: formattedPhone,
      type: 'template',
      template: {
        name: templateName,
        language: {
          code: language,
        },
        components: components.length > 0 ? components : undefined,
      },
    };

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.config.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        const data = (await response.json()) as MetaSendMessageResponse;
        return {
          success: true,
          messageId: data.messages[0]?.id,
          timestamp: new Date(),
        };
      } else {
        const errorData = (await response.json()) as MetaErrorResponse;
        const error = this.parseError(errorData);
        return {
          success: false,
          error,
          timestamp: new Date(),
        };
      }
    } catch (err) {
      return {
        success: false,
        error: {
          code: 0,
          message: (err as Error).message,
          isRecoverable: true,
        },
        timestamp: new Date(),
      };
    }
  }

  /**
   * Send a text message (only works within 24-hour window)
   */
  async sendText(to: string, message: string): Promise<WhatsAppSendResult> {
    const rateLimiter = getStoreRateLimiter(this.config.storeId);
    await rateLimiter.acquire();

    const formattedPhone = this.formatPhoneNumber(to);
    const url = `${this.baseUrl}/${this.apiVersion}/${this.config.phoneNumberId}/messages`;

    const payload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: formattedPhone,
      type: 'text',
      text: {
        preview_url: true,
        body: message,
      },
    };

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.config.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        const data = (await response.json()) as MetaSendMessageResponse;
        return {
          success: true,
          messageId: data.messages[0]?.id,
          timestamp: new Date(),
        };
      } else {
        const errorData = (await response.json()) as MetaErrorResponse;
        const error = this.parseError(errorData);
        return {
          success: false,
          error,
          timestamp: new Date(),
        };
      }
    } catch (err) {
      return {
        success: false,
        error: {
          code: 0,
          message: (err as Error).message,
          isRecoverable: true,
        },
        timestamp: new Date(),
      };
    }
  }

  /**
   * Get phone number details (for testing connection)
   */
  async getPhoneNumberDetails(): Promise<{
    success: boolean;
    data?: Record<string, unknown>;
    error?: WhatsAppError;
  }> {
    const url = `${this.baseUrl}/${this.apiVersion}/${this.config.phoneNumberId}`;

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${this.config.accessToken}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        return {
          success: true,
          data,
        };
      } else {
        const errorData = (await response.json()) as MetaErrorResponse;
        return {
          success: false,
          error: this.parseError(errorData),
        };
      }
    } catch (err) {
      return {
        success: false,
        error: {
          code: 0,
          message: (err as Error).message,
          isRecoverable: true,
        },
      };
    }
  }

  /**
   * Parse Meta API error response
   */
  private parseError(errorData: MetaErrorResponse): WhatsAppError {
    const error = errorData.error;

    // Determine if error is recoverable (can retry)
    const recoverableErrorCodes = [
      1, // Unknown API service error
      2, // Service temporarily unavailable
      4, // Too many calls
      17, // Too many calls
      341, // Application limit reached
      368, // Temporarily blocked
      (-1), // Network errors
    ];

    return {
      code: error.code,
      title: error.type,
      message: error.message,
      details: error.error_data?.details,
      isRecoverable: recoverableErrorCodes.includes(error.code),
    };
  }
}

/**
 * Create a WhatsApp client for a store
 */
export function createWhatsAppClient(config: StoreWhatsAppConfig): WhatsAppClient {
  return new WhatsAppClient(config);
}
