import XLSX from 'xlsx';

export type ExportFormat = 'csv' | 'xlsx' | 'json';

export interface ExportPayload {
  contentBase64: string;
  fileName: string;
  mimeType: string;
  totalRows: number;
}

export interface ExportBinaryPayload {
  content: Buffer;
  fileName: string;
  mimeType: string;
  totalRows: number;
}

export const buildExportPayload = (
  rows: Record<string, unknown>[],
  format: ExportFormat,
  filePrefix: string
): ExportPayload => {
  const binary = buildExportBinary(rows, format, filePrefix);
  return {
    contentBase64: binary.content.toString('base64'),
    fileName: binary.fileName,
    mimeType: binary.mimeType,
    totalRows: binary.totalRows,
  };
};

export const buildExportBinary = (
  rows: Record<string, unknown>[],
  format: ExportFormat,
  filePrefix: string
): ExportBinaryPayload => {
  const exportedAt = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');

  if (format === 'json') {
    const content = Buffer.from(JSON.stringify(rows, null, 2), 'utf8');
    return {
      content,
      fileName: `${filePrefix}-${exportedAt}.json`,
      mimeType: 'application/json',
      totalRows: rows.length,
    };
  }

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Export');

  if (format === 'csv') {
    const content = XLSX.write(workbook, { type: 'buffer', bookType: 'csv' });
    return {
      content,
      fileName: `${filePrefix}-${exportedAt}.csv`,
      mimeType: 'text/csv',
      totalRows: rows.length,
    };
  }

  const content = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  return {
    content,
    fileName: `${filePrefix}-${exportedAt}.xlsx`,
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    totalRows: rows.length,
  };
};
