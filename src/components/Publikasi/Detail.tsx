import Image from 'next/image'
import type { ReactNode } from 'react'
import { Icon } from '@iconify/react'
import Link from '@/components/UI/LocaleLink'
import PageHeader from '@/components/UI/PageHeader'
import ContentNotice from '@/components/UI/ContentNotice'
import RichText from '@/components/UI/RichText'
import { getDictionary, type Locale } from '@/i18n'
import { getImageUrl } from '@/lib/api'
import { toHtml } from '@/lib/site-content'
import { doiUrl, isHttpUrl, venueOf, type Publication } from '@/lib/publications'

/** Detail publikasi (dirender di server agar judul, penulis, dan abstrak terbaca mesin pencari). */
export default function PublicationDetail({ publication: p, lang }: { publication: Publication; lang: Locale }) {
  const t = getDictionary(lang)
  const pb = t.publikasi
  const category = pb.categories[p.category] ?? p.category
  const venue = venueOf(p)
  const doi = doiUrl(p.doi)
  const indonesianOnly = lang !== 'id' && p.translated !== true

  const info: { label: string; value: ReactNode }[] = [
    { label: pb.authors, value: p.authors },
    { label: pb.year, value: p.publication_year },
    { label: pb.venue, value: venue },
    {
      label: pb.doi,
      value: doi ? (
        <a href={doi} target='_blank' rel='noopener noreferrer' className='break-all text-primary underline decoration-sec-yellow decoration-2 underline-offset-4 hover:text-darkblue dark:text-sec-yellow'>
          {p.doi}
        </a>
      ) : null,
    },
  ].filter((row) => row.value !== null && row.value !== undefined && row.value !== '')

  // Data terstruktur untuk Google Scholar / mesin pencari.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': p.category === 'buku' ? 'Book' : 'ScholarlyArticle',
    headline: p.title,
    name: p.title,
    ...(p.authors ? { author: p.authors.split(',').map((name) => ({ '@type': 'Person', name: name.trim() })) } : {}),
    ...(p.publication_year ? { datePublished: String(p.publication_year) } : {}),
    ...(p.journal ? { isPartOf: { '@type': 'Periodical', name: p.journal } } : {}),
    ...(p.publisher ? { publisher: { '@type': 'Organization', name: p.publisher } } : {}),
    ...(doi ? { sameAs: doi } : {}),
  }

  return (
    <main className='bg-white dark:bg-darklight'>
      <script type='application/ld+json' dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <PageHeader title={p.title} eyebrow={category} currentLabel={p.title} description={p.authors || undefined} />

      <div className='container py-12 lg:py-16'>
        <div className='grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-14'>
          <article lang={indonesianOnly ? 'id' : undefined} className='min-w-0 space-y-8'>
            <ContentNotice item={p} />

            {info.length > 0 && (
              <dl className='card divide-y divide-darkblue/[0.06] dark:divide-white/10'>
                {info.map((row) => (
                  <div key={row.label} className='grid gap-1 p-5 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-6'>
                    <dt className='text-xs font-semibold uppercase tracking-[0.14em] text-lightgrey'>{row.label}</dt>
                    <dd className='font-medium text-darkblue dark:text-white'>{row.value}</dd>
                  </div>
                ))}
              </dl>
            )}

            {p.abstract && (
              <section aria-labelledby='abstrak'>
                <span className='eyebrow'>{pb.abstract}</span>
                <h2 id='abstrak' className='sr-only'>
                  {pb.abstract}
                </h2>
                <div className='mt-5'>
                  <RichText html={toHtml(p.abstract)} />
                </div>
              </section>
            )}

            <div className='flex flex-wrap gap-3'>
              {isHttpUrl(p.url) && (
                <a href={p.url} target='_blank' rel='noopener noreferrer' className='btn-primary'>
                  {pb.openSource}
                  <Icon icon='tabler:arrow-up-right' width={18} aria-hidden />
                </a>
              )}
              {doi && (
                <a href={doi} target='_blank' rel='noopener noreferrer' className='btn-outline'>
                  {pb.openDoi}
                  <Icon icon='tabler:external-link' width={18} aria-hidden />
                </a>
              )}
            </div>

            <Link href='/publikasi' className='inline-flex items-center gap-2 text-sm font-semibold text-darkblue transition hover:text-primary dark:text-white'>
              <Icon icon='tabler:arrow-left' width={18} aria-hidden />
              {pb.back}
            </Link>
          </article>

          {p.cover_image && (
            <aside className='order-first lg:order-none'>
              <div className='relative mx-auto aspect-[3/4] w-full max-w-[260px] overflow-hidden rounded-2xl bg-secondary shadow-lift lg:sticky lg:top-32 lg:max-w-none'>
                <Image src={getImageUrl(p.cover_image)} alt={pb.coverAlt} fill unoptimized sizes='300px' className='object-cover' />
              </div>
            </aside>
          )}
        </div>
      </div>
    </main>
  )
}
