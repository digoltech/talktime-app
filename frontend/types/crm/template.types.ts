export type TemplateStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';
export type TemplateCategory = 'MARKETING' | 'UTILITY' | 'AUTHENTICATION';

export type MessageTemplate = {
  id: number;
  name: string;
  displayName: string;
  type: 'WHATSAPP' | 'EMAIL' | 'PUSH' | 'SMS' | string;
  category: TemplateCategory | string;
  language: string;
  headerType?: 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT' | string | null;
  headerContent?: string | null;
  whatsappStatus: TemplateStatus | string;
  whatsappTemplateName?: string | null;
  isActive: boolean;
  storeId?: number | null;
  bodyContent?: string;
  footerContent?: string | null;
  buttons?: { phone?: string; text: string; type: string; url?: string }[] | null;
  sampleValues?: Record<string, string> | null;
  variables?: string[];
  mediaUrl?: string | null;
  mediaType?: 'image' | 'video' | 'document' | string | null;
  createdAt: string;
  updatedAt: string;
  _count?: { campaigns: number };
};

export type CreateTemplateInput = {
  name: string;
  displayName: string;
  type?: 'WHATSAPP' | 'EMAIL' | 'PUSH' | 'SMS';
  category?: TemplateCategory;
  language?: string;
  headerType?: 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT';
  headerContent?: string;
  bodyContent: string;
  footerContent?: string;
  variables?: string[];
  sampleValues?: Record<string, string>;
  buttons?: { type: 'URL' | 'PHONE' | 'QUICK_REPLY'; text: string; url?: string; phone?: string }[];
  mediaUrl?: string;
  mediaType?: 'image' | 'video' | 'document';
};
