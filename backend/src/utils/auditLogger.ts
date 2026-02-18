import { prisma } from './prisma';

interface AuditLogParams {
  action: string;
  entity: string;
  entityId: number;
  userId: number;
  details: string;
  ipAddress: string;
}

export async function logAudit({
  action,
  entity,
  entityId,
  userId,
  details,
  ipAddress,
}: AuditLogParams) {
  try {
    await prisma.auditLog.create({
      data: {
        action,
        entity,
        entityId,
        userId,
        details,
        ipAddress,
      },
    });
  } catch (error) {
    console.error('Audit log failed:', error);
  }
}
