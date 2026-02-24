import type { RequestOptions } from '@/services/core/types';
import type { CampaignFilter } from '@/types/crm/campaign.types';

import { createCrudService } from '@/services/core/request';

const crud = createCrudService('Offer notification request failed');

type OfferPayload = {
  offerTitle: string;
  offerDescription: string;
  offerLink?: string;
  mediaUrl?: string;
  templateName: string;
  customerFilter?: CampaignFilter;
  storeId?: number;
};

const offerNotificationsService = {
  ...crud,
  schedule: <TResponse = any>(payload: OfferPayload & { scheduledAt: string }, options?: RequestOptions) =>
    crud.post<TResponse>('/offer-notifications/schedule', payload, undefined, {
      ...(options || {}),
      context: { action: 'Schedule offer notification failed', endpoint: '/offer-notifications/schedule' },
    }),
  send: <TResponse = any>(payload: OfferPayload, options?: RequestOptions) =>
    crud.post<TResponse>('/offer-notifications/send', payload, undefined, {
      ...(options || {}),
      context: { action: 'Send offer notification failed', endpoint: '/offer-notifications/send' },
    }),
};

export default offerNotificationsService;
