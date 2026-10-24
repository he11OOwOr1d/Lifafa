'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { validateWedding } from '@/lib/wedding-validation'

export function WeddingForm() {
  const router = useRouter()
  const [values, setValues] = useState({
    brideName: '',
    groomName: '',
    weddingDate: '',
    city: '',
    title: '',
    dateUndecided: false,
  })
  const [customTitle, setCustomTitle] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const suggested =
    values.brideName.trim() && values.groomName.trim()
      ? `${values.brideName.trim()} & ${values.groomName.trim()}’s Wedding`
      : 'Our Wedding Celebration'
  const title = customTitle ? values.title : suggested
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = { ...values, title }
    const checked = validateWedding(data)
    setErrors(checked.errors)
    if (!checked.value) return
    setError('')
    setPending(true)
    try {
      const response = await fetch('/api/v1/app/weddings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      const body = await response.json()
      if (response.status === 401) {
        router.replace('/sign-in')
        return
      }
      if (!response.ok) {
        setErrors(body.errors || {})
        setError(body.error || 'Please check the highlighted fields.')
        return
      }
      router.replace('/onboarding/success')
      router.refresh()
    } catch {
      setError('Connection interrupted. Your details are preserved. Please try again.')
    } finally {
      setPending(false)
    }
  }
  function field(
    key: 'brideName' | 'groomName' | 'city' | 'title' | 'weddingDate',
    label: string,
    placeholder: string,
    required = true,
    hint = '',
  ) {
    return (
      <div>
        <label className="text-ink mb-2 block text-sm font-semibold" htmlFor={key}>
          {label}
          {required ? ' *' : ' (Optional)'}
        </label>
        <input
          id={key}
          name={key}
          type={key === 'weddingDate' ? 'date' : 'text'}
          required={required}
          disabled={pending || (key === 'weddingDate' && values.dateUndecided)}
          maxLength={key === 'title' ? 160 : key === 'city' ? 120 : 100}
          value={key === 'title' ? title : values[key]}
          onChange={(event) => {
            if (key === 'title') setCustomTitle(true)
            setValues({ ...values, [key]: event.target.value })
            setErrors({ ...errors, [key]: '' })
          }}
          placeholder={placeholder}
          aria-invalid={Boolean(errors[key])}
          aria-describedby={`${key}-hint`}
          className="bg-surface-low border-border focus:border-plum min-h-12 w-full rounded-lg border px-4 disabled:opacity-50"
        />
        <p
          id={`${key}-hint`}
          className={`mt-2 text-xs ${errors[key] ? 'text-error' : 'text-ink-subtle'}`}
        >
          {errors[key] || hint}
        </p>
      </div>
    )
  }
  return (
    <form
      noValidate
      onSubmit={submit}
      className="border-border bg-surface-white relative space-y-6 rounded-xl border p-6 shadow-md sm:p-10"
      aria-busy={pending}
    >
      <span
        aria-hidden="true"
        className="bg-teal absolute -top-2 left-1/2 h-3 w-12 -translate-x-1/2 rounded-full"
      />
      <div className="grid gap-6 sm:grid-cols-2">
        {field(
          'brideName',
          'Bride’s full name',
          'e.g., Ananya Sharma',
          true,
          'Appears on your wedding space.',
        )}
        {field(
          'groomName',
          'Groom’s full name',
          'e.g., Arjun Mehta',
          true,
          'Celebrate your new beginning together.',
        )}
      </div>
      <div>
        {field('weddingDate', 'Wedding date', '', !values.dateUndecided)}
        <label className="bg-surface-low mt-3 flex cursor-pointer items-start gap-3 rounded-lg p-3 text-sm">
          <input
            type="checkbox"
            checked={values.dateUndecided}
            disabled={pending}
            onChange={(e) => {
              setValues({ ...values, dateUndecided: e.target.checked })
              setErrors({ ...errors, weddingDate: '' })
            }}
            className="accent-plum mt-1 size-4"
          />
          <span>
            <strong className="block font-semibold">Date not decided yet</strong>
            <span className="text-ink-muted mt-1 block text-xs">
              You can decide with your family later.
            </span>
          </span>
        </label>
      </div>
      {field('city', 'Wedding city', 'e.g., Jaipur, Rajasthan', false)}
      {field(
        'title',
        'Wedding space name',
        '',
        true,
        'Auto-suggested from your names. Make it your own.',
      )}
      <div className="bg-surface-low rounded-lg p-4">
        <p className="text-teal text-sm font-semibold">Your wedding space is private</p>
        <p className="text-ink-muted mt-1 text-xs leading-relaxed">
          Nothing is public or searchable. You choose who joins.
        </p>
      </div>
      {error && (
        <p role="alert" className="bg-error-soft text-error rounded-lg p-3 text-sm">
          {error}
        </p>
      )}
      <button disabled={pending} className="btn-primary min-h-13 w-full disabled:opacity-60">
        {pending ? 'Creating your wedding space…' : 'Create wedding space →'}
      </button>
      <p className="text-ink-muted text-center text-xs leading-relaxed">
        You’ll be the Admin and can invite your organising team later.
      </p>
    </form>
  )
}
