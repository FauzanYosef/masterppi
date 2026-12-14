import { Suspense } from 'react'
import { pageMetadata } from '@/i18n/metadata'
import Publikasi from '@/components/Publikasi'

export const generateMetadata = pageMetadata('publikasi', '/publikasi')

export default function Page() {
  // Pencarian & filter dibaca dari URL (useSearchParams), jadi dirender di dalam Suspense.
  return (
    <Suspense>
      <Publikasi />
    </Suspense>
  )
}
