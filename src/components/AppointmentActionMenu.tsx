import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { getActionAvailability } from '@/domain/actions'
import { AppointmentAction } from '@/domain/types'
import type { Appointment } from '@/domain/types'

interface Props {
  appointment: Appointment
  open: boolean
  onOpenChange: (open: boolean) => void
  now?: Date
  onAction?: (action: AppointmentAction) => void
}

const actions = [
  { action: AppointmentAction.CONFIRM, label: 'Confirmar consulta' },
  { action: AppointmentAction.RESCHEDULE, label: 'Remarcar consulta' },
  { action: AppointmentAction.COMPLETE, label: 'Marcar como realizada' },
  { action: AppointmentAction.NO_SHOW, label: 'Não compareceu' },
  { action: AppointmentAction.CANCEL, label: 'Cancelar consulta' },
]

export default function AppointmentActionMenu({
  appointment,
  open,
  onOpenChange,
  now,
  onAction,
}: Props) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState({ top: 0, left: 0 })
  const [defaultNow] = useState(() => new Date())
  const referenceNow = now ?? defaultNow
  const availability = useMemo(() => actions.map((item) => ({
    ...item,
    availability: getActionAvailability(appointment, item.action, referenceNow),
  })), [appointment, referenceNow])

  function enabledIndexes() {
    return availability.flatMap((item, index) => item.availability.enabled ? [index] : [])
  }

  function positionMenu() {
    const trigger = triggerRef.current
    const menu = menuRef.current
    if (!trigger || !menu) return
    const rect = trigger.getBoundingClientRect()
    const menuRect = menu.getBoundingClientRect()
    const gap = 6
    let top = rect.bottom + gap
    if (top + menuRect.height > window.innerHeight - 8) top = rect.top - menuRect.height - gap
    top = Math.max(8, Math.min(top, window.innerHeight - menuRect.height - 8))
    let left = rect.right - menuRect.width
    left = Math.max(8, Math.min(left, window.innerWidth - menuRect.width - 8))
    setPosition({ top, left })
  }

  useLayoutEffect(() => {
    if (open) positionMenu()
  }, [open])

  useEffect(() => {
    if (!open) return
    const enabled = availability.flatMap((item, index) => item.availability.enabled ? [index] : [])
    const first = enabled[0]
    if (first !== undefined) {
      menuRef.current?.querySelector<HTMLElement>(`[data-index="${first}"]`)?.focus()
    } else {
      menuRef.current?.focus()
    }

    const onResize = () => positionMenu()
    const onScroll = () => positionMenu()
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) {
        onOpenChange(false)
        const element = target instanceof Element ? target : null
        const isInteractiveOutside = element?.closest(
          'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        )
        if (!isInteractiveOutside) {
          triggerRef.current?.focus()
          requestAnimationFrame(() => triggerRef.current?.focus())
        }
      }
    }
    window.addEventListener('resize', onResize)
    window.addEventListener('scroll', onScroll, true)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', onScroll, true)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open, onOpenChange, availability])

  function closeAndReturnFocus() {
    onOpenChange(false)
    triggerRef.current?.focus()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      closeAndReturnFocus()
      return
    }
    if (event.key === 'Tab') {
      onOpenChange(false)
      return
    }
    const enabled = enabledIndexes()
    if (enabled.length === 0) return
    const activeIndex = enabled.indexOf(Number((document.activeElement as HTMLElement)?.dataset.index))
    let next = activeIndex
    if (event.key === 'ArrowDown') next = (activeIndex + 1) % enabled.length
    if (event.key === 'ArrowUp') next = (activeIndex - 1 + enabled.length) % enabled.length
    if (event.key === 'Home') next = 0
    if (event.key === 'End') next = enabled.length - 1
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault()
      menuRef.current?.querySelector<HTMLElement>(`[data-index="${enabled[next]}"]`)?.focus()
    }
  }

  function openMenu() {
    onOpenChange(true)
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="appointment-actions-trigger"
        aria-label={`Ações para ${appointment.patientName}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? `appointment-menu-${appointment.id}` : undefined}
        onClick={() => {
          if (open) onOpenChange(false)
          else openMenu()
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            if (open) onOpenChange(false)
            else openMenu()
          }
        }}
      >
        •••
      </button>
      {open && createPortal(
        <div
          ref={menuRef}
          id={`appointment-menu-${appointment.id}`}
          role="menu"
          aria-label={`Ações para ${appointment.patientName}`}
          tabIndex={-1}
          className="appointment-action-menu"
          style={{ top: position.top, left: position.left }}
          onKeyDown={handleKeyDown}
        >
          {availability.map((item, index) => (
            <button
              type="button"
              role="menuitem"
              data-index={index}
              key={item.action}
              aria-disabled={!item.availability.enabled}
              tabIndex={item.availability.enabled ? -1 : -1}
              onClick={() => {
                if (!item.availability.enabled) return
                onAction?.(item.action)
                closeAndReturnFocus()
              }}
            >
              {item.label}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </>
  )
}
