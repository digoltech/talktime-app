/**
 * GupShup Worker Type Definitions
 */

export interface GupShupConfig {
  storeId: number;
  apiKey: string; // Maps to whatsappAccessToken
  sourceNumber: string; // Maps to whatsappPhoneNumberId
  appName?: string; // Maps to whatsappBusinessAccId (optional)
}

export interface GupShupSendResult {
  success: boolean;
  messageId?: string;
  error?: string;
  timestamp?: Date;
}

export interface GupShupTemplateParams {
  type: string;
  text?: string;
  image?: { link: string };
  video?: { link: string };
  document?: { link: string; filename: string };
}

// Re-using the QueuedMessage interface as it maps to the DB
export interface QueuedMessage {
  logId: number;
  campaignId?: number;
  customerId: number;
  storeId: number;
  phoneNumber: string;
  templateName: string;
  messageContent?: string;
  mediaUrl?: string;
  retryCount: number;
  createdAt: Date;
}

export interface BatchSendResult {
  total: number;
  sent: number;
  failed: number;
  errors: {
    logId: number;
    error: unknown;
  }[];
}

// Webhook Types

export interface GupShupWebhookEvent {
  externalId: string; // Message ID (GupShup's ID)
  status: 'SENT' | 'DELIVERED' | 'READ' | 'FAILED' | 'ENQUEUED';
  cause?: string; // Error reason
  timestamp: number; // Unix timestamp
  destPhone: string;
}

export interface GupShupIncomingMessage {
    type: 'text' | 'image' | 'video' | 'audio' | 'file' | 'location';
    text?: string; // Content of text message
    payload?: unknown; // Content of media message
    sender: {
        phone: string;
        name: string;
    };
    timestamp: number;
    messageId: string;
}
