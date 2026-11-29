import { useState } from 'react'

function initials(name: string) {
  return name.trim().split(/\s+/).slice(-2).map(part => part[0]).join('').toUpperCase() || '•'
}

export default function UserAvatar({ fullName, avatarUrl, sizeClass = 'size-8' }: {
  fullName: string
  avatarUrl: string | null
  sizeClass?: string
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  return <span className={`grid ${sizeClass} shrink-0 place-items-center overflow-hidden rounded-full bg-[#e6edff] text-xs font-bold text-[#243d9a]`}>
    {avatarUrl && failedUrl !== avatarUrl
      ? <img src={avatarUrl} alt="" onError={() => setFailedUrl(avatarUrl)} className="size-full object-cover" />
      : initials(fullName)}
  </span>
}
