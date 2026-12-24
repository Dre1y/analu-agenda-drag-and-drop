import { useEffect, useRef } from 'react'
import type { Appointment, Professional } from '@/domain/types'

interface Props {
  appointment: Appointment
  professionals: Professional[]
  submitting?: boolean
  error?: string
  onClose: () => void
  onConfirm: () => void
}

function civilDate(value: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(value))
}

function civilTime(value: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

export default function CancelAppointmentDialog({
  appointment,
  professionals,
  submitting = false,
  error,
  onClose,
  onConfirm,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="cancel-dialog"
      aria-labelledby="cancel-title"
      aria-describedby="cancel-description"
      onCancel={(event) => {
        event.preventDefault()
        if (!submitting) onClose()
      }}
    >
      <h2 id="cancel-title">Cancelar consulta?</h2>
      <p id="cancel-description">Esta ação cancelará a consulta selecionada.</p>
      <section className="cancel-summary">
        <strong>{appointment.patientName}</strong>
        <span>{professionals.find((item) => item.id === appointment.professionalId)?.name}</span>
        <span>{civilDate(appointment.scheduledAt)} às {civilTime(appointment.scheduledAt)}</span>
      </section>
      {error && <p role="alert" className="form-error">{error}</p>}
      <footer>
        <button type="button" disabled={submitting} onClick={onClose}>Voltar</button>
        <button type="button" disabled={submitting} onClick={onConfirm}>
          {submitting ? 'Cancelando…' : 'Confirmar cancelamento'}
        </button>
      </footer>
    </dialog>
  )
}
