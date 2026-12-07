const vndFormatter = new Intl.NumberFormat('vi-VN')

/**
 * Định dạng số nguyên VND theo chuẩn giao diện tiếng Việt: 150.000 ₫
 */
export function formatCurrency(amount) {
  if (amount === null || amount === undefined || amount === '') return ''
  const numeric = Number(amount)
  if (Number.isNaN(numeric)) return ''
  return `${vndFormatter.format(Math.round(numeric))} ₫`
}
