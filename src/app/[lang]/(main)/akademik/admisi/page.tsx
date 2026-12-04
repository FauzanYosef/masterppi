import { Suspense } from 'react'
import { pageMetadata } from '@/i18n/metadata'

import Admisi from '@/components/Akademik/Admisi'

export const generateMetadata = pageMetadata('admisi', '/akademik/admisi')

export default function Page() {
  // Admisi membaca ?gelombang= (useSearchParams), jadi dirender di dalam Suspense.
  return (
    <Suspense>
      <Admisi />
    </Suspense>
  )
}
