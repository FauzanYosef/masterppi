'use client'

import Image from 'next/image'
import { useEffect, useState, type FormEvent } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Icon } from '@iconify/react'
import Link from '@/components/UI/LocaleLink'
import PageHeader from '@/components/UI/PageHeader'
import EmptyState from '@/components/UI/EmptyState'
import Pagination from '@/components/UI/Pagination'
import { stripHtml } from '@/lib/text'
import { useI18n } from '@/i18n/I18nProvider'
import { getImageUrl } from '@/lib/api'
import {
  PUBLICATION_CATEGORIES,
  doiUrl,
  getPublications,
  venueOf,
  type Publication,
  type PublicationPage,
} from '@/lib/publications'

const CATEGORY_ICON: Record<string, string> = {
  jurnal: 'tabler:notebook',
  artikel: 'tabler:article',
  buku: 'tabler:book',
  laporan: 'tabler:report-analytics',
  dokumen: 'tabler:file-text',
  hki: 'tabler:certificate',
}

/** Satu publikasi dalam daftar: sampul/ikon, kategori & tahun, judul, penulis, terbitan, cuplikan abstrak. */
function PublicationCard({ item }: { item: Publication }) {
  const { t } = useI18n()
  const p = t.publikasi
  const venue = venueOf(item)
  const doi = doiUrl(item.doi)
  const excerpt = stripHtml(item.abstract, 220)
  const href = `/publikasi/${item.slug}`

  return (
    <article className='card card-hover group flex gap-5 p-5 sm:gap-6 sm:p-6'>
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden
        className='relative hidden aspect-[3/4] w-24 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-primary/10 to-darkblue/10 sm:block md:w-28'>
        {item.cover_image ? (
          <Image src={getImageUrl(item.cover_image)} alt='' fill unoptimized sizes='112px' className='object-cover' />
        ) : (
          <span className='absolute inset-0 flex items-center justify-center text-primary/70'>
            <Icon icon={CATEGORY_ICON[item.category] ?? 'tabler:file-text'} width={36} />
          </span>
        )}
      </Link>

      <div className='flex min-w-0 flex-1 flex-col'>
        <div className='mb-3 flex flex-wrap items-center gap-2'>
          <span className='chip'>
            <Icon icon={CATEGORY_ICON[item.category] ?? 'tabler:file-text'} width={14} aria-hidden />
            {p.categories[item.category] ?? item.category}
          </span>
          {item.publication_year && (
            <span className='rounded-full bg-sec-yellow/15 px-3 py-1 text-xs font-semibold text-darkblue dark:text-sec-yellow'>
              {item.publication_year}
            </span>
          )}
        </div>

        <h3 className='!text-lg !font-semibold leading-snug !text-darkblue md:!text-xl dark:!text-white'>
          <Link href={href} className='transition-colors hover:text-primary dark:hover:text-sec-yellow'>
            {item.title}
          </Link>
        </h3>
        {item.authors && <p className='mt-2 text-sm font-medium !text-darkblue/80 dark:!text-white/80'>{item.authors}</p>}
        {venue && <p className='mt-1 text-sm italic'>{venue}</p>}
        {excerpt && <p className='mt-3 line-clamp-2 text-sm'>{excerpt}</p>}

        <div className='mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold'>
          <Link href={href} className='inline-flex items-center gap-1 text-primary dark:text-sec-yellow'>
            {p.detail}
            <Icon icon='tabler:arrow-right' width={16} className='transition-transform group-hover:translate-x-1' aria-hidden />
          </Link>
          {doi && (
            <a href={doi} target='_blank' rel='noopener noreferrer' className='inline-flex items-center gap-1 text-lightgrey hover:text-primary'>
              DOI
              <Icon icon='tabler:external-link' width={14} aria-hidden />
            </a>
          )}
        </div>
      </div>
    </article>
  )
}

function CardSkeleton() {
  return (
    <div className='card flex gap-6 p-6'>
      <div className='hidden aspect-[3/4] w-28 animate-pulse rounded-xl bg-darkblue/[0.06] sm:block' />
      <div className='flex-1 space-y-3'>
        <div className='h-5 w-24 animate-pulse rounded-full bg-darkblue/[0.06]' />
        <div className='h-6 w-4/5 animate-pulse rounded bg-darkblue/[0.06]' />
        <div className='h-4 w-1/2 animate-pulse rounded bg-darkblue/[0.05]' />
        <div className='h-4 w-full animate-pulse rounded bg-darkblue/[0.04]' />
      </div>
    </div>
  )
}

