import { useEffect, useState, type FormEvent } from 'react'
import ActionNotice from '@/components/ActionNotice'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import CompanyLogo from '@/components/CompanyLogo'
import FileAttachments from '@/components/FileAttachments'
import { listCompanies, listOpportunityContacts, listPipelines, listStages, saveRecord, uploadFileAttachment } from '@/services/crm'
import type { CompanyOption, Option, RecordItem } from '@/types/crm'


function OpportunityForm({ workspaceId, item, onSaved, onCancel }: {
  workspaceId: string; item: RecordItem | null; onSaved: () => void; onCancel: () => void
}) {
  const [pipelines, setPipelines] = useState<Option[]>([])
  const [stages, setStages] = useState<Option[]>([])
  const [referencesRevision, setReferencesRevision] = useState(0)
  const [referenceResult, setReferenceResult] = useState<{
    workspaceId: string
    revision: number
    contacts: Awaited<ReturnType<typeof listOpportunityContacts>>
    companies: CompanyOption[]
    error: string
  } | null>(null)
  const currentReferences = referenceResult?.workspaceId === workspaceId && referenceResult.revision === referencesRevision ? referenceResult : null
  const referencesLoading = !currentReferences
  const referencesError = currentReferences?.error ?? ''
  const contacts = currentReferences?.contacts ?? []
  const companies = currentReferences?.companies ?? []
  const [pipelineId, setPipelineId] = useState(String(item?.pipelineId ?? ''))
  const [stageId, setStageId] = useState(String(item?.stageId ?? ''))
  const [contactId, setContactId] = useState(String(item?.contactId ?? ''))
  const [companyId, setCompanyId] = useState(String(item?.companyId ?? ''))
  const [title, setTitle] = useState(String(item?.title ?? ''))
  const [value, setValue] = useState(String(item?.expectedValue ?? 0))
  const [probability, setProbability] = useState(String(item?.probability ?? 0))
  const [status, setStatus] = useState(String(item?.status ?? 'open'))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [pendingFiles, setPendingFiles] = useState<File[]>([])
  const [savedEntityId, setSavedEntityId] = useState<string | null>(item?.id ?? null)
  const [attachmentReload, setAttachmentReload] = useState(0)

  useEffect(() => {
    let active = true
    listPipelines(workspaceId)
      .then(data => { if (active) setPipelines(data) })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : 'Không thể tải quy trình.') })
    return () => { active = false }
  }, [workspaceId])
  useEffect(() => {
    let active = true
    Promise.all([listOpportunityContacts(workspaceId), listCompanies(workspaceId)])
      .then(([nextContacts, nextCompanies]) => {
        if (active) setReferenceResult({ workspaceId, revision: referencesRevision, contacts: nextContacts, companies: nextCompanies, error: '' })
      })
      .catch(e => { if (active) setReferenceResult({ workspaceId, revision: referencesRevision, contacts: [], companies: [], error: e instanceof Error ? e.message : 'Không thể tải khách hàng và công ty.' }) })
    return () => { active = false }
  }, [workspaceId, referencesRevision])
  useEffect(() => {
    if (!pipelineId) return
    let active = true
    listStages<Option>(pipelineId)
      .then(data => { if (active) setStages(data) })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : 'Không thể tải giai đoạn.') })
    return () => { active = false }
  }, [pipelineId])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || referencesLoading || referencesError) return
    if (!title.trim() || !pipelineId || !stageId) { setError('Vui lòng chọn quy trình, giai đoạn và nhập tiêu đề.'); return }
    setSaving(true); setError('')
    const body = { workspaceId, pipelineId, stageId, title: title.trim(), expectedValue: Number(value), probability: Number(probability), status, companyId: companyId || null, contactId: contactId || null, description: item?.description ?? null, expectedCloseDate: item?.expectedCloseDate ?? null }
    try {
      const currentId = savedEntityId ?? item?.id ?? undefined
      const saved = await saveRecord('opportunities', workspaceId, currentId, body)
      const entityId = currentId ?? saved.id
      setSavedEntityId(entityId)
      let failed = false
      for (const file of pendingFiles) {
        try {
          await uploadFileAttachment('opportunity', entityId, file)
          setPendingFiles(current => current.filter(candidate => candidate !== file))
          setAttachmentReload(current => current + 1)
        } catch (uploadError) {
          failed = true
          setError(uploadError instanceof Error ? `Đã lưu cơ hội nhưng không thể tải tệp "${file.name}": ${uploadError.message}` : `Không thể tải tệp "${file.name}".`)
        }
      }
      if (!failed) onSaved()
    }
    catch (e) { setError(e instanceof Error ? e.message : 'Không thể lưu cơ hội.') }
    finally { setSaving(false) }
  }
  return <form onSubmit={submit} className="mt-6 rounded-2xl border border-[#e2e8f4] bg-white p-6"><h2 className="mb-5 text-lg font-semibold">{item ? 'Chỉnh sửa' : 'Thêm'} cơ hội</h2><div className="grid gap-4 sm:grid-cols-2">
    <div className="space-y-2"><Label htmlFor="op-title">Tên cơ hội *</Label><Input id="op-title" required value={title} onChange={e => setTitle(e.target.value)} /></div>
    <div className="space-y-2"><Label htmlFor="op-pipeline">Quy trình *</Label><Select id="op-pipeline" required value={pipelineId} onValueChange={value => { setPipelineId(value); setStageId(''); setStages([]) }} options={[{ value: '', label: 'Chọn quy trình' }, ...pipelines.map(p => ({ value: p.id, label: p.name }))]} /></div>
    <div className="space-y-2"><Label htmlFor="op-stage">Giai đoạn *</Label><Select id="op-stage" required value={stageId} onValueChange={setStageId} options={[{ value: '', label: 'Chọn giai đoạn' }, ...stages.map(s => ({ value: s.id, label: s.name }))]} /></div>
    <div className="space-y-2"><Label htmlFor="op-contact">Khách hàng</Label><Select id="op-contact" value={contactId} onValueChange={setContactId} disabled={referencesLoading || !!referencesError} options={[{ value: '', label: referencesLoading ? 'Đang tải khách hàng...' : 'Không chọn' }, ...(contactId && !contacts.some(contact => contact.id === contactId) ? [{ value: contactId, label: referencesLoading ? 'Đang tải khách hàng...' : 'Khách hàng không còn trong danh sách', disabled: true }] : []), ...contacts.map(contact => ({ value: contact.id, label: contact.email ? `${contact.fullName} · ${contact.email}` : contact.fullName }))]} /></div>
    <div className="space-y-2"><Label htmlFor="op-company">Công ty</Label><Select id="op-company" value={companyId} onValueChange={setCompanyId} disabled={referencesLoading || !!referencesError} options={[{ value: '', label: referencesLoading ? 'Đang tải công ty...' : 'Không chọn' }, ...(companyId && !companies.some(company => company.id === companyId) ? [{ value: companyId, label: 'Công ty không còn trong danh sách', disabled: true }] : []), ...companies.map(company => ({ value: company.id, label: company.name, icon: <CompanyLogo website={company.website} sizeClass="size-7" /> }))]} /></div>
    <div className="space-y-2"><Label htmlFor="op-status">Trạng thái</Label><Select id="op-status" value={status} onValueChange={setStatus} options={[{ value: 'open', label: 'Đang mở' }, { value: 'won', label: 'Thành công' }, { value: 'lost', label: 'Không thành công' }]} /></div>
    <div className="space-y-2"><Label htmlFor="op-value">Giá trị dự kiến *</Label><Input id="op-value" type="number" required min="0" step="any" value={value} onChange={e => setValue(e.target.value)} /></div>
    <div className="space-y-2"><Label htmlFor="op-probability">Xác suất (%) *</Label><Input id="op-probability" type="number" required min="0" max="100" step="1" value={probability} onChange={e => setProbability(e.target.value)} /></div>
    <FileAttachments entityType="opportunity" entityId={savedEntityId ?? item?.id ?? null} pendingFiles={pendingFiles} onPendingFilesChange={setPendingFiles} reloadKey={attachmentReload} disabled={saving} />
  </div>{pipelines.length === 0 && <p className="mt-4 text-sm text-slate-500">Tạo quy trình và giai đoạn trước khi thêm cơ hội.</p>}{referencesError && <p role="alert" className="mt-4 text-sm text-red-700">Không thể tải khách hàng và công ty: {referencesError} <button type="button" className="underline" onClick={() => setReferencesRevision(current => current + 1)}>Thử lại</button></p>}<ActionNotice error={error} onDismiss={() => setError('')} /><div className="mt-5 flex gap-2"><Button disabled={saving || referencesLoading || !!referencesError} className="bg-[#243d9a] text-white hover:bg-[#1c327f]">{saving ? 'Đang lưu...' : 'Lưu'}</Button><Button type="button" variant="outline" onClick={onCancel}>Hủy</Button></div></form>
}

export default OpportunityForm
