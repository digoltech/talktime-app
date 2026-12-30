import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface BackupSnapshot {
  createdAt: string;
  schemaVersion: string;
  tables: Record<string, Record<string, unknown>[]>;
}

export interface SignedBackupBundle {
  checksumSha256: string;
  payloadJson: string;
}

export interface BackupVerificationResult {
  checksumSha256: string;
  mode: 'postgres' | 'snapshot-simulation';
  recordCounts: Record<string, number>;
  restoredSuccessfully: boolean;
  tamperDetected: boolean;
}

export const REQUIRED_CORE_TABLES = [
  'Store',
  'User',
  'Customer',
  'NewPhone',
  'PhoneVariant',
  'OldPhone',
  'Sale',
] as const;

export function createSampleBackupSnapshot(): BackupSnapshot {
  return {
    createdAt: new Date().toISOString(),
    schemaVersion: 'prisma-talktime-v1',
    tables: {
      Customer: [
        { id: 1, name: 'Test Buyer', phoneNumber: '9876543210', role: 'CUSTOMER', isActive: true },
      ],
      NewPhone: [
        {
          id: 1,
          brand: 'Apple',
          model: 'iPhone 15',
          basePrice: 79900,
          totalStock: 4,
          storeId: 1,
          isActive: true,
        },
      ],
      OldPhone: [
        {
          id: 1,
          brand: 'Samsung',
          model: 'Galaxy S23',
          storeId: 1,
          purchaseStatus: 'APPROVED',
          isActive: true,
        },
      ],
      PhoneVariant: [
        {
          id: 10,
          newPhoneId: 1,
          ram: '8GB',
          storage: '128GB',
          color: 'Black',
          price: 79900,
          stock: 4,
          isActive: true,
        },
      ],
      Sale: [
        {
          id: 101,
          customerId: 1,
          employeeId: 2,
          storeId: 1,
          inventoryType: 'NEW_PHONE',
          inventoryId: 1,
          phoneVariantId: 10,
          quantity: 1,
          totalPrice: 79900,
          status: 'COMPLETED',
        },
      ],
      Store: [{ id: 1, name: 'Main Store', city: 'Rajkot', isActive: true }],
      User: [{ id: 2, name: 'Staff One', role: 'EMPLOYEE', storeId: 1, isActive: true }],
    },
  };
}

export function sha256Hex(content: string): string {
  return crypto.createHash('sha256').update(content, 'utf8').digest('hex');
}

export function createSignedBackupBundle(snapshot: BackupSnapshot): SignedBackupBundle {
  const payloadJson = JSON.stringify(snapshot, null, 2);
  return {
    checksumSha256: sha256Hex(payloadJson),
    payloadJson,
  };
}

export function verifyAndRestoreBackupBundle(bundle: SignedBackupBundle): {
  recordCounts: Record<string, number>;
  snapshot: BackupSnapshot;
} {
  const computed = sha256Hex(bundle.payloadJson);
  if (computed !== bundle.checksumSha256) {
    throw new Error('Backup checksum verification failed: artifact corrupted or tampered.');
  }

  const parsed = JSON.parse(bundle.payloadJson) as BackupSnapshot;
  if (!parsed || typeof parsed !== 'object' || !parsed.tables) {
    throw new Error('Invalid backup structure: missing tables map.');
  }

  const tablesMap = new Map(Object.entries(parsed.tables));
  const countsMap = new Map<string, number>();

  for (const table of REQUIRED_CORE_TABLES) {
    const rows = tablesMap.get(table);
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new Error(`Missing or empty required table "${table}" in backup snapshot.`);
    }
    countsMap.set(table, rows.length);
  }

  return { recordCounts: Object.fromEntries(countsMap), snapshot: parsed };
}

export async function runBackupRestoreVerification(options?: {
  backupSourceUrl?: string;
  restoreTargetUrl?: string;
  workDir?: string;
}): Promise<BackupVerificationResult> {
  const workDir =
    options?.workDir ?? (await fs.mkdtemp(path.join(os.tmpdir(), 'talktime-backup-verify-')));
  const createdTemp = !options?.workDir;

  try {
    const backupSourceUrl = options?.backupSourceUrl ?? process.env.BACKUP_SOURCE_DATABASE_URL;
    const restoreTargetUrl = options?.restoreTargetUrl ?? process.env.BACKUP_VERIFY_DATABASE_URL;

    if (backupSourceUrl && restoreTargetUrl) {
      if (backupSourceUrl === restoreTargetUrl) {
        throw new Error(
          'BACKUP_VERIFY_DATABASE_URL must be isolated from BACKUP_SOURCE_DATABASE_URL.'
        );
      }

      const dumpPath = path.join(workDir, 'talktime.dump');
      await execFileAsync('pg_dump', [
        '--format=custom',
        '--no-owner',
        '--file',
        dumpPath,
        backupSourceUrl,
      ]);
      // eslint-disable-next-line security/detect-non-literal-fs-filename
      const dumpBytes = await fs.readFile(dumpPath);
      const checksumSha256 = crypto.createHash('sha256').update(dumpBytes).digest('hex');

      await execFileAsync('pg_restore', [
        '--clean',
        '--if-exists',
        '--no-owner',
        '--dbname',
        restoreTargetUrl,
        dumpPath,
      ]);

      return {
        checksumSha256,
        mode: 'postgres',
        recordCounts: {},
        restoredSuccessfully: true,
        tamperDetected: false,
      };
    }

    // Offline / CI-safe backup artifact + checksum + restore round-trip check.
    const snapshot = createSampleBackupSnapshot();
    const bundle = createSignedBackupBundle(snapshot);
    const artifactPath = path.join(workDir, 'snapshot.backup.json');
    const checksumPath = path.join(workDir, 'snapshot.backup.sha256');

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.writeFile(artifactPath, bundle.payloadJson, 'utf8');
    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await fs.writeFile(checksumPath, bundle.checksumSha256, 'utf8');

    const [readPayload, readChecksum] = await Promise.all([
      // eslint-disable-next-line security/detect-non-literal-fs-filename
      fs.readFile(artifactPath, 'utf8'),
      // eslint-disable-next-line security/detect-non-literal-fs-filename
      fs.readFile(checksumPath, 'utf8'),
    ]);

    const restored = verifyAndRestoreBackupBundle({
      checksumSha256: readChecksum.trim(),
      payloadJson: readPayload,
    });

    let tamperDetected = false;
    try {
      verifyAndRestoreBackupBundle({
        checksumSha256: readChecksum.trim(),
        payloadJson: `${readPayload}\n// tampered`,
      });
    } catch {
      tamperDetected = true;
    }

    if (!tamperDetected) {
      throw new Error('Corruption check failed: tampered backup was accepted.');
    }

    return {
      checksumSha256: readChecksum.trim(),
      mode: 'snapshot-simulation',
      recordCounts: restored.recordCounts,
      restoredSuccessfully: true,
      tamperDetected,
    };
  } finally {
    if (createdTemp) {
      await fs.rm(workDir, { force: true, recursive: true }).catch(() => undefined);
    }
  }
}

if (
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.includes('verify-backup-restore')
) {
  void (async () => {
    try {
      const result = await runBackupRestoreVerification();
      console.info(JSON.stringify({ event: 'backup_restore_verified', ...result }));
    } catch (err) {
      console.error(
        JSON.stringify({ error: (err as Error).message, event: 'backup_restore_failed' })
      );
      process.exit(1);
    }
  })();
}
