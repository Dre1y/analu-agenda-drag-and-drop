import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import AppointmentActionMenu from './AppointmentActionMenu'
import { AppointmentStatus } from '@/domain/types'

const appointment = {
  id: 'appointment-1',
  patientName: 'Paciente Fictício',
  professionalId: 'ana-martins',
  scheduledAt: '2027-04-16T13:00:00-03:00',
  duration: 60,
  status: AppointmentStatus.AWAITING_CONFIRMATION,
}

describe('AppointmentActionMenu', () => {
  it('opens with keyboard and closes with Escape returning focus', async () => {
    const user = userEvent.setup()
    function Harness() {
      const [open, setOpen] = useState(false)
      return <AppointmentActionMenu appointment={appointment} open={open} onOpenChange={setOpen} now={new Date('2026-04-16T12:00:00Z')} />
    }
    render(<Harness />)

    const trigger = screen.getByRole('button', { name: /Ações para/ })
    trigger.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('menu')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('keeps unavailable items visible and does not execute them', async () => {
    const onAction = vi.fn()
    function Harness() {
      const [open, setOpen] = useState(true)
      return <AppointmentActionMenu appointment={appointment} open={open} onOpenChange={setOpen} now={new Date('2026-04-16T12:00:00Z')} onAction={onAction} />
    }
    render(<Harness />)

    const disabled = screen.getByRole('menuitem', { name: 'Marcar como realizada' })
    expect(disabled).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(disabled)
    expect(onAction).not.toHaveBeenCalled()
  })

  it('closes on outside pointer down and returns focus to a non-interactive outside area', async () => {
    const user = userEvent.setup()
    function Harness() {
      const [open, setOpen] = useState(true)
      return (
        <>
          <AppointmentActionMenu appointment={appointment} open={open} onOpenChange={setOpen} now={new Date('2026-04-16T12:00:00Z')} />
          <h1>Área externa</h1>
        </>
      )
    }
    render(<Harness />)

    const trigger = screen.getByRole('button', { name: /Ações para/ })
    await user.click(screen.getByRole('heading', { name: 'Área externa' }))
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('does not steal focus from an interactive outside control', async () => {
    const user = userEvent.setup()
    function Harness() {
      const [open, setOpen] = useState(true)
      return (
        <>
          <AppointmentActionMenu appointment={appointment} open={open} onOpenChange={setOpen} now={new Date('2026-04-16T12:00:00Z')} />
          <button type="button">Controle externo</button>
        </>
      )
    }
    render(<Harness />)

    const outside = screen.getByRole('button', { name: 'Controle externo' })
    await user.click(outside)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(outside).toHaveFocus()
  })
})
