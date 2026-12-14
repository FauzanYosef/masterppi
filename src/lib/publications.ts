import { apiFetch } from '@/lib/api'

/** Publikasi dosen & mahasiswa (CMS: Konten → Publikasi; fisip-api `/api/publications`). */
export interface Publication {
  id: number
  slug: string
  title: string
  category: string
  authors: string | null
  journal: string | null
  publisher: string | null
  publication_year: number | null
  volume: string | null
  issue: string | null
  doi: string | null
  url: string | null
  abstract: string | null
  cover_image: string | null
  /** API ?lang=en: true bila sudah diterjemahkan di CMS. */
  translated?: boolean
}

export interface PublicationPage {
  items: Publication[]
  page: number
  totalPages: number
  total: number
}

/** Kategori yang dikenal fisip-api (urutan tampil filter). */
export const PUBLICATION_CATEGORIES = ['jurnal', 'artikel', 'buku', 'laporan', 'dokumen', 'hki'] as const

export const PUBLICATIONS_PER_PAGE = 10

type ListResponse = {
  success: boolean
  data?: Publication[]
  pagination?: { page?: number; total?: number; totalPages?: number; total_pages?: number }
}

/** Daftar publikasi terbit (terbaru dulu), dengan pencarian judul/penulis/jurnal dan filter kategori. */
export async function getPublications(params: { page?: number; search?: string; category?: string }): Promise<PublicationPage> {
  const query = new URLSearchParams({ page: String(params.page ?? 1), limit: String(PUBLICATIONS_PER_PAGE) })
  if (params.search) query.set('search', params.search)
  if (params.category) query.set('category', params.category)

  const res = await apiFetch<ListResponse>(`/api/publications?${query.toString()}`)
  const total = res.pagination?.total ?? res.data?.length ?? 0
  return {
    items: res.data ?? [],
    page: res.pagination?.page ?? params.page ?? 1,
    totalPages: res.pagination?.totalPages ?? res.pagination?.total_pages ?? Math.max(1, Math.ceil(total / PUBLICATIONS_PER_PAGE)),
    total,
  }
}

/** Baris "Jurnal X, Vol. 3, No. 2" / penerbit. */
export function venueOf(p: Pick<Publication, 'journal' | 'publisher' | 'volume' | 'issue'>): string {
  const issue = [p.volume && `Vol. ${p.volume}`, p.issue && `No. ${p.issue}`].filter(Boolean).join(', ')
  return [p.journal || p.publisher, issue].filter(Boolean).join(', ')
}

/** URL DOI lengkap dari "10.xxxx/…" atau URL yang sudah lengkap. */
export function doiUrl(doi: string | null | undefined): string | null {
  const value = (doi ?? '').trim()
  if (!value) return null
  return /^https?:\/\//i.test(value) ? value : `https://doi.org/${value.replace(/^doi:\s*/i, '')}`
}

export const isHttpUrl = (url: string | null | undefined): url is string => !!url && /^https?:\/\//i.test(url.trim())
