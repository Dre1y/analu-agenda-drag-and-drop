import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/services', () => ({
  MockAgendaRepository: class {
    failuresRemaining = 0
    configureFailures(count: number) {
      this.failuresRemaining = count
    }
    async listAppointments() {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(new Date())
      const part = (type: string) => parts.find((item) => item.type === type)?.value
      const today = `${part('year')}-${part('month')}-${part('day')}`
      return [
        {
          id: 'appointment-1',
          patientName: 'Alice Fictícia',
          professionalId: 'ana-martins',
          scheduledAt: `${today}T10:00:00-03:00`,
          duration: 60,
          status: 'CONFIRMED',
        },
        {
          id: 'appointment-2',
          patientName: 'Bruno Exemplo',
          professionalId: 'carlos-oliveira',
          scheduledAt: `${today}T11:00:00-03:00`,
          duration: 60,
          status: 'AWAITING_CONFIRMATION',
        },
      ]
    }
    async listProfessionals() {
      return [
        { id: 'ana-martins', name: 'Dra. Ana Martins' },
        { id: 'carlos-oliveira', name: 'Dr. Carlos Oliveira' },
      ]
    }
    async updateAppointment(id: string, update: Record<string, unknown>) {
      if (this.failuresRemaining > 0) {
        this.failuresRemaining -= 1
        throw new Error('Falha simulada.')
      }
      const today = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date())
      return {
        id,
        patientName: id === 'appointment-1' ? 'Alice Fictícia' : 'Bruno Exemplo',
        professionalId: id === 'appointment-1' ? 'ana-martins' : 'carlos-oliveira',
        scheduledAt: `${today}T${id === 'appointment-1' ? '10:00' : '11:00'}:00-03:00`,
        duration: 60,
        status: 'AWAITING_CONFIRMATION',
        ...update,
      }
    }
  },
}))

import App from './App'

beforeEach(() => {
  window.history.replaceState(null, '', '/')
})

describe('App', () => {
  it('renders the agenda shell', async () => {
    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Agenda' })).toBeInTheDocument()
  })

  it('combines patient search and professional filter', async () => {
    const user = userEvent.setup()
    render(<App />)

    await screen.findByText('Alice Fictícia')
    await user.type(screen.getByPlaceholderText('Nome do paciente...'), 'alice')
    expect(screen.getByText('Alice Fictícia')).toBeInTheDocument()

    await user.clear(screen.getByPlaceholderText('Nome do paciente...'))
    await user.selectOptions(screen.getByLabelText('Profissional'), 'carlos-oliveira')
    expect(screen.queryByText('Alice Fictícia')).not.toBeInTheDocument()
  })

  it('distinguishes search, filter and empty-day states', async () => {
    const user = userEvent.setup()
    render(<App />)

    await screen.findByText('Alice Fictícia')
    await user.type(screen.getByPlaceholderText('Nome do paciente...'), 'ninguém')
    expect(screen.getByRole('heading', { name: 'Busca sem resultados' })).toBeInTheDocument()

    await user.clear(screen.getByPlaceholderText('Nome do paciente...'))
    await user.selectOptions(screen.getByLabelText('Profissional'), 'carlos-oliveira')
    expect(screen.getByText('Bruno Exemplo')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Status'), 'CANCELED')
    expect(screen.getByRole('heading', { name: 'Filtros sem resultados' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Limpar filtros/i }))
    await user.click(screen.getAllByRole('button', { name: /seg/i })[0])
    expect(screen.getByRole('heading', { name: 'Dia sem consultas' })).toBeInTheDocument()
  })

  it('opens mobile navigation and filters panels', async () => {
    const user = userEvent.setup()
    render(<App />)

    await screen.findByRole('heading', { name: 'Agenda' })
    await user.click(screen.getByRole('button', { name: 'Abrir navegação' }))
    expect(screen.getByRole('dialog', { name: 'Navegação principal' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Fechar navegação' }))

    await user.click(screen.getByRole('button', { name: 'Filtros' }))
    expect(screen.getByRole('dialog', { name: 'Filtros' })).toBeInTheDocument()
  })

  it('restores agenda state from URL parameters', async () => {
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date())
    const [year, month, day] = today.split('-')
    const civil = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
    const offset = civil.getUTCDay() === 0 ? -6 : 1 - civil.getUTCDay()
    civil.setUTCDate(civil.getUTCDate() + offset)
    const week = civil.toISOString().slice(0, 10)
    window.history.replaceState(null, '', `/?week=${week}&date=${today}&professional=carlos-oliveira&status=AWAITING_CONFIRMATION&search=Bruno`)

    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Agenda' })).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Nome do paciente...')).toHaveValue('Bruno')
    expect(screen.getByLabelText('Profissional')).toHaveValue('carlos-oliveira')
    expect(screen.getByLabelText('Status')).toHaveValue('AWAITING_CONFIRMATION')
  })

  it('writes filter changes to the URL', async () => {
    const user = userEvent.setup()
    render(<App />)
    await screen.findByRole('heading', { name: 'Agenda' })

    await user.selectOptions(screen.getByLabelText('Profissional'), 'carlos-oliveira')
    expect(new URLSearchParams(window.location.search).get('professional')).toBe('carlos-oliveira')

    await user.type(screen.getByPlaceholderText('Nome do paciente...'), 'Bruno')
    expect(new URLSearchParams(window.location.search).get('search')).toBe('Bruno')
  })

  it('shows an availability notice when another navigation section is clicked', async () => {
    const user = userEvent.setup()
    render(<App />)
    await screen.findByRole('heading', { name: 'Agenda' })

    await user.click(screen.getByRole('link', { name: 'Pacientes' }))
    expect(screen.getByRole('status')).toHaveTextContent('Pacientes ainda não está disponível nesta demonstração.')
  })
})
