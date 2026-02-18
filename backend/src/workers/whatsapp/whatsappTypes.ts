/**
 * WhatsApp Worker Type Definitions
 */

export interface WhatsAppMessage {
  recipientId: number; // CampaignRecipient ID or WhatsAppMessageLog ID
  phoneNumber: string; // Customer phone number (E.164 format)
  storeId: number; // Store ID for credentials lookup
  templateName: string; // Meta-approved template name
  templateParams: TemplateParams;
  language?: string; // Template language code (default: 'en')
  mediaUrl?: string; // Optional media attachment
  mediaType?: 'image' | 'video' | 'document';
}

export interface TemplateParams {
  headerParams?: string[]; // Parameters for header (if any)
  bodyParams: string[]; // Parameters for body
  buttonParams?: ButtonParam[]; // Parameters for buttons (if any)
}

export interface ButtonParam {
  type: 'url' | 'quick_reply';
  index: number;
  value?: string; // For dynamic URL buttons
}

export interface WhatsAppSendResult {
  success: boolean;
  messageId?: string; // Meta's wamid (WhatsApp message ID)
  error?: WhatsAppError;
  timestamp?: Date;
}

export interface WhatsAppError {
  code: number;
  title?: string;
  message: string;
  details?: string;
  isRecoverable: boolean;
}

export interface StoreWhatsAppConfig {
  storeId: number;
  storeName: string;
  phoneNumberId: string; // Meta phone number ID
  businessAccountId: string; // Meta business account ID
  accessToken: string; // Decrypted access token
}

export interface WhatsAppWebhookEvent {
  object: string;
  entry: WebhookEntry[];
}

export interface WebhookEntry {
  id: string;
  changes: WebhookChange[];
}

export interface WebhookChange {
  value: {
    messaging_product: string;
    metadata: {
      display_phone_number: string;
      phone_number_id: string;
    };
    statuses?: MessageStatus[];
    messages?: IncomingMessage[];
  };
  field: string;
}

export interface MessageStatus {
  id: string; // wamid
  status: 'sent' | 'delivered' | 'read' | 'failed';
  timestamp: string;
  recipient_id: string;
  conversation?: {
    id: string;
    origin: {
      type: string;
    };
    expiration_timestamp?: string;
  };
  pricing?: {
    billable: boolean;
    pricing_model: string;
    category: string;
  };
  errors?: {
    code: number;
    title: string;
    message: string;
    error_data?: {
      details: string;
    };
  }[];
}

export interface IncomingMessage {
  from: string;
  id: string;
  timestamp: string;
  type: string;
  text?: {
    body: string;
  };
}

// Rate limiter types
export interface RateLimiterConfig {
  maxTokens: number; // Maximum tokens (messages per second)
  refillRatePerSecond: number; // How many tokens to refill per second
}

// Meta API response types
export interface MetaSendMessageResponse {
  messaging_product: string;
  contacts: {
    input: string;
    wa_id: string;
  }[];
  messages: {
    id: string; // wamid
    message_status?: string;
  }[];
}

export interface MetaErrorResponse {
  error: {
    message: string;
    type: string;
    code: number;
    error_subcode?: number;
    error_data?: {
      messaging_product: string;
      details: string;
    };
    fbtrace_id: string;
  };
}

// Queue message type for WhatsAppMessageLog processing
export interface QueuedMessage {
  logId: number; // WhatsAppMessageLog ID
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

// Batch processing result
export interface BatchSendResult {
  total: number;
  sent: number;
  failed: number;
  errors: {
    logId: number;
    error: WhatsAppError;
  }[];
}
