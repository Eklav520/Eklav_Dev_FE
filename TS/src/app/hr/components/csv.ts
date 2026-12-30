/** Saves the rows as a CSV file that opens in Excel. */
export const downloadCsv = (fileName: string, rows: unknown[][]) => {
  // A leading = + - @ would run as a formula in Excel. Phone numbers keep their +.
  const cell = (v: unknown) => `"${String(v).replace(/^([=@-]|\+(?![\d\s-]+$))/, "'$1").replace(/"/g, '""')}"`
  const url = URL.createObjectURL(new Blob([`\ufeff${rows.map(r => r.map(cell).join(',')).join('\n')}`], { type: 'text/csv' }))
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  URL.revokeObjectURL(url)
}
