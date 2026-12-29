export {
  formatLakhs,
  initials,
  ink,
  line,
  mask,
  MoreCircleButton,
  MoreHeader,
  MoreMenuRow,
  MorePill,
  muted,
  rupees,
  soft,
} from '@/components/more/moreKit';

export const asList = (raw: any, keys: string[]): any[] => {
  if (Array.isArray(raw)) return raw;
  if (!raw || typeof raw !== 'object') return [];
  for (const k of keys) {
    if (Array.isArray(raw[k])) return raw[k];
  }
  if (raw.data && typeof raw.data === 'object') {
    if (Array.isArray(raw.data)) return raw.data;
    for (const k of [...keys, 'items']) {
      if (Array.isArray(raw.data[k])) return raw.data[k];
    }
  }
  return [];
};

export const STAGE_STEPS = [
  { key: 'NEW_LEAD', label: 'New' },
  { key: 'CONTACTED', label: 'Talked' },
  { key: 'INTERESTED', label: 'Interested' },
  { key: 'QUALIFIED', label: 'Ready' },
  { key: 'PROPOSAL_SENT', label: 'Offer' },
  { key: 'WON', label: 'Won' },
] as const;

export const stageShortLabel = (stage?: string | null) => {
  switch (String(stage || '').toUpperCase()) {
    case 'NEW_LEAD':
      return 'New';
    case 'CONTACTED':
      return 'Talked';
    case 'INTERESTED':
      return 'Interested';
    case 'QUALIFIED':
      return 'Ready';
    case 'PROPOSAL_SENT':
      return 'Offer';
    case 'WON':
      return 'Won';
    case 'LOST':
      return 'Lost';
    default:
      return stage ? stage.replaceAll('_', ' ') : 'New';
  }
};

export const sourceShortLabel = (source?: string | null) => {
  switch (String(source || '').toUpperCase()) {
    case 'WALK_IN_ENTRY':
      return 'Walk-in';
    case 'WHATSAPP_MESSAGE':
      return 'WhatsApp';
    case 'INSTAGRAM_DM':
      return 'Instagram';
    case 'PHONE_CALL':
      return 'Phone call';
    case 'REFERRAL':
      return 'Friend';
    case 'WEBSITE_FORM':
      return 'Website';
    case 'FACEBOOK_AD':
    case 'FACEBOOK_META_LEADS':
      return 'Facebook';
    case 'GOOGLE_LEADS':
      return 'Google';
    default:
      return source ? source.replaceAll('_', ' ') : 'Walk-in';
  }
};

export const timelineShortLabel = (timeline?: string | null) => {
  switch (String(timeline || '').toUpperCase()) {
    case 'IMMEDIATE':
      return 'Today';
    case 'WITHIN_7_DAYS':
      return 'This week';
    case 'WITHIN_30_DAYS':
      return 'This month';
    case 'WITHIN_90_DAYS':
      return 'Next 3 months';
    case 'EXPLORING':
      return 'Just looking';
    default:
      return 'Not set';
  }
};

export const recommendedActionLabel = (action?: string | null) => {
  switch (String(action || '').toUpperCase()) {
    case 'CALL_NOW':
      return 'Call now';
    case 'SEND_OFFER':
      return 'Send offer';
    case 'SCHEDULE_VISIT':
      return 'Book visit';
    case 'PRICE_DROP_ALERT':
      return 'Call now';
    case 'NURTURE':
      return 'Nurture';
    default:
      return 'Follow up';
  }
};

export const scoreTone = (score?: number | null) => {
  const n = Math.round(Number(score ?? 0));
  if (n >= 70) {
    return { bg: 'bg-[#FDECEC] dark:bg-red-950/50', label: `${n} Hot`, text: 'text-[#D93025]' };
  }
  if (n >= 45) {
    return { bg: 'bg-[#FDF3E3] dark:bg-amber-950/50', label: `${n} Warm`, text: 'text-[#B45309]' };
  }
  return { bg: 'bg-[#F1EFF8] dark:bg-gray-800', label: `${n} Cold`, text: 'text-[#6B6780] dark:text-gray-300' };
};

export const formatCompactBudget = (min?: number | null, max?: number | null) => {
  const fmt = (v: number) => {
    if (v >= 100000) return `${(v / 100000).toFixed(1).replace(/\.0$/, '')}L`;
    if (v >= 1000) return `${Math.round(v / 1000)}K`;
    return String(v);
  };
  if (min && max) return `₹${fmt(min)}–${fmt(max)}`;
  if (min) return `₹${fmt(min)}+`;
  if (max) return `Up to ₹${fmt(max)}`;
  return '';
};
