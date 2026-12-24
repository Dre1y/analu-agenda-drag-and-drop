import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/services', () => ({
  MockAgendaRepository: class {
    async listAppointments() {
      return [
        {
          id: 'appointment-1',
          patientName: 'Alice Fictícia',
          professionalId: 'ana-martins',
          scheduledAt: '2026-12-23T10:00:00-03:00',
          duration: 60,
          status: 'CONFIRMED',
        },
        {
          id: 'appointment-2',
          patientName: 'Bruno Exemplo',
          professionalId: 'carlos-oliveira',
          scheduledAt: '2026-12-24T10:00:00-03:00',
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
  },
}))

import App from './App'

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
    expect(screen.getByRole('heading', { name: 'Filtros sem resultados' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Limpar filtros/i }))
    await user.click(screen.getAllByRole('button', { name: /seg/i })[0])
    expect(screen.getByRole('heading', { name: 'Dia sem consultas' })).toBeInTheDocument()
  })
})
