import XLSX from 'xlsx';

export type ExportFormat = 'csv' | 'xlsx' | 'json';

export interface ExportPayload {
  contentBase64: string;
  fileName: string;
  mimeType: string;
  totalRows: number;
}

export const buildExportPayload = (
  rows: Record<string, unknown>[],
  format: ExportFormat,
  filePrefix: string
): ExportPayload => {
  const exportedAt = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');

  if (format === 'json') {
    const content = Buffer.from(JSON.stringify(rows, null, 2), 'utf8');
    return {
      contentBase64: content.toString('base64'),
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
      contentBase64: content.toString('base64'),
      fileName: `${filePrefix}-${exportedAt}.csv`,
      mimeType: 'text/csv',
      totalRows: rows.length,
    };
  }

  const content = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  return {
    contentBase64: content.toString('base64'),
    fileName: `${filePrefix}-${exportedAt}.xlsx`,
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    totalRows: rows.length,
  };
};
