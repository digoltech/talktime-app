import { TaskPriority } from '@prisma/client';

import { prisma } from '../src/configs/database';
import { logActivity, getAuditLogs } from '../src/services/auditService';

async function verifyAuditSystem() {
    console.log('--- Verifying Audit System ---');

    console.log('1. Test logActivity (Manual Entry)');
    await logActivity({
        action: 'TEST_ACTION',
        entity: 'TestEntity',
        entityId: 999,
        userId: 1, // Assuming admin/employee exists
        storeId: 1, // Assuming store exists
        priority: TaskPriority.LOW,
        details: { test: true, message: 'This is a test log' },
        ipAddress: '127.0.0.1'
    });
    console.log('   Log created (presumably).');

    console.log('2. Test getAuditLogs (Service Level)');
    const logs = await getAuditLogs({
        action: 'TEST_ACTION',
        limit: 1
    });

    if (logs.total > 0 && logs.logs[0].action === 'TEST_ACTION') {
        console.log('   ✅ Log retrieval successful.');
        console.log('   Log Details:', JSON.stringify(logs.logs[0], null, 2));
    } else {
        console.error('   ❌ Log retrieval failed or log not found via service.');
    }

    // Checking Database directly for recent logs
    console.log('3. Checking specific integration logs (Latest 5)');
    const recentLogs = await prisma.auditLog.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' }
    });
    
    recentLogs.forEach(log => {
        console.log(`   [${log.createdAt.toISOString()}] ${log.action} - Entity: ${log.entity} (Priority: ${log.priority})`);
    });

    console.log('--- Verification Complete ---');
}

verifyAuditSystem()
    .catch(console.error)
    .finally(async () => {
        await prisma.$disconnect();
    });
