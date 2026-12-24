import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { Appointment, Professional } from '@/domain/types'
import type { AgendaRepository } from '@/services'

interface Props {
  appointment: Appointment
  appointments: Appointment[]
  professionals: Professional[]
  repository: AgendaRepository
  onClose: () => void
  onSuccess: (appointment: Appointment) => void
  onOptimisticChange?: (appointment: Appointment) => void
  onRollback?: (appointment: Appointment) => void
}

const availableTimes = ['08:30', '10:00', '11:30', '14:00', '15:30', '17:00']

function civilDateFromInstant(value: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(value))
  const get = (type: string) => parts.find((part) => part.type === type)?.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

export default function RescheduleModal({
  appointment,
  appointments,
  professionals,
  repository,
  onClose,
  onSuccess,
  onOptimisticChange,
  onRollback,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [professionalId, setProfessionalId] = useState(appointment.professionalId)
  const [date, setDate] = useState(civilDateFromInstant(appointment.scheduledAt))
  const [time, setTime] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
    return () => {
      if (dialog?.open) dialog.close()
    }
  }, [])

  const occupied = (slot: string) => appointments.some((item) =>
    item.id !== appointment.id
    && item.professionalId === professionalId
    && civilDateFromInstant(item.scheduledAt) === date
    && new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(item.scheduledAt)) === slot,
  )

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!professionalId || !date || !time) {
      setError('Profissional, data e horário são obrigatórios.')
      return
    }
    if (occupied(time)) {
      setError('Este horário não está disponível.')
      return
    }
    setSubmitting(true)
    setError('')
    const optimistic = {
      ...appointment,
      professionalId,
      scheduledAt: `${date}T${time}:00-03:00`,
      notes,
    }
    onOptimisticChange?.(optimistic)
    try {
      const updated = await repository.updateAppointment(appointment.id, {
        professionalId,
        scheduledAt: `${date}T${time}:00-03:00`,
        notes,
      })
      setSuccess('Consulta remarcada.')
      onSuccess(updated)
    } catch (cause) {
      onRollback?.(appointment)
      setError(cause instanceof Error ? cause.message : 'Não foi possível remarcar.')
    } finally {
      setSubmitting(false)
    }
  }

  function close() {
    dialogRef.current?.close()
    onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      className="reschedule-dialog"
      aria-labelledby="reschedule-title"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
    >
      <form onSubmit={submit}>
        <header>
          <div>
            <h2 id="reschedule-title">Remarcar consulta</h2>
            <p>Escolha o novo profissional, data e horário.</p>
          </div>
          <button type="button" aria-label="Fechar" onClick={close}>×</button>
        </header>
        <section className="appointment-summary">
          <div>
            <small>Consulta atual</small>
            <strong>{appointment.patientName}</strong>
            <span>{professionals.find((item) => item.id === appointment.professionalId)?.name}</span>
            <span>{civilDateFromInstant(appointment.scheduledAt)} · {new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(new Date(appointment.scheduledAt))}</span>
          </div>
          <div className="appointment-summary-new">
            <small>Novo horário</small>
            <strong>{appointment.patientName}</strong>
            <span>{professionals.find((item) => item.id === professionalId)?.name}</span>
            <span>{date ? `${date.split('-').reverse().join('/')} · ${time || '--:--'}` : 'Selecione data e horário'}</span>
          </div>
        </section>
        <div className="reschedule-fields">
          <div className="reschedule-main-fields">
            <label>Profissional
              <select value={professionalId} onChange={(event) => setProfessionalId(event.target.value)}>
                {professionals.map((professional) => <option key={professional.id} value={professional.id}>{professional.name}</option>)}
              </select>
            </label>
            <label>Nova data
              <input type="date" value={date} onChange={(event) => { setDate(event.target.value); setTime('') }} />
            </label>
          </div>
          <fieldset className="reschedule-times">
            <legend>Horários disponíveis</legend>
            <div className="time-slots">
              {availableTimes.map((slot) => (
                <button
                  type="button"
                  key={slot}
                  disabled={occupied(slot)}
                  aria-pressed={time === slot}
                  onClick={() => setTime(slot)}
                >
                  {slot}
                </button>
              ))}
            </div>
          </fieldset>
          <label>Observação
            <textarea value={notes} onChange={(event) => setNotes(event.target.value)} />
          </label>
        </div>
        {error && <p role="alert" className="form-error">{error}</p>}
        {success && <p role="status" className="form-success">{success}</p>}
        <footer>
          <button type="button" onClick={close}>Voltar</button>
          <button type="submit" disabled={submitting}>{submitting ? 'Remarcando…' : 'Confirmar remarcação'}</button>
        </footer>
      </form>
    </dialog>
  )
}
