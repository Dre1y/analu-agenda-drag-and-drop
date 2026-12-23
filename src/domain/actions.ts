import { AppointmentAction, AppointmentStatus } from './types'
import type { Appointment } from './types'
import { compareWithNow } from './time'

export interface ActionAvailability {
  enabled: boolean
  reason?: string
}

export function getActionAvailability(
  appointment: Appointment,
  action: AppointmentAction,
  now: string | number | Date,
): ActionAvailability {
  const relation = compareWithNow(appointment.scheduledAt, now)
  const { status } = appointment

  switch (action) {
    case AppointmentAction.CONFIRM:
      if (status !== AppointmentStatus.AWAITING_CONFIRMATION) {
        return disabled('Confirmar disponível apenas para consultas aguardando confirmação.')
      }
      if (relation !== 'FUTURE') {
        return disabled('A consulta precisa estar em um horário futuro.')
      }
      return enabled()
    case AppointmentAction.RESCHEDULE:
      if (status === AppointmentStatus.CANCELED || status === AppointmentStatus.COMPLETED) {
        return disabled('Consultas canceladas ou realizadas não podem ser remarcadas.')
      }
      return enabled()
    case AppointmentAction.CANCEL:
      if (status === AppointmentStatus.CANCELED || status === AppointmentStatus.COMPLETED) {
        return disabled('Consultas canceladas ou realizadas não podem ser canceladas.')
      }
      return enabled()
    case AppointmentAction.COMPLETE:
    case AppointmentAction.NO_SHOW:
      if (relation !== 'PAST') {
        return disabled('A consulta precisa já ter passado.')
      }
      if (status !== AppointmentStatus.AWAITING_CONFIRMATION && status !== AppointmentStatus.CONFIRMED) {
        return disabled('Ação disponível apenas para consultas aguardando confirmação ou confirmadas.')
      }
      return enabled()
  }
}

export function getActionResultStatus(
  action: AppointmentAction,
): AppointmentStatus | null {
  switch (action) {
    case AppointmentAction.CONFIRM:
      return AppointmentStatus.CONFIRMED
    case AppointmentAction.COMPLETE:
      return AppointmentStatus.COMPLETED
    case AppointmentAction.NO_SHOW:
      return AppointmentStatus.NO_SHOW
    case AppointmentAction.CANCEL:
      return AppointmentStatus.CANCELED
    case AppointmentAction.RESCHEDULE:
      return null
  }
}

export function isStatusTransitionAllowed(
  appointment: Appointment,
  action: AppointmentAction,
  toStatus: AppointmentStatus,
  now: string | number | Date,
): boolean {
  if (!getActionAvailability(appointment, action, now).enabled) return false

  if (action === AppointmentAction.RESCHEDULE) {
    return toStatus === appointment.status
  }
  return getActionResultStatus(action) === toStatus
}

function enabled(): ActionAvailability {
  return { enabled: true }
}

function disabled(reason: string): ActionAvailability {
  return { enabled: false, reason }
}
