'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { familyCsvTemplate, type ImportRow } from '@/lib/families/csv'
import type { FamilyImportPreview, ImportResult } from '@/lib/families/service'
export function downloadCsv(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' })),
    a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function FamilyImport({
  busy,
  setBusy,
  onClose,
}: {
  busy: boolean
  setBusy: (v: boolean) => void
  onClose: () => void
}) {
  const router = useRouter(),
    [file, setFile] = useState<File | null>(null),
    [csvText, setCsvText] = useState(''),
    [preview, setPreview] = useState<FamilyImportPreview | null>(null),
    [selected, setSelected] = useState<number[]>([]),
    [allowed, setAllowed] = useState<number[]>([]),
    [result, setResult] = useState<ImportResult | null>(null),
    [error, setError] = useState('')
  async function inspect() {
    if ((!file && !csvText.trim()) || busy) return
    setError('')
    if (file && !csvText.trim() && file.size > 1048576) {
      setError('Choose a CSV file up to 1 MB.')
      return
    }
    setBusy(true)
    try {
      const response = await fetch('/api/v1/app/families/imports', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ csv: csvText.trim() ? csvText : await file!.text() }),
        }),
        data = await response.json()
      if (!response.ok) {
        setError(data.error)
        return
      }
      setPreview(data)
      setSelected(data.rows.filter((r: ImportRow) => r.input).map((r: ImportRow) => r.row))
      setAllowed([])
    } catch {
      setError('Unable to preview the file. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  async function commit() {
    if (!preview || busy) return
    setBusy(true)
    setError('')
    try {
      const response = await fetch(`/api/v1/app/families/imports/${preview.id}/commit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rows: selected, duplicateRows: allowed }),
        }),
        data = await response.json()
      if (!response.ok) {
        setError(data.error)
        return
      }
      setResult(data)
      router.refresh()
    } catch {
      setError('Import confirmation could not be received. Retry to check the same import safely.')
    } finally {
      setBusy(false)
    }
  }
  const warnings = preview?.rows.filter((r) => r.warnings.length).length || 0,
    needsConfirmation = preview?.rows.some(
      (r) => selected.includes(r.row) && r.warnings.length && !allowed.includes(r.row),
    )
  return (
    <>
      <div className="space-y-5 p-5 sm:p-7">
        <ol className="flex flex-wrap gap-4 text-xs" aria-label="Import steps">
          <li className={!preview ? 'text-plum font-semibold' : 'text-ink-subtle'}>1. Upload</li>
          <li className={preview && !result ? 'text-plum font-semibold' : 'text-ink-subtle'}>
            2. Preview & confirm
          </li>
          <li className={result ? 'text-plum font-semibold' : 'text-ink-subtle'}>3. Results</li>
        </ol>
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-800">
            {error}
          </p>
        )}
        {result ? (
          <>
            <h3 className="display text-plum text-2xl">Import complete</h3>
            <p role="status" className="bg-teal-soft text-teal rounded-lg p-4 text-sm">
              {result.imported} imported · {result.skipped} skipped · {result.failed} failed
            </p>
            <p className="text-ink-muted text-sm">
              Assign events to imported families before sharing. No invitations were sent.
            </p>
            <ul className="max-h-72 space-y-2 overflow-y-auto text-xs">
              {result.details.map((d) => (
                <li key={d.row}>
                  Row {d.row}: {d.state.toLowerCase()} — {d.message}
                </li>
              ))}
            </ul>
          </>
        ) : preview ? (
          <>
            <p className="text-ink-muted text-sm">
              {preview.rows.filter((r) => r.input).length} valid ·{' '}
              {preview.rows.filter((r) => !r.input).length} invalid · {warnings} duplicate{' '}
              {warnings === 1 ? 'warning' : 'warnings'}. Invalid rows are excluded. Nothing is saved
              until you confirm.
            </p>
            <p className="text-ink-subtle text-xs">
              Tags use | between values. Events can be assigned after import.
            </p>
            <div className="max-h-[55dvh] space-y-3 overflow-y-auto">
              {preview.rows.map((row) => (
                <div
                  key={row.row}
                  className={`rounded-lg border p-4 ${row.errors.length ? 'border-red-200 bg-red-50' : 'border-border bg-surface-low'}`}
                >
                  <label className="flex min-h-11 items-start gap-3 text-sm">
                    <input
                      type="checkbox"
                      disabled={!row.input || busy}
                      checked={selected.includes(row.row)}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? [...selected, row.row]
                            : selected.filter((n) => n !== row.row),
                        )
                      }
                    />
                    <span className="min-w-0">
                      <strong>
                        Row {row.row}: {row.familyName || 'Unnamed family'}
                      </strong>
                      <span className="text-ink-muted mt-2 block text-xs break-words">
                        {row.contactName} · {row.phone} · {row.email || 'No email'}
                      </span>
                    </span>
                  </label>
                  {row.errors.map((message) => (
                    <p key={message} className="mt-2 text-xs text-red-800">
                      {message}
                    </p>
                  ))}
                  {row.warnings.map((message) => (
                    <p key={message} className="mt-2 text-xs text-amber-900">
                      {message}
                    </p>
                  ))}
                  {row.warnings.length > 0 && row.input && (
                    <label className="mt-3 flex min-h-11 items-start gap-3 text-xs">
                      <input
                        type="checkbox"
                        disabled={busy}
                        checked={allowed.includes(row.row)}
                        onChange={(e) =>
                          setAllowed(
                            e.target.checked
                              ? [...allowed, row.row]
                              : allowed.filter((n) => n !== row.row),
                          )
                        }
                      />
                      Import CSV row {row.row} as a separate family despite duplicate warnings
                    </label>
                  )}
                </div>
              ))}
            </div>
            {needsConfirmation && (
              <p className="text-xs text-amber-900">
                Confirm each selected duplicate row or exclude it before importing.
              </p>
            )}
          </>
        ) : (
          <>
            <p className="text-ink-muted text-sm">
              Upload up to 1,000 rows in a CSV file of at most 1 MB. Required columns: familyName,
              contactName, phone. Optional: email, tags, notes.
            </p>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => downloadCsv(familyCsvTemplate, 'lifafa-families-template.csv')}
            >
              Download CSV template
            </button>
            <label className="event-label">
              Choose CSV file
              <input
                disabled={busy}
                className="event-input"
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null)
                  setCsvText('')
                  setError('')
                }}
              />
            </label>
            <details className="border-border rounded-lg border p-4">
              <summary className="text-plum cursor-pointer text-sm font-semibold">
                Or paste CSV text
              </summary>
              <label className="event-label mt-4">
                CSV content
                <textarea
                  className="event-input min-h-40 font-mono text-xs"
                  maxLength={1048576}
                  disabled={busy}
                  value={csvText}
                  placeholder="familyName,contactName,phone,email,tags,notes"
                  onChange={(e) => {
                    setCsvText(e.target.value)
                    setError('')
                  }}
                />
              </label>
              <p className="text-ink-subtle mt-3 text-xs">
                Pasted CSV replaces the selected file for this preview.
              </p>
            </details>
            <p className="text-ink-subtle text-xs">
              Phone numbers must include country calling codes. Separate tags with |. Imported
              records have no assigned events.
            </p>
          </>
        )}
      </div>
      <div className="event-actions">
        {result ? (
          <button className="btn-primary" onClick={onClose}>
            View families
          </button>
        ) : preview ? (
          <>
            <button
              disabled={busy}
              className="btn-secondary"
              onClick={() => {
                setPreview(null)
                setError('')
              }}
            >
              Back to upload
            </button>
            <button
              disabled={busy || !selected.length || Boolean(needsConfirmation)}
              className="btn-primary"
              onClick={() => void commit()}
            >
              {busy
                ? 'Importing…'
                : `Confirm & import ${selected.length} ${selected.length === 1 ? 'record' : 'records'}`}
            </button>
          </>
        ) : (
          <>
            <button disabled={busy} className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              disabled={busy || (!file && !csvText.trim())}
              className="btn-primary"
              onClick={() => void inspect()}
            >
              {busy ? 'Validating…' : 'Preview CSV'}
            </button>
          </>
        )}
      </div>
    </>
  )
}
