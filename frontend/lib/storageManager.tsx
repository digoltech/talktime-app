import * as FileSystem from 'expo-file-system/legacy';

const { cacheDirectory, documentDirectory } = FileSystem;

// Safe fallback
const CACHE_DIR = cacheDirectory ?? '';
const DOC_DIR = documentDirectory ?? '';

async function getDirSize(uri: string): Promise<number> {
  if (!uri) return 0;

  try {
    let totalSize = 0;
    const entries = await FileSystem.readDirectoryAsync(uri);

    for (const entry of entries) {
      const entryUri = uri.endsWith('/') ? uri + entry : uri + '/' + entry;
      const info = await FileSystem.getInfoAsync(entryUri);

      // ✅ Type narrowing
      if (!info.exists) continue;

      if (info.isDirectory) {
        totalSize += await getDirSize(entryUri);
      } else {
        totalSize += info.size ?? 0;
      }
    }

    return totalSize;
  } catch (error) {
    console.warn('Storage scan failed for:', uri, error);
    return 0;
  }
}

export async function getAppStorageUsage() {
  const [cacheSize, documentSize] = await Promise.all([getDirSize(CACHE_DIR), getDirSize(DOC_DIR)]);

  return {
    cacheMB: (cacheSize / 1024 / 1024).toFixed(2),
    documentsMB: (documentSize / 1024 / 1024).toFixed(2),
    totalMB: ((cacheSize + documentSize) / 1024 / 1024).toFixed(2),
  };
}

export async function clearCache() {
  if (!CACHE_DIR) return;

  try {
    await FileSystem.deleteAsync(CACHE_DIR, { idempotent: true });

    // ✅ Recreate to prevent crashes when app writes again
    await FileSystem.makeDirectoryAsync(CACHE_DIR, {
      intermediates: true,
    });
  } catch (error) {
    console.error('Failed to clear cache:', error);
  }
}
