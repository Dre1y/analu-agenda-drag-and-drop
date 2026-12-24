import { beforeAll, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CancelAppointmentDialog from './CancelAppointmentDialog'
import { AppointmentStatus } from '@/domain/types'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
})

const appointment = {
  id: 'appointment-1',
  patientName: 'Paciente Fictício',
  professionalId: 'ana-martins',
  scheduledAt: '2026-12-24T10:00:00-03:00',
  duration: 60,
  status: AppointmentStatus.CONFIRMED,
}

const professionals = [{ id: 'ana-martins', name: 'Dra. Ana Martins' }]

describe('CancelAppointmentDialog', () => {
  it('allows aborting cancellation', async () => {
    const onClose = vi.fn()
    render(
      <CancelAppointmentDialog appointment={appointment} professionals={professionals} onClose={onClose} onConfirm={vi.fn()} />,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('confirms cancellation', async () => {
    const onConfirm = vi.fn()
    render(
      <CancelAppointmentDialog appointment={appointment} professionals={professionals} onClose={vi.fn()} onConfirm={onConfirm} />,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Confirmar cancelamento' }))
    expect(onConfirm).toHaveBeenCalledOnce()
  })

  it('shows an error and keeps the dialog open', () => {
    render(
      <CancelAppointmentDialog appointment={appointment} professionals={professionals} error="Falha simulada" onClose={vi.fn()} onConfirm={vi.fn()} />,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('Falha simulada')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})
