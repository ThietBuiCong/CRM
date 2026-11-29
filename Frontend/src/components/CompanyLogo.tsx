import { useState } from 'react'
import { Building2 } from 'lucide-react'

function faviconUrl(website: string | null) {
  if (!website?.trim()) return null
  const value = /^[a-z][a-z\d+.-]*:\/\//i.test(website.trim()) ? website.trim() : `https://${website.trim()}`
  try {
    const url = new URL(value)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(url.hostname)}&sz=128`
  } catch {
    return null
  }
}

export default function CompanyLogo({ website, sizeClass = 'size-9' }: { website: string | null; sizeClass?: string }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const source = faviconUrl(website)

  return <span className={`grid ${sizeClass} shrink-0 place-items-center overflow-hidden rounded-xl bg-[#f0f3f9] text-[#7c8ca4]`}>
    {source && source !== failedUrl
      ? <img src={source} alt="" onError={() => setFailedUrl(source)} className="size-full object-contain p-1.5" />
      : <Building2 aria-hidden="true" className="size-1/2" />}
  </span>
}
