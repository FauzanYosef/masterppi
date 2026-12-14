import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import PublicationDetail from '@/components/Publikasi/Detail'
import { getImageUrl } from '@/lib/api'
import { getServerApi } from '@/lib/server-api'
import { stripHtml } from '@/lib/text'
import { getDictionary } from '@/i18n'
import { localizePath } from '@/i18n/config'
import { languageAlternates, resolveLang } from '@/i18n/metadata'
import type { Publication } from '@/lib/publications'

type Props = { params: Promise<{ lang: string; slug: string }> }

async function getPublication(slug: string, lang?: string): Promise<Publication | null> {
  const res = await getServerApi<{ data?: Publication }>(`/api/publications/${encodeURIComponent(slug)}`, lang)
  return res?.data ?? null
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const lang = await resolveLang(params)
  const t = getDictionary(lang)
  const p = await getPublication(slug, lang)
  if (!p) return { title: t.publikasi.notFound, robots: { index: false } }

  const description = stripHtml(p.abstract, 160) || p.authors || undefined
  const path = `/publikasi/${p.slug}`
  return {
    title: `${p.title} | ${t.site.shortName}`,
    description,
    // Belum diterjemahkan di CMS: versi Indonesia jadi canonical agar tidak dianggap duplikat.
    alternates: lang !== 'id' && p.translated !== true ? { canonical: localizePath(path, 'id') } : languageAlternates(path, lang),
    openGraph: {
      type: 'article',
      title: p.title,
      description,
      siteName: t.site.name,
      authors: p.authors ? p.authors.split(',').map((name) => name.trim()) : undefined,
      images: p.cover_image ? [{ url: getImageUrl(p.cover_image) }] : undefined,
    },
  }
}

export default async function Page({ params }: Props) {
  const { slug } = await params
  const lang = await resolveLang(params)
  const publication = await getPublication(slug, lang)
  // Slug yang tidak ada → 404 sungguhan.
  if (!publication) notFound()
  return <PublicationDetail publication={publication} lang={lang} />
}
