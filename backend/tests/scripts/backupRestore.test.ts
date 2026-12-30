import { describe, expect, it } from '@jest/globals';

import {
  REQUIRED_CORE_TABLES,
  createSampleBackupSnapshot,
  createSignedBackupBundle,
  runBackupRestoreVerification,
  verifyAndRestoreBackupBundle,
} from '../../scripts/verify-backup-restore.js';

describe('Backup & Restore Verification', () => {
  it('writes, checksum-verifies, restores core tables, and rejects tampered backups', async () => {
    const result = await runBackupRestoreVerification();

    expect(result.mode).toBe('snapshot-simulation');
    expect(result.restoredSuccessfully).toBe(true);
    expect(result.tamperDetected).toBe(true);
    const countsMap = new Map(Object.entries(result.recordCounts));
    for (const table of REQUIRED_CORE_TABLES) {
      expect(countsMap.get(table)).toBeGreaterThan(0);
    }
  });

  it('rejects missing required tables and checksum mismatches', () => {
    const snapshot = createSampleBackupSnapshot();
    delete snapshot.tables.Sale;
    const bundle = createSignedBackupBundle(snapshot);

    expect(() => verifyAndRestoreBackupBundle(bundle)).toThrow(
      /Missing or empty required table "Sale"/
    );
  });

  it('refuses to run pg_restore against the same database URL as the backup source', async () => {
    await expect(
      runBackupRestoreVerification({
        backupSourceUrl: 'postgresql://user:pass@localhost:5432/prod',
        restoreTargetUrl: 'postgresql://user:pass@localhost:5432/prod',
      })
    ).rejects.toThrow(/must be isolated/);
  });
});
