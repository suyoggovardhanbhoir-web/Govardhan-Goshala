function csvEscapeClient(value: unknown): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function downloadSafeCsv(filename: string, headers: string[], rows: (string | number | boolean)[][]): Promise<void> {
  const safeName = String(filename || 'govardhan-export').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 64);
  let blob: Blob | null = null;

  try {
    const response = await fetch('/api/export/csv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename: safeName, headers, rows })
    });
    const contentType = response.headers.get('content-type') || '';
    if (response.ok && contentType.includes('text/csv')) {
      blob = await response.blob();
    }
  } catch {
    // Static hosting fallback below
  }

  if (!blob) {
    const lines = [
      headers.map(csvEscapeClient).join(','),
      ...rows.map((r) => (Array.isArray(r) ? r.map(csvEscapeClient).join(',') : ''))
    ];
    blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv; charset=utf-8;' });
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${safeName}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
