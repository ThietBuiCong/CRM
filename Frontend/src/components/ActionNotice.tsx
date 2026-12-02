import { AlertCircle, CheckCircle2, X } from 'lucide-react'
import { createPortal } from 'react-dom'
import { createContext, useContext, useState, type ReactNode } from 'react'

const NoticeViewportContext = createContext<HTMLDivElement | null>(null)

export function ActionNoticeProvider({ children }: { children: ReactNode }) {
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null)
  return <NoticeViewportContext.Provider value={viewport}>
    <div ref={setViewport} className="pointer-events-none fixed inset-x-4 top-4 z-[100] flex max-h-[calc(100dvh-2rem)] flex-col items-center gap-2 overflow-y-auto" />
    {children}
  </NoticeViewportContext.Provider>
}

interface ActionNoticeProps {
  error?: string
  message?: string
  onDismiss: () => void
  children?: ReactNode
}

export default function ActionNotice({ error, message, onDismiss, children }: ActionNoticeProps) {
  const viewport = useContext(NoticeViewportContext)
  const text = error || message
  if (!text || !viewport) return null

  const Icon = error ? AlertCircle : CheckCircle2
  return createPortal(
    <div role={error ? 'alert' : 'status'} className={`pointer-events-auto flex max-h-[calc(100dvh-2rem)] w-full max-w-lg shrink-0 items-start gap-3 overflow-y-auto rounded-2xl border bg-white p-4 shadow-[0_16px_48px_-16px_rgba(16,28,67,0.4)] ${error ? 'border-red-200 text-red-800' : 'border-[#cbd9f4] text-[#243d9a]'}`}>
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0 flex-1 text-sm leading-6"><p className="break-words">{text}</p>{children}</div>
      <button type="button" onClick={onDismiss} aria-label="Đóng thông báo" className="rounded-md p-1 text-[#718096] hover:bg-[#f1f5fb] focus-visible:outline-2 focus-visible:outline-[#5268b0]"><X className="size-4" /></button>
    </div>,
    viewport,
  )
}
