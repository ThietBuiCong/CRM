import { useEffect, useState } from 'react'
import { File, FileArchive, FileAudio, FileImage, FileSpreadsheet, FileText, FileVideo } from 'lucide-react'
import { listFileAttachments, type FileAttachment } from '@/services/crm'

type FileIconKind = 'image' | 'video' | 'audio' | 'archive' | 'spreadsheet' | 'text' | 'file'

function fileIconKind(file: Pick<FileAttachment, 'fileName' | 'contentType'>): FileIconKind {
  const extension = file.fileName.split('.').pop()?.toLowerCase()
  if (file.contentType.startsWith('image/')) return 'image'
  if (file.contentType.startsWith('video/')) return 'video'
  if (file.contentType.startsWith('audio/')) return 'audio'
  if (['zip', 'rar', '7z', 'gz', 'tar'].includes(extension ?? '')) return 'archive'
  if (['xls', 'xlsx', 'csv', 'ods'].includes(extension ?? '')) return 'spreadsheet'
  if (['pdf', 'doc', 'docx', 'txt', 'rtf'].includes(extension ?? '')) return 'text'
  return 'file'
}

function renderFileIcon(kind: FileIconKind) {
  if (kind === 'image') return <FileImage aria-hidden="true" className="size-4 shrink-0 text-[#5268b0]" />
  if (kind === 'video') return <FileVideo aria-hidden="true" className="size-4 shrink-0 text-[#5268b0]" />
  if (kind === 'audio') return <FileAudio aria-hidden="true" className="size-4 shrink-0 text-[#5268b0]" />
  if (kind === 'archive') return <FileArchive aria-hidden="true" className="size-4 shrink-0 text-[#5268b0]" />
  if (kind === 'spreadsheet') return <FileSpreadsheet aria-hidden="true" className="size-4 shrink-0 text-[#5268b0]" />
  if (kind === 'text') return <FileText aria-hidden="true" className="size-4 shrink-0 text-[#5268b0]" />
  return <File aria-hidden="true" className="size-4 shrink-0 text-[#5268b0]" />
}

function FileRow({ file, onRemove }: {
  file: FileAttachment | File
  onRemove?: () => void
}) {
  const fileName = 'fileName' in file ? file.fileName : file.name
  const contentType = 'contentType' in file ? file.contentType : file.type
  const icon = fileIconKind({ fileName, contentType })
  return <li className="flex min-w-0 items-center gap-2 rounded-lg bg-[#f5f7fb] px-3 py-2 text-sm">
    {renderFileIcon(icon)}
    {'url' in file ? <a href={file.url} className="min-w-0 flex-1 truncate text-[#3459b4] underline decoration-[#cad6f0] underline-offset-2" target="_blank" rel="noreferrer">{fileName}</a> :
      <span className="min-w-0 flex-1 truncate text-[#42536e]">{fileName}</span>}
    {onRemove && <button type="button" onClick={onRemove} aria-label={`Bỏ tệp ${fileName}`} className="shrink-0 text-xs text-[#8491a5] hover:text-red-600">Bỏ</button>}
  </li>
}

export default function FileAttachments({ entityType, entityId, pendingFiles = [], onPendingFilesChange, reloadKey = 0, readOnly = false, disabled = false }: {
  entityType: 'task' | 'opportunity' | 'calendar_event'
  entityId: string | null
  pendingFiles?: File[]
  onPendingFilesChange?: (files: File[]) => void
  reloadKey?: number
  readOnly?: boolean
  disabled?: boolean
}) {
  const [fileResult, setFileResult] = useState<{ entityId: string; files: FileAttachment[]; error: string } | null>(null)

  useEffect(() => {
    let active = true
    if (!entityId) return () => { active = false }
    listFileAttachments(entityType, entityId)
      .then(files => { if (active) setFileResult({ entityId, files, error: '' }) })
      .catch(e => { if (active) setFileResult({ entityId, files: [], error: e instanceof Error ? e.message : 'Không thể tải tệp đính kèm.' }) })
    return () => { active = false }
  }, [entityType, entityId, reloadKey])

  const attachments = fileResult?.entityId === entityId ? fileResult.files : []
  const error = fileResult?.entityId === entityId ? fileResult.error : ''

  return <div className="space-y-2 sm:col-span-2">
    {!readOnly && <>
      <label htmlFor="record-attachments" className="text-sm font-medium">Tệp đính kèm</label>
      <input id="record-attachments" type="file" multiple onChange={event => {
        const selected = Array.from(event.currentTarget.files ?? [])
        onPendingFilesChange?.([...pendingFiles, ...selected])
        event.currentTarget.value = ''
      }} disabled={disabled} className="block w-full text-sm text-[#52627c] file:mr-3 file:rounded-lg file:border-0 file:bg-[#edf3ff] file:px-3 file:py-2 file:text-sm file:font-medium file:text-[#243d9a] hover:file:bg-[#e2ebff]" />
      <p className="text-xs text-[#8491a5]">Tối đa 20 MB mỗi tệp. Tệp mới được tải lên khi lưu biểu mẫu.</p>
    </>}
    {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    {(attachments.length > 0 || pendingFiles.length > 0) && <ul className="grid gap-2 sm:grid-cols-2">
      {attachments.map(file => <FileRow key={file.id} file={file} />)}
      {pendingFiles.map((file, index) => <FileRow key={`${file.name}:${file.lastModified}:${index}`} file={file} onRemove={!disabled ? () => onPendingFilesChange?.(pendingFiles.filter((_, fileIndex) => fileIndex !== index)) : undefined} />)}
    </ul>}
    {readOnly && attachments.length === 0 && !error && <p className="text-sm text-[#8998ae]">Chưa có tệp đính kèm.</p>}
  </div>
}
