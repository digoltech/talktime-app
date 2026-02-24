export type InAppNotification = {
  id: number;
  userId: number;
  title: string;
  message: string;
  type: string;
  entity?: string | null;
  entityId?: number | null;
  read: boolean;
  readAt?: string | null;
  createdAt: string;
};
