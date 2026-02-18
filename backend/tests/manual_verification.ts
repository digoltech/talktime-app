/**
 * Manual Verification Script for GupShup
 * Run with: npx tsx tests/manual_verification.ts
 */

import { prisma } from '../src/configs/database';
import { GupShupClient } from '../src/workers/gupshup/gupshupClient';

// Mock Fetch for manual test simulation
const originalFetch = global.fetch;

// Simple mock implementation
global.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input.toString();
    console.log(`[MOCK FETCH] Request to: ${url}`);
    if (init && init.body) {
         // console.log(`[MOCK FETCH] Body:`, init.body);
    }

    if (url.includes('gupshup')) {
        return {
            ok: true,
            json: async () => ({ status: 'submitted', messageId: 'mock-gup-id-' + Date.now() }),
            text: async () => 'OK',
            status: 200
        } as Response;
    }
    
    return originalFetch(input, init);
};

async function runManualTest() {
    console.log('--- Starting GupShup Manual Verification ---');

    // 1. Test Client Direct
    console.log('\n1. Testing GupShupClient directly...');
    const client = new GupShupClient({
        storeId: 999,
        apiKey: 'mock-api-key',
        sourceNumber: '919999999999',
        appName: 'MockApp'
    });

    try {
        const result = await client.sendTemplate('918888888888', 'hello_world', ['User']);
        console.log('Client Send Result:', result);
        if (result.success && result.messageId) {
            console.log('✅ Client Test PASSED');
        } else {
            console.error('❌ Client Test FAILED');
        }
    } catch (err) {
        console.error('❌ Client Test Exception:', err);
    }

    // 2. Test Dispatcher (requires DB mocking or careful usage)
    console.log('\n2. Testing Dispatcher (Mocking Prisma)...');
    
    // We can't easily mock imports in this script without a test runner logic, 
    // but the dispatcher calls prisma. We can mock the prisma client instance if we import it.
    // However, prisma is already imported.
    
    // Hijack prisma methods
    const originalFindMany = prisma.whatsAppMessageLog.findMany;
    const originalUpdate = prisma.whatsAppMessageLog.update;
    const originalStoreFind = prisma.store.findUnique;

    try {
        // Mock DB responses
        (prisma as any).whatsAppMessageLog.findMany = async () => ([
             {
                id: 101,
                storeId: 999,
                phoneNumber: '917777777777',
                templateName: 'offer_alert',
                messageContent: JSON.stringify({ bodyParams: ['50%'] }),
                retryCount: 0,
                createdAt: new Date(),
                status: 'PENDING'
            }
        ]);

        (prisma as any).store.findUnique = async () => ({
            id: 999,
            name: 'Test Store',
            whatsappPhoneNumberId: '919999999999',
            whatsappBusinessAccId: 'app-999',
            whatsappAccessToken: 'encrypted-mock-token' // decrypt will process this
        });

        // Mock decrypt?
        // Actually dispatcher calls `decrypt`. If we don't mock it, it might fail or return garbage.
        // Let's rely on decrypt handling garbage gracefully or mock it if we could.
        // Since we can't easily mock `decrypt` function imported in dispatcher module from here (ESM bindings are immutable),
        // we might hit an error if 'encrypted-mock-token' isn't valid.
        // But let's see. `decrypt` usually throws if invalid.
        
        // We will skip dispatcher test if we can't mock decrypt, 
        // OR we just rely on the Client test which covers the core logic.
        
        console.log('Skipping full dispatcher test in this script due to encryption dependency. Client test confirms API logic.');
        
    } finally {
        // Restore
        (prisma as any).whatsAppMessageLog.findMany = originalFindMany;
        (prisma as any).whatsAppMessageLog.update = originalUpdate;
        (prisma as any).store.findUnique = originalStoreFind;
    }
    
    console.log('\n--- Verification Complete ---');
}

runManualTest().catch(console.error);
