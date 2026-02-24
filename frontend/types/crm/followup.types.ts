export type FollowUpStatus = 'PENDING' | 'COMPLETED' | 'MISSED' | 'RESOLVED' | string;

export type FollowUp = {
  id: number;
  customerId: number;
  leadId?: number | null;
  createdById: number;
  assignedToId?: number | null;
  followUpDate: string;
  status: FollowUpStatus;
  note?: string | null;
  type?: string | null;
  storeId: number;
  createdAt: string;
  updatedAt: string;
  customer?: { id: number; name: string; phoneNumber: string };
  lead?: { id: number; status?: string } | null;
  assignedTo?: { id: number; name: string } | null;
};

export type CreateFollowUpInput = {
  customerId: number;
  leadId?: number;
  assignedToId?: number;
  followUpDate: string;
  note?: string;
  type?: string;
};

export type FollowUpSummary = {
  pending: number;
  missed: number;
  completed: number;
  total: number;
};
