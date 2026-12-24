import { beforeAll, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import RescheduleModal from './RescheduleModal'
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
  scheduledAt: '2026-12-23T10:00:00-03:00',
  duration: 60,
  status: AppointmentStatus.CONFIRMED,
}

const professionals = [
  { id: 'ana-martins', name: 'Dra. Ana Martins' },
  { id: 'carlos-oliveira', name: 'Dr. Carlos Oliveira' },
]

describe('RescheduleModal', () => {
  it('validates required fields', async () => {
    render(
      <RescheduleModal
        appointment={appointment}
        appointments={[appointment]}
        professionals={professionals}
        repository={{ listAppointments: vi.fn(), listProfessionals: vi.fn(), updateAppointment: vi.fn() }}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
      />,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Confirmar remarcação' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Profissional, data e horário são obrigatórios.')
  })

  it('submits a remarcacao and reports success', async () => {
    const updated = { ...appointment, scheduledAt: '2026-12-24T10:00:00-03:00' }
    const repository = {
      listAppointments: vi.fn(),
      listProfessionals: vi.fn(),
      updateAppointment: vi.fn().mockResolvedValue(updated),
    }
    const onSuccess = vi.fn()
    render(
      <RescheduleModal
        appointment={appointment}
        appointments={[appointment]}
        professionals={professionals}
        repository={repository}
        onClose={vi.fn()}
        onSuccess={onSuccess}
      />,
    )

    await userEvent.clear(screen.getByLabelText('Nova data'))
    await userEvent.type(screen.getByLabelText('Nova data'), '2026-12-24')
    await userEvent.click(screen.getByRole('button', { name: '10:00' }))
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar remarcação' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Consulta remarcada.')
    expect(onSuccess).toHaveBeenCalledWith(updated)
  })

  it('reports optimistic change and rolls back when repository fails', async () => {
    const onOptimisticChange = vi.fn()
    const onRollback = vi.fn()
    const repository = {
      listAppointments: vi.fn(),
      listProfessionals: vi.fn(),
      updateAppointment: vi.fn().mockRejectedValue(new Error('Falha simulada.')),
    }
    render(
      <RescheduleModal
        appointment={appointment}
        appointments={[appointment]}
        professionals={professionals}
        repository={repository}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        onOptimisticChange={onOptimisticChange}
        onRollback={onRollback}
      />,
    )

    await userEvent.clear(screen.getByLabelText('Nova data'))
    await userEvent.type(screen.getByLabelText('Nova data'), '2026-12-24')
    await userEvent.click(screen.getByRole('button', { name: '10:00' }))
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar remarcação' }))

    expect(onOptimisticChange).toHaveBeenCalled()
    expect(await screen.findByRole('alert')).toHaveTextContent('Falha simulada.')
    expect(onRollback).toHaveBeenCalledWith(appointment)
  })
})
