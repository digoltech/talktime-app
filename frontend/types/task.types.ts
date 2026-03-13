export type TaskStatus = 'PENDING' | 'IN_PROGRESS' | 'RESOLVED' | 'REJECTED';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export type AdminTask = {
  id: number;
  title: string;
  description?: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  createdById: number;
  assignedToId?: number | null;
  storeId?: number | null;
  relatedEntity?: string | null;
  relatedId?: number | null;
  dueDate?: string | null;
  resolvedAt?: string | null;
  adminComment?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy?: {
    id: number;
    name: string;
    role?: string;
  };
  assignedTo?: {
    id: number;
    name: string;
    role?: string;
  } | null;
};

export type UpdateAdminTaskInput = {
  status: TaskStatus;
  adminComment?: string;
};

export type AdminTaskBoardResponse = {
  lanes: {
    blocked: AdminTask[];
    dueToday: AdminTask[];
    inProgress: AdminTask[];
    overdue: AdminTask[];
    pending: AdminTask[];
    resolved: AdminTask[];
  };
  metrics: {
    averageResolutionHours: number;
    dueToday: number;
    inProgress: number;
    overdue: number;
    pending: number;
    rejected: number;
    resolved: number;
    slaBreached: number;
    total: number;
  };
};
