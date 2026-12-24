export const AppointmentStatus = {
  AWAITING_CONFIRMATION: 'AWAITING_CONFIRMATION',
  CONFIRMED: 'CONFIRMED',
  COMPLETED: 'COMPLETED',
  CANCELED: 'CANCELED',
  NO_SHOW: 'NO_SHOW',
} as const

export type AppointmentStatus = (typeof AppointmentStatus)[keyof typeof AppointmentStatus]

export interface Professional {
  id: string
  name: string
}

export interface Appointment {
  id: string
  patientName: string
  professionalId: string
  scheduledAt: string
  duration: number
  status: AppointmentStatus
  notes?: string
  context?: string
}

export const AppointmentAction = {
  CONFIRM: 'CONFIRM',
  RESCHEDULE: 'RESCHEDULE',
  COMPLETE: 'COMPLETE',
  NO_SHOW: 'NO_SHOW',
  CANCEL: 'CANCEL',
} as const

export type AppointmentAction = (typeof AppointmentAction)[keyof typeof AppointmentAction]

export type ProfessionalFilter = 'ALL' | string
export type StatusFilter = 'ALL' | AppointmentStatus
