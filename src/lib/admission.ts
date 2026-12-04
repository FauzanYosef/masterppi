import { apiFetch, getImageUrl } from '@/lib/api'

/**
 * Informasi penerimaan (CMS: Akademik → Penerimaan), disusun seperti halaman Penerimaan
 * website Magister Administrasi Publik: satu gelombang = satu `/admissions` + berkasnya di
 * `/admission-files`. Teks HTML dari CMS diuraikan menjadi butir daftar.
 */

export type AdmissionStatus = 'open' | 'upcoming' | 'closed'

export interface AdmissionAttachment {
  name: string
  url: string
  size: number | null
  mimeType: string | null
  description: string | null
}

export interface AdmissionStep {
  title: string
}

export interface AdmissionFee {
  label: string
  amount: string
}

export interface AdmissionWave {
  id: number
  /** API ?lang=en: true bila konten gelombang sudah diterjemahkan di CMS. */
  translated: boolean
  title: string
  academicYear: string | null
  status: AdmissionStatus
  registrationStart: string | null
  registrationEnd: string | null
  registrationUrl: string | null
  summary: string | null
  requirements: string[]
  procedures: AdmissionStep[]
  fees: AdmissionFee[]
  contact: string | null
  /** Brosur: berkas gambar. */
  brochures: AdmissionAttachment[]
  /** Dokumen unduhan (PDF, DOC, XLS, dst.). */
  documents: AdmissionAttachment[]
  updatedAt: string | null
}

type Row = Record<string, unknown>

const str = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' ',
}

function plain(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(amp|lt|gt|quot|nbsp|#39);/g, (m) => ENTITIES[m] ?? m)
    .replace(/\s+/g, ' ')
    .trim()
}

/** Butir daftar dari HTML (`<li>`); tanpa daftar, tiap paragraf/baris menjadi satu butir. */
function items(html: string): string[] {
  if (!html) return []
  const li = [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => plain(m[1]))
  const list = li.length > 0 ? li : html.split(/<\/p>|<br\s*\/?>|\n/i).map(plain)
  return list.filter(Boolean)
}

/** Status berdasarkan tanggal pendaftaran (tanggal akhir dihitung sampai akhir hari). */
function statusOf(start: string, end: string): AdmissionStatus {
  const now = Date.now()
  if (start && now < Date.parse(start)) return 'upcoming'
  if (end && now > Date.parse(end) + 24 * 3600 * 1000 - 1) return 'closed'
  return 'open'
}

const IMAGE_FILE = /\.(jpe?g|png|webp|gif)$/i

function isImage(file: Row): boolean {
  return str(file.file_type).startsWith('image/') || IMAGE_FILE.test(str(file.file_path))
}

/** true bila berkas bisa diakses (berkas yang hilang di storage tidak ditampilkan sebagai tautan rusak). */
async function isReachable(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(4000) })
    return response.ok
  } catch {
    return false
  }
}

async function buildWave(row: Row, files: Row[]): Promise<AdmissionWave> {
  const candidates = files
    .filter((f) => str(f.file_path) && f.is_active !== false)
    .sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0))
    .map((f) => ({
      image: isImage(f),
      attachment: {
        name: str(f.title) || str(f.file_name),
        url: getImageUrl(str(f.file_path)),
        size: typeof f.file_size === 'number' ? f.file_size : null,
        mimeType: str(f.file_type) || null,
        description: str(f.description) || null,
      },
    }))
  const reachable = await Promise.all(candidates.map((c) => isReachable(c.attachment.url)))
  const attachments = candidates.filter((_, i) => reachable[i])

  const start = str(row.registration_start)
  const end = str(row.registration_end)

  return {
    id: Number(row.id),
    translated: row.translated === true,
    title: str(row.title),
    academicYear: str(row.academic_year) || null,
    status: statusOf(start, end),
    registrationStart: start || null,
    registrationEnd: end || null,
    registrationUrl: str(row.registration_url) || null,
    summary: plain(str(row.description)) || null,
    requirements: items(str(row.requirements)),
    procedures: items(str(row.selection_info)).map((title) => ({ title })),
    // Biaya ditulis per butir dengan format "Nama: nominal".
    fees: items(str(row.fee_info)).map((entry) => {
      const at = entry.indexOf(':')
      return at > 0 ? { label: entry.slice(0, at).trim(), amount: entry.slice(at + 1).trim() } : { label: entry, amount: '' }
    }),
    contact: plain(str(row.contact_info)) || null,
    brochures: attachments.filter((a) => a.image).map((a) => a.attachment),
    documents: attachments.filter((a) => !a.image).map((a) => a.attachment),
    updatedAt: str(row.updated_at) || null,
  }
}

const STATUS_RANK: Record<AdmissionStatus, number> = { open: 0, upcoming: 1, closed: 2 }
const time = (iso: string | null) => (iso ? Date.parse(iso) || 0 : 0)

/** Urutan tampil: sedang dibuka (paling cepat ditutup), akan dibuka (paling dekat), lalu sudah ditutup (terbaru). */
function waveOrder(a: AdmissionWave, b: AdmissionWave): number {
  if (STATUS_RANK[a.status] !== STATUS_RANK[b.status]) return STATUS_RANK[a.status] - STATUS_RANK[b.status]
  if (a.status === 'open') return (time(a.registrationEnd) || Infinity) - (time(b.registrationEnd) || Infinity)
  if (a.status === 'upcoming') return time(a.registrationStart) - time(b.registrationStart)
  return (time(b.registrationEnd) || time(b.registrationStart)) - (time(a.registrationEnd) || time(a.registrationStart))
}

/**
 * Semua gelombang penerimaan aktif, gelombang paling relevan lebih dulu.
 * Melempar error bila API gagal (halaman menampilkan pesan gagal), [] bila belum ada gelombang.
 */
export async function getAdmissions(): Promise<AdmissionWave[]> {
  const [admissions, files] = await Promise.all([
    apiFetch<{ data?: Row[] }>('/api/admissions?limit=50'),
    apiFetch<{ data?: Row[] }>('/api/admission-files?limit=200').catch(() => ({ data: [] as Row[] })),
  ])
  const rows = (admissions.data ?? []).filter((row) => row.is_active !== false)
  const allFiles = files.data ?? []
  const waves = await Promise.all(rows.map((row) => buildWave(row, allFiles.filter((f) => f.admission_id === row.id))))
  return waves.sort(waveOrder)
}
