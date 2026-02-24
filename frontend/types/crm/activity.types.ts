export type Activity = {
  id: number;
  customerId: number;
  activityType: string;
  entity?: string | null;
  entityId?: number | null;
  description?: string | null;
  createdAt: string;
  customer?: { id: number; name: string; phoneNumber: string };
};
