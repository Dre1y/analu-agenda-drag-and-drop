import { describe, expect, it } from 'vitest'
import { AppointmentStatus } from '@/domain/types'
import { mockAppointments, mockProfessionals } from '@/mocks/appointments'
import { MockAgendaRepository } from './mockAgendaRepository'

describe('MockAgendaRepository', () => {
  it('lists at least two professionals and thirty appointments', async () => {
    const repository = new MockAgendaRepository({ latencyMs: 0 })

    expect((await repository.listProfessionals()).length).toBeGreaterThanOrEqual(2)
    expect((await repository.listAppointments()).length).toBeGreaterThanOrEqual(30)
    expect(mockProfessionals.map((professional) => professional.name)).toEqual([
      'Dra. Ana Martins',
      'Dr. Carlos Oliveira',
    ])
  })

  it('updates an appointment', async () => {
    const repository = new MockAgendaRepository({ latencyMs: 0 })
    const appointment = mockAppointments.find((item) =>
      item.status === AppointmentStatus.AWAITING_CONFIRMATION
      && Date.parse(item.scheduledAt) > Date.now(),
    )!

    const updated = await repository.updateAppointment(appointment.id, {
      status: AppointmentStatus.CONFIRMED,
    })

    expect(updated.status).toBe(AppointmentStatus.CONFIRMED)
  })

  it('simulates a configured failure', async () => {
    const repository = new MockAgendaRepository({ latencyMs: 0, failNextRequests: 1 })

    await expect(repository.listAppointments()).rejects.toThrow('Falha simulada da API.')
  })

  it('can be reset to mock data', async () => {
    const repository = new MockAgendaRepository({ latencyMs: 0 })
    const appointment = mockAppointments.find((item) =>
      item.status === AppointmentStatus.AWAITING_CONFIRMATION
      && Date.parse(item.scheduledAt) > Date.now(),
    )!
    await repository.updateAppointment(appointment.id, { status: AppointmentStatus.CONFIRMED })

    repository.reset()

    const resetAppointment = (await repository.listAppointments()).find((item) => item.id === appointment.id)!
    expect(resetAppointment.status).toBe(appointment.status)
  })

  it('rejects rescheduling to an occupied professional slot', async () => {
    const repository = new MockAgendaRepository({ latencyMs: 0 })
    const source = mockAppointments.find((appointment) =>
      appointment.status !== AppointmentStatus.CANCELED
      && appointment.status !== AppointmentStatus.COMPLETED,
    )!
    const destination = mockAppointments.find((appointment) =>
      appointment.id !== source.id
      && appointment.professionalId === source.professionalId
      && appointment.scheduledAt !== source.scheduledAt,
    )!

    await expect(repository.updateAppointment(source.id, {
      professionalId: destination.professionalId,
      scheduledAt: destination.scheduledAt,
    })).rejects.toThrow('O profissional já possui uma consulta neste horário.')
  })
})
