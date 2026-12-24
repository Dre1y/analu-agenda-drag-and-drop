import { AppointmentStatus } from '@/domain/types'
import type { Appointment, Professional } from '@/domain/types'

export const mockProfessionals: Professional[] = [
  { id: 'ana-martins', name: 'Dra. Ana Martins' },
  { id: 'carlos-oliveira', name: 'Dr. Carlos Oliveira' },
]

const patientNames = [
  'Alice Fictícia', 'Bruno Exemplo', 'Carla Teste', 'Daniel Simulado',
  'Elaine Modelo', 'Fábio Demonstração', 'Gabriela Exemplo', 'Heitor Teste',
  'Inês Fictícia', 'João Demonstração', 'Kelly Modelo', 'Luís Simulado',
]

const statuses = [
  AppointmentStatus.AWAITING_CONFIRMATION,
  AppointmentStatus.CONFIRMED,
  AppointmentStatus.COMPLETED,
  AppointmentStatus.CANCELED,
  AppointmentStatus.NO_SHOW,
]

const dates = [
  '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24',
  '2026-12-28', '2026-12-29', '2026-12-30', '2027-01-04',
]
const times = ['08:30', '10:00', '11:30', '14:00', '15:30', '17:00']
const contexts = ['Primeira consulta', 'Retorno', 'Teleconsulta', 'Presencial', 'Acompanhamento']

export const mockAppointments: Appointment[] = Array.from({ length: 36 }, (_, index) => {
  const date = index === 30 ? '2026-12-28' : dates[Math.floor(index / times.length)]
  const time = times[index % times.length]
  return {
    id: `appointment-${String(index + 1).padStart(2, '0')}`,
    patientName: patientNames[index % patientNames.length],
    professionalId: index % 2 === 0 ? 'ana-martins' : 'carlos-oliveira',
    scheduledAt: `${date}T${time}:00-03:00`,
    duration: index % 3 === 0 ? 30 : 60,
    status: statuses[index % statuses.length],
    context: contexts[index % contexts.length],
  }
})
