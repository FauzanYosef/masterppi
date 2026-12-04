'use client'

import Image from 'next/image'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Icon } from '@iconify/react'
import Link from '@/components/UI/LocaleLink'
import PageHeader from '@/components/UI/PageHeader'
import EmptyState from '@/components/UI/EmptyState'
import ContentNotice, { isIndonesianOnly } from '@/components/UI/ContentNotice'
import { useI18n } from '@/i18n/I18nProvider'
import { getAdmissions, type AdmissionAttachment, type AdmissionStatus, type AdmissionWave } from '@/lib/admission'

const PMB_URL = 'https://pmb.uinsgd.ac.id'

const STATUS_CLASS: Record<AdmissionStatus, string> = {
  open: 'bg-sec-yellow text-darkblue',
  upcoming: 'bg-white text-darkblue',
  closed: 'bg-white/10 text-white ring-1 ring-white/20',
}

const DAY: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }

const extOf = (url: string) => url.split('?')[0].split('.').pop()?.toLowerCase() ?? ''

const fileIcon = (ext: string) =>
  ext === 'pdf' || ext === 'doc' || ext === 'docx'
    ? 'tabler:file-text'
    : ext === 'xls' || ext === 'xlsx' || ext === 'csv'
      ? 'tabler:file-spreadsheet'
      : 'tabler:file'

