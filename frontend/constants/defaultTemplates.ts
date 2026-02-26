import type { CreateTemplateInput } from '@/types/crm/template.types';

export const DEFAULT_WHATSAPP_TEMPLATES: CreateTemplateInput[] = [
  {
    name: 'welcome_new_customer',
    displayName: 'Welcome New Customer',
    type: 'WHATSAPP',
    category: 'MARKETING',
    bodyContent: 'Hi {{1}}, welcome to TalkTime. We are here to help you with the best phone deals.',
  },
  {
    name: 'offer_price_drop_alert',
    displayName: 'Offer Price Drop Alert',
    type: 'WHATSAPP',
    category: 'MARKETING',
    bodyContent: 'Hi {{1}}, great news! Price dropped for {{2}}. Visit store today for best value.',
  },
  {
    name: 'lead_followup_reminder',
    displayName: 'Lead Follow-up Reminder',
    type: 'WHATSAPP',
    category: 'UTILITY',
    bodyContent: 'Hi {{1}}, this is a quick follow-up for your interest in {{2}}. Reply to continue.',
  },
  {
    name: 'order_ready_for_pickup',
    displayName: 'Order Ready for Pickup',
    type: 'WHATSAPP',
    category: 'UTILITY',
    bodyContent: 'Hi {{1}}, your order for {{2}} is ready for pickup at {{3}}. See you soon.',
  },
  {
    name: 'exchange_bonus_invite',
    displayName: 'Exchange Bonus Invite',
    type: 'WHATSAPP',
    category: 'MARKETING',
    bodyContent: 'Hi {{1}}, upgrade now with special exchange bonus on selected phones this week.',
  },
];
