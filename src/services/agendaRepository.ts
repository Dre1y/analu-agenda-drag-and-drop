import type { Appointment, Professional } from '@/domain/types'

export type AppointmentUpdate = Partial<Pick<Appointment, 'patientName' | 'professionalId' | 'scheduledAt' | 'duration' | 'status' | 'notes'>>

export interface AgendaRepository {
  listAppointments(): Promise<Appointment[]>
  listProfessionals(): Promise<Professional[]>
  updateAppointment(id: string, update: AppointmentUpdate): Promise<Appointment>
}
