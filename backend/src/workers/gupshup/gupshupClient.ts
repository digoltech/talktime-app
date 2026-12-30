/**
 * GupShup WhatsApp Client
 * Handles communication with GupShup API
 */

import { getCircuitBreaker } from '../../utils/circuitBreaker';

import { GupShupConfig, GupShupSendResult } from './gupshupTypes';

const gupshupBreaker = getCircuitBreaker('gupshup-whatsapp', {
  callTimeoutMs: 10_000,
  failureThreshold: 3,
  resetTimeoutMs: 30_000,
});

export class GupShupClient {
  private readonly baseUrl: string;
  private readonly config: GupShupConfig;

  constructor(config: GupShupConfig) {
    this.config = config;
    this.baseUrl = 'https://api.gupshup.io/wa/api/v1';
  }

  /**
   * Format phone number
   * GupShup typically expects straight numbers, country code included
   */
  private formatPhoneNumber(phone: string): string {
    let cleaned = phone.replace(/\D/g, '');
    // Ensure India country code if missing
    if (cleaned.length === 10) {
      cleaned = '91' + cleaned;
    } else if (cleaned.startsWith('0')) {
      cleaned = '91' + cleaned.substring(1);
    }
    return cleaned;
  }

  /**
   * Send a template message
   * Note: The 'params' handling here depends on how the DB stores them.
   * Meta stores them as complex JSON. We need to convert that to what GupShup expects.
   * GupShup usually expects a JSON array of variables for the template.
   */
  async sendTemplate(
    to: string,
    templateId: string,
    params: string[], // Array of string values for placeholders
    mediaUrl?: string,
    mediaType?: 'image' | 'video' | 'document'
  ): Promise<GupShupSendResult> {
    if (!this.config.apiKey?.trim() || !this.config.sourceNumber?.trim()) {
      return {
        success: false,
        error: 'WhatsApp (GupShup) is not connected: missing API key or source number',
      };
    }
    const formattedPhone = this.formatPhoneNumber(to);

    // Construct the message body for GupShup
    // GupShup Template Format:
    // source=...&destination=...&template={"id":"...","params":["val1","val2"]}

    const templateData = {
      id: templateId,
      params: params,
    };

    const formData = new URLSearchParams();
    formData.append('channel', 'whatsapp');
    formData.append('source', this.config.sourceNumber);
    formData.append('destination', formattedPhone);
    formData.append('template', JSON.stringify(templateData));

    if (mediaUrl && mediaType) {
      // GupShup might handle media templates differently, often by attaching media link
      // For now fundamental support: if it's a media template, GupShup often expects the media handle or url as a param
      // This implementation assumes standard text-based params or that media is part of the template definition
      // If the template expects an image as the Header, it usually comes as the first param or specific field
      // Simple fallback: Append mediaUrl to params if it seems relevant, or rely on template design
      // NOTE: Robust media support on GupShup often involves a different endpoint or param structure
    }

    try {
      const response = await gupshupBreaker.execute(() =>
        fetch(`${this.baseUrl}/template/msg`, {
          method: 'POST',
          headers: {
            'Cache-Control': 'no-cache',
            'Content-Type': 'application/x-www-form-urlencoded',
            apikey: this.config.apiKey,
          },
          body: formData,
        })
      );

      if (response.ok) {
        const data = await response.json();
        // GupShup success response: { "status": "submitted", "messageId": "..." }
        return {
          success: true,
          messageId: data.messageId,
          timestamp: new Date(),
        };
      } else {
        const errorText = await response.text();
        return {
          success: false,
          error: `GupShup Error: ${response.status} - ${errorText}`,
        };
      }
    } catch (err) {
      return {
        success: false,
        error: `WhatsApp (GupShup) is not connected: ${(err as Error).message}`,
      };
    }
  }

  /**
   * Send a session/text message
   */
  async sendText(to: string, message: string): Promise<GupShupSendResult> {
    if (!this.config.apiKey?.trim() || !this.config.sourceNumber?.trim()) {
      return {
        success: false,
        error: 'WhatsApp (GupShup) is not connected: missing API key or source number',
      };
    }
    const formattedPhone = this.formatPhoneNumber(to);

    const formData = new URLSearchParams();
    formData.append('channel', 'whatsapp');
    formData.append('source', this.config.sourceNumber);
    formData.append('destination', formattedPhone);

    // GupShup Text Format:
    // message={"type":"text","text":"..."}
    const messageData = {
      type: 'text',
      text: message,
    };
    formData.append('message', JSON.stringify(messageData));

    try {
      const response = await fetch(`${this.baseUrl}/msg`, {
        method: 'POST',
        headers: {
          'Cache-Control': 'no-cache',
          'Content-Type': 'application/x-www-form-urlencoded',
          apikey: this.config.apiKey,
        },
        body: formData,
      });

      if (response.ok) {
        const data = await response.json();
        return {
          success: true,
          messageId: data.messageId,
          timestamp: new Date(),
        };
      } else {
        const errorText = await response.text();
        return {
          success: false,
          error: `GupShup Error: ${response.status} - ${errorText}`,
        };
      }
    } catch (err) {
      return {
        success: false,
        error: `WhatsApp (GupShup) is not connected: ${(err as Error).message}`,
      };
    }
  }
}

export function createGupShupClient(config: GupShupConfig): GupShupClient {
  return new GupShupClient(config);
}