const PublikasiPage = () => {
  const { lang, t } = useI18n()
  const p = t.publikasi
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  // Pencarian, kategori, dan halaman disimpan di URL agar bisa dibagikan: ?q=…&kategori=…&page=…
  const q = (searchParams.get('q') ?? '').trim()
  const category = searchParams.get('kategori') ?? ''
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const requestKey = `${lang}|${q}|${category}|${page}`

  const [input, setInput] = useState(q)
  const [result, setResult] = useState<{ key: string; data: PublicationPage | null; error: boolean } | null>(null)

  useEffect(() => {
    let active = true
    getPublications({ page, search: q || undefined, category: category || undefined })
      .then((data) => active && setResult({ key: requestKey, data, error: false }))
      .catch(() => active && setResult({ key: requestKey, data: null, error: true }))
    return () => {
      active = false
    }
  }, [requestKey, page, q, category])

  const loading = result?.key !== requestKey
  const data = loading ? null : result?.data
  const filtered = Boolean(q || category)

  const update = (next: { q?: string; kategori?: string; page?: number }) => {
    const params = new URLSearchParams(searchParams.toString())
    for (const [key, value] of Object.entries(next)) {
      if (value === undefined || value === '' || (key === 'page' && value === 1)) params.delete(key)
      else params.set(key, String(value))
    }
    if (!('page' in next)) params.delete('page')
    const qs = params.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }

  const onSearch = (event: FormEvent) => {
    event.preventDefault()
    update({ q: input.trim() })
  }

  const tabs = [{ value: '', label: p.all }, ...PUBLICATION_CATEGORIES.map((value) => ({ value, label: p.categories[value] }))]

  return (
    <main className='bg-secondary dark:bg-darklight'>
      <PageHeader title={t.pages.publikasi.title} eyebrow={p.eyebrow} description={t.pages.publikasi.description} />

      <div className='container py-12 lg:py-16'>
        {/* Toolbar: pencarian + kategori */}
        <div className='card mb-8 space-y-5 p-4 sm:p-5'>
          <form role='search' onSubmit={onSearch} className='flex gap-2'>
            <label className='relative flex-1'>
              <span className='sr-only'>{p.searchLabel}</span>
              <Icon icon='tabler:search' width={20} className='pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lightgrey' aria-hidden />
              <input
                type='search'
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder={p.searchPlaceholder}
                className='h-12 w-full rounded-full border border-darkblue/10 bg-secondary pl-11 pr-4 text-sm text-darkblue outline-none transition placeholder:text-lightgrey focus:border-primary focus:bg-white focus:ring-4 focus:ring-primary/10 dark:border-white/15 dark:bg-white/5 dark:text-white'
              />
            </label>
            <button type='submit' className='btn-primary !h-12 !px-6'>
              <span className='hidden sm:inline'>{p.search}</span>
              <Icon icon='tabler:search' width={18} className='sm:hidden' aria-hidden />
            </button>
          </form>

          <div role='tablist' aria-label={p.categoryLabel} className='-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-hide'>
            {tabs.map((tab) => {
              const selected = tab.value === category
              return (
                <button
                  key={tab.value || 'semua'}
                  role='tab'
                  aria-selected={selected}
                  onClick={() => update({ kategori: tab.value })}
                  className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${
                    selected
                      ? 'bg-darkblue text-white shadow-soft dark:bg-white dark:text-darkblue'
                      : 'border border-darkblue/10 bg-white text-darkblue hover:border-primary hover:text-primary dark:border-white/15 dark:bg-transparent dark:text-white/80'
                  }`}>
                  {tab.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Ringkasan hasil */}
        {data && data.total > 0 && (
          <div className='mb-6 flex flex-wrap items-center justify-between gap-3'>
            <p className='text-sm' aria-live='polite'>
              <span className='font-semibold text-darkblue dark:text-white'>{data.total}</span> {p.found}
              {q && (
                <>
                  {' '}
                  {p.foundFor} <span className='font-semibold text-darkblue dark:text-white'>“{q}”</span>
                </>
              )}
            </p>
            {filtered && (
              <button
                onClick={() => {
                  setInput('')
                  update({ q: '', kategori: '' })
                }}
                className='inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline'>
                <Icon icon='tabler:x' width={16} aria-hidden />
                {p.clear}
              </button>
            )}
          </div>
        )}

        {loading ? (
          <div className='space-y-5' aria-busy='true'>
            {Array.from({ length: 3 }).map((_, i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        ) : result?.error ? (
          <EmptyState
            tone='error'
            title={p.loadError}
            description={t.common.reloadHint}
            action={
              <button onClick={() => window.location.reload()} className='btn-primary'>
                {t.common.retry}
              </button>
            }
          />
        ) : !data || data.items.length === 0 ? (
          filtered ? (
            <EmptyState
              icon='tabler:search-off'
              title={p.noResult}
              description={p.noResultHint}
              action={
                <button
                  onClick={() => {
                    setInput('')
                    update({ q: '', kategori: '' })
                  }}
                  className='btn-outline'>
                  {p.clear}
                </button>
              }
            />
          ) : (
            <EmptyState icon='tabler:books' title={p.empty} description={p.emptyHint} />
          )
        ) : (
          <>
            <div className='space-y-5'>
              {data.items.map((item) => (
                <PublicationCard key={item.id} item={item} />
              ))}
            </div>
            <Pagination page={data.page} totalPages={data.totalPages} onChange={(next) => update({ page: next })} />
          </>
        )}
      </div>
    </main>
  )
}

export default PublikasiPage
