/** Teks polos dari HTML (untuk cuplikan & meta description), opsional dipotong ke `max` karakter. */
export const stripHtml = (html?: string | null, max?: number) => {
  if (!html) return ''
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
  return max && text.length > max ? `${text.slice(0, max).trimEnd()}…` : text
}
