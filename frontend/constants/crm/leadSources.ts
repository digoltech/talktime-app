import type { LeadSource } from '@/types/crm/lead.types';

export type LeadImportProvider = 'GENERIC' | 'GOOGLE_LEADS' | 'FACEBOOK_META_LEADS';

export const LEAD_SOURCE_OPTIONS: { label: string; value: LeadSource }[] = [
  { label: 'Website Form', value: 'WEBSITE_FORM' },
  { label: 'WhatsApp Message', value: 'WHATSAPP_MESSAGE' },
  { label: 'Instagram DM', value: 'INSTAGRAM_DM' },
  { label: 'Facebook Ad', value: 'FACEBOOK_AD' },
  { label: 'Google Leads', value: 'GOOGLE_LEADS' },
  { label: 'Facebook Meta Leads', value: 'FACEBOOK_META_LEADS' },
  { label: 'Phone Call', value: 'PHONE_CALL' },
  { label: 'Walk-in Entry', value: 'WALK_IN_ENTRY' },
  { label: 'Referral', value: 'REFERRAL' },
];

export const LEAD_SOURCE_VALUES = LEAD_SOURCE_OPTIONS.map(option => option.value);

export const LEAD_IMPORT_PROVIDER_OPTIONS: {
  description: string;
  label: string;
  value: LeadImportProvider;
}[] = [
  {
    label: 'Generic File',
    value: 'GENERIC',
    description: 'Use your current CSV, Excel, or JSON columns.',
  },
  {
    label: 'Google Leads',
    value: 'GOOGLE_LEADS',
    description: 'Maps common Google Ads lead export columns automatically.',
  },
  {
    label: 'Facebook Meta Leads',
    value: 'FACEBOOK_META_LEADS',
    description: 'Maps common Meta/Facebook lead export columns automatically.',
  },
];
