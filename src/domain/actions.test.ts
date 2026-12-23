import { describe, expect, it } from 'vitest'
import { AppointmentAction, AppointmentStatus } from './types'
import type { Appointment } from './types'
import { compareWithNow, parseInstant } from './time'
import { getActionAvailability, getActionResultStatus, isStatusTransitionAllowed } from './actions'

const now = '2026-04-16T12:00:00Z'

function appointment(status: Appointment['status'], scheduledAt = '2026-04-16T13:00:00Z'): Appointment {
  return {
    id: 'appointment-1',
    patientName: 'Paciente ficticio',
    professionalId: 'professional-1',
    scheduledAt,
    duration: 60,
    status,
  }
}

describe('time relations', () => {
  it('distinguishes past, present and future', () => {
    expect(compareWithNow('2026-04-16T11:59:59Z', now)).toBe('PAST')
    expect(compareWithNow(now, now)).toBe('PRESENT')
    expect(compareWithNow('2026-04-16T12:00:01Z', now)).toBe('FUTURE')
  })

  it('rejects invalid instants', () => {
    expect(() => parseInstant('not-a-date')).toThrow()
  })
})

describe('action availability matrix', () => {
  const statuses = Object.values(AppointmentStatus)
  const actions = Object.values(AppointmentAction)

  it.each(statuses)('covers every status for all actions: %s', (status) => {
    for (const action of actions) {
      expect(getActionAvailability(appointment(status), action, now)).toHaveProperty('enabled')
    }
  })

  it('enables confirm only for awaiting and future', () => {
    expect(getActionAvailability(appointment(AppointmentStatus.AWAITING_CONFIRMATION), AppointmentAction.CONFIRM, now).enabled).toBe(true)
    expect(getActionAvailability(appointment(AppointmentStatus.CONFIRMED), AppointmentAction.CONFIRM, now).enabled).toBe(false)
    expect(getActionAvailability(appointment(AppointmentStatus.AWAITING_CONFIRMATION, '2026-04-16T12:00:00Z'), AppointmentAction.CONFIRM, now).enabled).toBe(false)
  })

  it('enables reschedule and cancel for all statuses except canceled and completed', () => {
    for (const status of statuses.filter((item) => item !== AppointmentStatus.CANCELED && item !== AppointmentStatus.COMPLETED)) {
      expect(getActionAvailability(appointment(status), AppointmentAction.RESCHEDULE, now).enabled).toBe(true)
      expect(getActionAvailability(appointment(status), AppointmentAction.CANCEL, now).enabled).toBe(true)
    }
    for (const status of [AppointmentStatus.CANCELED, AppointmentStatus.COMPLETED]) {
      expect(getActionAvailability(appointment(status), AppointmentAction.RESCHEDULE, now).enabled).toBe(false)
      expect(getActionAvailability(appointment(status), AppointmentAction.CANCEL, now).enabled).toBe(false)
    }
  })

  it('enables complete and no-show only for past awaiting or confirmed', () => {
    for (const status of [AppointmentStatus.AWAITING_CONFIRMATION, AppointmentStatus.CONFIRMED]) {
      expect(getActionAvailability(appointment(status, '2026-04-16T11:59:59Z'), AppointmentAction.COMPLETE, now).enabled).toBe(true)
      expect(getActionAvailability(appointment(status, '2026-04-16T11:59:59Z'), AppointmentAction.NO_SHOW, now).enabled).toBe(true)
    }
    expect(getActionAvailability(appointment(AppointmentStatus.AWAITING_CONFIRMATION, now), AppointmentAction.COMPLETE, now).enabled).toBe(false)
    expect(getActionAvailability(appointment(AppointmentStatus.AWAITING_CONFIRMATION, '2026-04-16T13:00:00Z'), AppointmentAction.NO_SHOW, now).enabled).toBe(false)
  })

  it('does not add present-time exceptions', () => {
    expect(getActionAvailability(appointment(AppointmentStatus.AWAITING_CONFIRMATION, now), AppointmentAction.COMPLETE, now).enabled).toBe(false)
    expect(getActionAvailability(appointment(AppointmentStatus.CONFIRMED, now), AppointmentAction.NO_SHOW, now).enabled).toBe(false)
  })
})

describe('status results and transitions', () => {
  it('maps allowed actions to result statuses', () => {
    expect(getActionResultStatus(AppointmentAction.CONFIRM)).toBe(AppointmentStatus.CONFIRMED)
    expect(getActionResultStatus(AppointmentAction.COMPLETE)).toBe(AppointmentStatus.COMPLETED)
    expect(getActionResultStatus(AppointmentAction.NO_SHOW)).toBe(AppointmentStatus.NO_SHOW)
    expect(getActionResultStatus(AppointmentAction.CANCEL)).toBe(AppointmentStatus.CANCELED)
    expect(getActionResultStatus(AppointmentAction.RESCHEDULE)).toBeNull()
  })

  it('allows only matching transitions', () => {
    const awaiting = appointment(AppointmentStatus.AWAITING_CONFIRMATION)
    expect(isStatusTransitionAllowed(awaiting, AppointmentAction.CONFIRM, AppointmentStatus.CONFIRMED, now)).toBe(true)
    expect(isStatusTransitionAllowed(awaiting, AppointmentAction.CONFIRM, AppointmentStatus.CANCELED, now)).toBe(false)

    const pastConfirmed = appointment(AppointmentStatus.CONFIRMED, '2026-04-16T11:00:00Z')
    expect(isStatusTransitionAllowed(pastConfirmed, AppointmentAction.COMPLETE, AppointmentStatus.COMPLETED, now)).toBe(true)
    expect(isStatusTransitionAllowed(pastConfirmed, AppointmentAction.NO_SHOW, AppointmentStatus.NO_SHOW, now)).toBe(true)
  })

  it('allows reschedule only without changing status', () => {
    const confirmed = appointment(AppointmentStatus.CONFIRMED)
    expect(isStatusTransitionAllowed(confirmed, AppointmentAction.RESCHEDULE, AppointmentStatus.CONFIRMED, now)).toBe(true)
    expect(isStatusTransitionAllowed(confirmed, AppointmentAction.RESCHEDULE, AppointmentStatus.CANCELED, now)).toBe(false)
  })

  it('allows cancellation for a status that is not canceled or completed', () => {
    const noShow = appointment(AppointmentStatus.NO_SHOW)
    expect(isStatusTransitionAllowed(noShow, AppointmentAction.CANCEL, AppointmentStatus.CANCELED, now)).toBe(true)

    const completed = appointment(AppointmentStatus.COMPLETED)
    expect(isStatusTransitionAllowed(completed, AppointmentAction.CANCEL, AppointmentStatus.CANCELED, now)).toBe(false)
  })
})
