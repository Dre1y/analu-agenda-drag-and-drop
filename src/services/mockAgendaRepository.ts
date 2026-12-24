import { AppointmentAction } from '@/domain/types'
import type { Appointment } from '@/domain/types'
import { getActionAvailability, isStatusTransitionAllowed } from '@/domain/actions'
import { mockAppointments, mockProfessionals } from '@/mocks/appointments'
import type { AgendaRepository, AppointmentUpdate } from './agendaRepository'

export interface MockApiConfig {
  latencyMs?: number
  failureRate?: number
  failNextRequests?: number
}

function inferAction(previous: Appointment, next: AppointmentUpdate): AppointmentAction | null {
  if (next.status === undefined || next.status === previous.status) {
    return next.scheduledAt !== undefined || next.professionalId !== undefined
      ? AppointmentAction.RESCHEDULE
      : null
  }

  switch (next.status) {
    case 'CONFIRMED':
      return AppointmentAction.CONFIRM
    case 'COMPLETED':
      return AppointmentAction.COMPLETE
    case 'NO_SHOW':
      return AppointmentAction.NO_SHOW
    case 'CANCELED':
      return AppointmentAction.CANCEL
    default:
      return null
  }
}

export class MockAgendaRepository implements AgendaRepository {
  private appointments: Appointment[]
  private readonly latencyMs: number
  private readonly failureRate: number
  private failuresRemaining: number

  constructor(config: MockApiConfig = {}) {
    this.appointments = structuredClone(mockAppointments)
    this.latencyMs = config.latencyMs ?? 350
    this.failureRate = config.failureRate ?? 0
    this.failuresRemaining = config.failNextRequests ?? 0
  }

  async listAppointments(): Promise<Appointment[]> {
    await this.request()
    return structuredClone(this.appointments)
  }

  async listProfessionals() {
    await this.request()
    return structuredClone(mockProfessionals)
  }

  async updateAppointment(id: string, update: AppointmentUpdate): Promise<Appointment> {
    await this.request()
    const previous = this.appointments.find((appointment) => appointment.id === id)
    if (!previous) throw new Error('Consulta não encontrada.')

    const next = { ...previous, ...update }
    const action = inferAction(previous, update)
    if (action) {
      if (!getActionAvailability(previous, action, new Date()).enabled) {
        throw new Error('A ação não está disponível para esta consulta.')
      }
      if (update.status !== undefined && update.status !== previous.status) {
        if (!isStatusTransitionAllowed(previous, action, update.status, new Date())) {
          throw new Error('Transição de status inválida.')
        }
      } else if (action === AppointmentAction.RESCHEDULE && next.status !== previous.status) {
        throw new Error('Remarcação não pode alterar o status da consulta.')
      }
    } else if (Object.keys(update).some((key) => key !== 'patientName' && key !== 'duration')) {
      throw new Error('Atualização não possui uma ação válida.')
    }

    if (action === AppointmentAction.RESCHEDULE) {
      const conflict = this.appointments.some((appointment) =>
        appointment.id !== id
        && appointment.professionalId === next.professionalId
        && Date.parse(appointment.scheduledAt) === Date.parse(next.scheduledAt),
      )
      if (conflict) {
        throw new Error('O profissional já possui uma consulta neste horário.')
      }
    }

    this.appointments = this.appointments.map((appointment) =>
      appointment.id === id ? next : appointment,
    )
    return structuredClone(next)
  }

  reset(): void {
    this.appointments = structuredClone(mockAppointments)
  }

  configureFailures(failNextRequests: number): void {
    this.failuresRemaining = Math.max(0, failNextRequests)
  }

  private async request(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, this.latencyMs))
    if (this.failuresRemaining > 0) {
      this.failuresRemaining -= 1
      throw new Error('Falha simulada da API.')
    }
    if (this.failureRate > 0 && Math.random() < this.failureRate) {
      throw new Error('Falha simulada da API.')
    }
  }
}