const fileSize = (bytes: number | null) => {
  if (!bytes) return ''
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/** Satu bagian informasi, dengan anchor untuk daftar isi. */
function Block({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className='scroll-mt-32 border-t border-darkblue/[0.08] pt-10 dark:border-white/10'>
      <h2 id={`${id}-title`} className='mb-8 !text-2xl md:!text-3xl'>
        {title}
      </h2>
      {children}
    </section>
  )
}

/** Kartu brosur: hanya gambar, latar blur dari brosur itu sendiri, hover memperlihatkan tombol perbesar. */
function BrochureCard({
  brochure,
  index,
  total,
  onOpen,
  onError,
}: {
  brochure: AdmissionAttachment
  index: number
  total: number
  onOpen: () => void
  onError: () => void
}) {
  const { t } = useI18n()
  const a = t.akademik.admisi
  const label = `${a.brochure} ${index + 1}`

  return (
    <li>
      <button
        type='button'
        onClick={onOpen}
        aria-label={`${a.openBrochure}: ${label}`}
        className='group relative block w-full overflow-hidden rounded-3xl bg-darkblue shadow-soft ring-1 ring-darkblue/[0.06] transition duration-500 hover:-translate-y-1 hover:shadow-lift focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary dark:ring-white/10'>
        <div className='relative aspect-[3/4]'>
          {/* Latar: brosur yang sama, diperbesar & diblur, mengisi ruang kosong di sekeliling brosur. */}
          <Image src={brochure.url} alt='' aria-hidden fill unoptimized sizes='400px' className='scale-125 object-cover opacity-70 blur-2xl' />
          <div className='absolute inset-0 bg-darkblue/20' />
          <Image
            src={brochure.url}
            alt={label}
            fill
            unoptimized
            sizes='(max-width: 640px) 100vw, 480px'
            className='object-contain p-4 drop-shadow-2xl transition duration-700 ease-out group-hover:scale-[1.03] sm:p-5'
            onError={onError}
          />
          <div className='absolute inset-0 bg-gradient-to-t from-darkblue/70 via-transparent to-transparent opacity-0 transition duration-500 sm:group-hover:opacity-100' />
          {total > 1 && (
            <span className='absolute left-4 top-4 rounded-full bg-darkblue/60 px-3 py-1 text-xs font-semibold tracking-wide text-white backdrop-blur-md'>
              {index + 1}/{total}
            </span>
          )}
          {/* Mobile: ikon kecil di pojok agar tidak menutupi brosur; desktop: pil di tengah saat hover. */}
          <span className='absolute bottom-4 right-4 flex h-10 items-center gap-2 rounded-full bg-white/95 px-2.5 text-sm font-semibold text-darkblue shadow-lift transition duration-500 sm:inset-x-0 sm:bottom-5 sm:right-auto sm:mx-auto sm:w-max sm:translate-y-3 sm:px-4 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100'>
            <Icon icon='tabler:zoom-in' width={18} aria-hidden />
            <span className='hidden sm:inline'>{a.zoom}</span>
          </span>
        </div>
      </button>
    </li>
  )
}

/** Galeri pratinjau brosur: panah/geser untuk berpindah, Escape untuk menutup. */
function BrochureGallery({
  items,
  index,
  onChange,
  onClose,
}: {
  items: AdmissionAttachment[]
  index: number
  onChange: (index: number) => void
  onClose: () => void
}) {
  const { t } = useI18n()
  const a = t.akademik.admisi
  const [touchX, setTouchX] = useState<number | null>(null)
  const many = items.length > 1
  const go = useCallback((step: number) => onChange((index + step + items.length) % items.length), [index, items.length, onChange])
  const current = items[index]

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
      if (many && event.key === 'ArrowRight') go(1)
      if (many && event.key === 'ArrowLeft') go(-1)
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [go, many, onClose])

  if (!current) return null

  const navButton = 'flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20'

  return (
    <div
      role='dialog'
      aria-modal='true'
      aria-label={`${a.brochure} ${index + 1}`}
      onClick={onClose}
      onTouchStart={(event) => setTouchX(event.touches[0].clientX)}
      onTouchEnd={(event) => {
        if (touchX === null || !many) return
        const dx = event.changedTouches[0].clientX - touchX
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
        setTouchX(null)
      }}
      className='fixed inset-0 z-[80] flex flex-col bg-darkblue/95 backdrop-blur-xl'>
      <div className='flex items-center justify-between gap-4 px-4 py-4 text-white sm:px-6' onClick={(event) => event.stopPropagation()}>
        <span className='text-sm font-semibold tracking-wide text-white/80'>{many ? `${index + 1} / ${items.length}` : a.brochure}</span>
        <div className='flex items-center gap-2'>
          <a href={current.url} target='_blank' rel='noopener noreferrer' aria-label={a.openOriginal} title={a.openOriginal} className={navButton}>
            <Icon icon='tabler:external-link' width={20} aria-hidden />
          </a>
          <button type='button' onClick={onClose} aria-label={a.closePreview} className={navButton}>
            <Icon icon='tabler:x' width={22} aria-hidden />
          </button>
        </div>
      </div>

      <div className='relative flex min-h-0 flex-1 items-center justify-center px-4 pb-6 sm:px-20'>
        <div key={current.url} className='relative h-full w-full max-w-4xl animate-[fadeIn_.25s_ease-out]' onClick={(event) => event.stopPropagation()}>
          <Image src={current.url} alt={`${a.brochure} ${index + 1}`} fill unoptimized sizes='100vw' className='object-contain drop-shadow-2xl' />
        </div>
        {many && (
          <>
            <button
              type='button'
              onClick={(event) => {
                event.stopPropagation()
                go(-1)
              }}
              aria-label={a.previous}
              className={`${navButton} absolute left-3 top-1/2 hidden -translate-y-1/2 sm:flex`}>
              <Icon icon='tabler:chevron-left' width={24} aria-hidden />
            </button>
            <button
              type='button'
              onClick={(event) => {
                event.stopPropagation()
                go(1)
              }}
              aria-label={a.next}
              className={`${navButton} absolute right-3 top-1/2 hidden -translate-y-1/2 sm:flex`}>
              <Icon icon='tabler:chevron-right' width={24} aria-hidden />
            </button>
          </>
        )}
      </div>

      {many && (
        <div className='flex justify-center gap-2 pb-6' onClick={(event) => event.stopPropagation()}>
          {items.map((item, i) => (
            <button
              key={item.url}
              type='button'
              onClick={() => onChange(i)}
              aria-label={`${a.brochure} ${i + 1}`}
              aria-current={i === index ? 'true' : undefined}
              className={`h-2 rounded-full transition-all ${i === index ? 'w-8 bg-sec-yellow' : 'w-2 bg-white/40 hover:bg-white/70'}`}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function AdmissionContent({ wave }: { wave: AdmissionWave }) {
  const { lang, t, date } = useI18n()
  // Brosur yang gagal dimuat (berkas hilang di storage) dikeluarkan dari grid dan galeri.
  const [failed, setFailed] = useState<string[]>([])
  const [preview, setPreview] = useState<number | null>(null)
  const brochures = wave.brochures.filter((b) => !failed.includes(b.url))
  const a = t.akademik.admisi
  const range = [date(wave.registrationStart, DAY), date(wave.registrationEnd, DAY)].filter(Boolean).join(' – ')

  const sections = [
    brochures.length > 0 && { id: 'brosur', label: a.brochures },
    wave.requirements.length > 0 && { id: 'persyaratan', label: a.requirements },
    wave.procedures.length > 0 && { id: 'prosedur', label: a.procedures },
    range && { id: 'jadwal', label: a.schedule },
    wave.fees.length > 0 && { id: 'biaya', label: a.fees },
    wave.documents.length > 0 && { id: 'dokumen', label: a.documents },
    wave.contact && { id: 'kontak', label: a.contact },
  ].filter(Boolean) as { id: string; label: string }[]

  return (
    <div className='grid grid-cols-1 gap-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16'>
      {sections.length > 0 && (
        <nav aria-label={a.sectionsLabel} className='lg:sticky lg:top-32 lg:self-start'>
          <p className='eyebrow mb-4 hidden lg:flex'>{a.contents}</p>
          <ul className='-mx-4 flex gap-2 overflow-x-auto px-4 scrollbar-hide sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-col lg:gap-1 lg:px-0'>
            {sections.map((s) => (
              <li key={s.id} className='shrink-0'>
                <a
                  href={`#${s.id}`}
                  className='block rounded-full border border-darkblue/10 bg-white px-4 py-2 text-sm font-medium text-darkblue transition hover:border-primary hover:text-primary lg:rounded-xl lg:border-0 lg:bg-transparent lg:px-3 lg:hover:bg-secondary dark:border-white/15 dark:bg-transparent dark:text-white/80'>
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <div className='min-w-0 space-y-14'>
        <ContentNotice item={wave} />

        {wave.summary && (
          <p lang={isIndonesianOnly(lang, wave) ? 'id' : undefined} className='text-lg leading-relaxed'>
            {wave.summary}
          </p>
        )}

        {brochures.length > 0 && (
          <Block id='brosur' title={a.brochuresTitle}>
            <ul className={`grid grid-cols-1 gap-6 sm:gap-8 ${brochures.length > 1 ? 'sm:grid-cols-2' : 'max-w-md'}`}>
              {brochures.map((brochure, i) => (
                <BrochureCard
                  key={brochure.url}
                  brochure={brochure}
                  index={i}
                  total={brochures.length}
                  onOpen={() => setPreview(i)}
                  onError={() => setFailed((prev) => [...prev, brochure.url])}
                />
              ))}
            </ul>
          </Block>
        )}

        {wave.requirements.length > 0 && (
          <Block id='persyaratan' title={a.requirements}>
            <ul className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
              {wave.requirements.map((req) => (
                <li key={req} className='card flex gap-3 p-4'>
                  <Icon icon='tabler:circle-check' width={22} className='mt-0.5 shrink-0 text-sec-yellow' aria-hidden />
                  <span className='text-darkblue/90 dark:text-white/85'>{req}</span>
                </li>
              ))}
            </ul>
          </Block>
        )}

        {wave.procedures.length > 0 && (
          <Block id='prosedur' title={a.proceduresTitle}>
            <ol>
              {wave.procedures.map((step, i) => (
                <li
                  key={step.title}
                  className='grid grid-cols-[48px_minmax(0,1fr)] items-center gap-5 border-b border-darkblue/[0.08] py-5 last:border-0 dark:border-white/10'>
                  <span className='flex h-12 w-12 items-center justify-center rounded-full bg-darkblue text-lg font-extrabold text-sec-yellow dark:bg-white/10'>
                    {i + 1}
                  </span>
                  <p className='font-semibold !text-darkblue dark:!text-white'>{step.title}</p>
                </li>
              ))}
            </ol>
          </Block>
        )}

        {range && (
          <Block id='jadwal' title={a.schedule}>
            <ul className='card divide-y divide-darkblue/[0.06] dark:divide-white/10'>
              <li className='flex flex-col gap-1 p-5 sm:flex-row sm:items-center sm:justify-between'>
                <span className='flex items-center gap-3 font-semibold text-darkblue dark:text-white'>
                  <Icon icon='tabler:calendar-event' width={20} className='text-primary dark:text-sec-yellow' aria-hidden />
                  {a.registration}
                </span>
                <span className='text-sm text-lightgrey dark:text-white/70'>{range}</span>
              </li>
            </ul>
          </Block>
        )}

        {wave.fees.length > 0 && (
          <Block id='biaya' title={a.fees}>
            <ul className='card divide-y divide-darkblue/[0.06] dark:divide-white/10'>
              {wave.fees.map((fee) => (
                <li key={fee.label} className='flex flex-col gap-1 p-5 sm:flex-row sm:items-center sm:justify-between'>
                  <span className='text-darkblue dark:text-white'>{fee.label}</span>
                  {fee.amount && <span className='font-bold text-darkblue dark:text-white'>{fee.amount}</span>}
                </li>
              ))}
            </ul>
          </Block>
        )}

        {wave.documents.length > 0 && (
          <Block id='dokumen' title={a.documentsTitle}>
            <ul className='space-y-3'>
              {wave.documents.map((doc) => {
                const ext = extOf(doc.url)
                return (
                  <li key={doc.url}>
                    <a
                      href={doc.url}
                      target='_blank'
                      rel='noopener noreferrer'
                      className='card card-hover group flex items-center gap-4 p-4'>
                      <span className='flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-darkblue text-sec-yellow dark:bg-white/10'>
                        <Icon icon={fileIcon(ext)} width={22} aria-hidden />
                      </span>
                      <span className='min-w-0 flex-1'>
                        <span className='block truncate font-semibold text-darkblue group-hover:text-primary dark:text-white'>{doc.name}</span>
                        {doc.description && <span className='block truncate text-sm text-lightgrey'>{doc.description}</span>}
                        <span className='block text-xs uppercase tracking-wide text-lightgrey'>
                          {[ext || a.file, fileSize(doc.size)].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                      <Icon icon='tabler:download' width={20} className='shrink-0 text-lightgrey transition group-hover:text-primary' aria-hidden />
                      <span className='sr-only'>
                        {a.download} {doc.name}
                      </span>
                    </a>
                  </li>
                )
              })}
            </ul>
          </Block>
        )}

        {wave.contact && (
          <Block id='kontak' title={a.contactTitle}>
            <div className='card flex gap-4 p-5'>
              <Icon icon='tabler:headset' width={24} className='mt-0.5 shrink-0 text-primary dark:text-sec-yellow' aria-hidden />
              <p className='whitespace-pre-line !text-darkblue dark:!text-white/85'>{wave.contact}</p>
            </div>
          </Block>
        )}

        {wave.updatedAt && (
          <p className='border-t border-darkblue/[0.08] pt-6 text-sm dark:border-white/10'>
            {a.updated} {date(wave.updatedAt, DAY)}.
          </p>
        )}

        {preview !== null && brochures[preview] && (
          <BrochureGallery items={brochures} index={preview} onChange={setPreview} onClose={() => setPreview(null)} />
        )}
      </div>
    </div>
  )
}

const AdmisiPage = () => {
  const { lang, t, date } = useI18n()
  const a = t.akademik.admisi
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [state, setState] = useState<{ waves: AdmissionWave[]; error: boolean } | null>(null)

  // Semua gelombang penerimaan dari CMS (Akademik → Penerimaan); yang paling relevan lebih dulu.
  useEffect(() => {
    let active = true
    getAdmissions()
      .then((waves) => active && setState({ waves, error: false }))
      .catch(() => active && setState({ waves: [], error: true }))
    return () => {
      active = false
    }
  }, [lang])

  const waves = state?.waves ?? []
  // Gelombang dipilih lewat ?gelombang={id}; bawaan: yang paling relevan (sedang dibuka / berikutnya).
  const wanted = searchParams.get('gelombang')
  const wave = waves.find((w) => String(w.id) === wanted) ?? waves[0] ?? null
  const showCmsTitle = wave && (lang === 'id' || wave.translated)
  const period =
    wave &&
    ([date(wave.registrationStart, DAY), date(wave.registrationEnd, DAY)].filter(Boolean).join(' – ') ||
      (wave.academicYear ? `${a.academicYear} ${wave.academicYear}` : ''))

  const selectWave = (id: number) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set('gelombang', String(id))
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  return (
    <main className='bg-white dark:bg-darklight'>
      <PageHeader
        title={(showCmsTitle && wave.title) || t.pages.admisi.title}
        eyebrow={a.eyebrow}
        description={t.pages.admisi.description}>
        {wave && (
          <div className='flex flex-col gap-4 sm:flex-row sm:items-center'>
            <span
              className={`inline-flex min-h-10 flex-wrap items-center gap-x-2 gap-y-0.5 self-start rounded-2xl px-4 py-2 text-sm font-semibold sm:rounded-full ${STATUS_CLASS[wave.status]}`}>
              <span className='inline-flex items-center gap-2 whitespace-nowrap'>
                <span className='h-2 w-2 rounded-full bg-current opacity-70' aria-hidden />
                {a.status[wave.status]}
              </span>
              {period && <span className='whitespace-nowrap font-normal opacity-80'>· {period}</span>}
            </span>
            {wave.registrationUrl && wave.status !== 'closed' && (
              <a href={wave.registrationUrl} target='_blank' rel='noopener noreferrer' className='btn-accent self-start'>
                {a.register}
                <Icon icon='tabler:arrow-up-right' width={18} aria-hidden />
              </a>
            )}
          </div>
        )}
      </PageHeader>

      <div className='container py-12 sm:py-16 lg:py-20'>
        {!state ? (
          <div className='grid grid-cols-1 gap-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16' aria-busy='true'>
            <div className='hidden space-y-2 lg:block'>
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className='h-9 animate-pulse rounded-xl bg-darkblue/[0.06]' />
              ))}
            </div>
            <div className='grid gap-6 sm:grid-cols-2'>
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className='aspect-[3/4] animate-pulse rounded-2xl bg-darkblue/[0.06]' />
              ))}
            </div>
          </div>
        ) : state.error ? (
          <EmptyState
            tone='error'
            title={a.loadError}
            description={t.common.reloadHint}
            action={
              <button onClick={() => window.location.reload()} className='btn-primary'>
                {t.common.retry}
              </button>
            }
          />
        ) : !wave ? (
          <EmptyState
            icon='tabler:speakerphone'
            title={a.emptyTitle}
            description={a.emptyDescription}
            action={
              <div className='flex flex-col gap-3 sm:flex-row'>
                <Link href='/profil/kontak' className='btn-primary'>
                  {t.header.contact}
                </Link>
                <a href={PMB_URL} target='_blank' rel='noopener noreferrer' className='btn-outline'>
                  {a.officialSite}
                  <Icon icon='tabler:arrow-up-right' width={18} aria-hidden />
                </a>
              </div>
            }
          />
        ) : (
          <>
            {waves.length > 1 && (
              <div role='tablist' aria-label={a.wavesLabel} className='-mx-4 mb-10 flex gap-2 overflow-x-auto px-4 scrollbar-hide sm:mx-0 sm:flex-wrap sm:px-0'>
                {waves.map((w) => {
                  const selected = w.id === wave.id
                  const label = (lang === 'id' || w.translated ? w.title : '') || (w.academicYear ? `${a.academicYear} ${w.academicYear}` : t.pages.admisi.title)
                  return (
                    <button
                      key={w.id}
                      role='tab'
                      aria-selected={selected}
                      onClick={() => selectWave(w.id)}
                      className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${
                        selected
                          ? 'bg-darkblue text-white shadow-soft dark:bg-white dark:text-darkblue'
                          : 'border border-darkblue/10 bg-white text-darkblue hover:border-primary hover:text-primary dark:border-white/15 dark:bg-transparent dark:text-white/80'
                      }`}>
                      {label} · {a.status[w.status]}
                    </button>
                  )
                })}
              </div>
            )}
            <AdmissionContent key={wave.id} wave={wave} />
          </>
        )}
      </div>

    </main>
  )
}

export default AdmisiPage
