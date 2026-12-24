import { useEffect, useMemo, useRef, useState } from 'react'
import type { DragEvent } from 'react'
import { MockAgendaRepository } from '@/services'
import AppointmentActionMenu from '@/components/AppointmentActionMenu'
import RescheduleModal from '@/components/RescheduleModal'
import CancelAppointmentDialog from '@/components/CancelAppointmentDialog'
import { AppointmentAction, AppointmentStatus } from '@/domain/types'
import { getActionAvailability } from '@/domain/actions'
import type { Appointment, Professional } from '@/domain/types'
import './App.css'

const repository = new MockAgendaRepository({ latencyMs: 250 })
const initialMutationFailures = Number(new URLSearchParams(window.location.search).get('failNextMutation') ?? '0')

const statusLabels: Record<AppointmentStatus, string> = {
  AWAITING_CONFIRMATION: 'Aguardando confirmação',
  CONFIRMED: 'Confirmada',
  COMPLETED: 'Realizada',
  CANCELED: 'Cancelada',
  NO_SHOW: 'Não compareceu',
}

const statusOptions = [
  ['ALL', 'Todos'],
  [AppointmentStatus.AWAITING_CONFIRMATION, 'Aguardando confirmação'],
  [AppointmentStatus.CONFIRMED, 'Confirmadas'],
  [AppointmentStatus.COMPLETED, 'Realizadas'],
  [AppointmentStatus.CANCELED, 'Canceladas'],
  [AppointmentStatus.NO_SHOW, 'Não compareceu'],
] as const

const calendarTimes = ['08:30', '10:00', '11:30', '14:00', '15:30', '17:00']

function dateInBusinessZone(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const value = (type: string) => parts.find((part) => part.type === type)?.value
  return `${value('year')}-${value('month')}-${value('day')}`
}

function parseCivilDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

function civilAddDays(value: string, amount: number): string {
  const date = parseCivilDate(value)
  date.setUTCDate(date.getUTCDate() + amount)
  return date.toISOString().slice(0, 10)
}

function startOfWeek(value: string): string {
  const day = parseCivilDate(value).getUTCDay()
  const offset = day === 0 ? -6 : 1 - day
  return civilAddDays(value, offset)
}

function businessDateFromInstant(value: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(value))
  const valueFor = (type: string) => parts.find((part) => part.type === type)?.value
  return `${valueFor('year')}-${valueFor('month')}-${valueFor('day')}`
}

function businessTimeFromInstant(value: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(value))
}

function normalize(value: string): string {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

function formatWeekRange(start: string): string {
  const end = civilAddDays(start, 6)
  const startDate = parseCivilDate(start)
  const endDate = parseCivilDate(end)
  const monthFormatter = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' })
  if (startDate.getUTCMonth() === endDate.getUTCMonth() && startDate.getUTCFullYear() === endDate.getUTCFullYear()) {
    return `${startDate.getUTCDate()} a ${endDate.getUTCDate()} de ${monthFormatter.format(startDate)} de ${endDate.getUTCFullYear()}`
  }
  const shortFormatter = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
  return `${shortFormatter.format(startDate)} a ${shortFormatter.format(endDate)} de ${endDate.getUTCFullYear()}`
}

function isCivilDate(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day
}

const statusFilterValues = new Set<string>(['ALL', ...Object.values(AppointmentStatus)])

function initialUrlState(today: string) {
  const params = new URLSearchParams(window.location.search)
  const weekParam = params.get('week')
  const dateParam = params.get('date')
  const week = isCivilDate(weekParam) ? startOfWeek(weekParam) : null
  const date = isCivilDate(dateParam) ? dateParam : null
  const resolvedWeek = week ?? (date ? startOfWeek(date) : startOfWeek(today))
  const resolvedDate = date && date >= resolvedWeek && date <= civilAddDays(resolvedWeek, 6)
    ? date
    : (!weekParam && !dateParam && today >= resolvedWeek && today <= civilAddDays(resolvedWeek, 6))
      ? today
      : resolvedWeek
  const professional = params.get('professional') || 'ALL'
  const statusParam = params.get('status') || 'ALL'
  const status = statusFilterValues.has(statusParam) ? statusParam : 'ALL'
  return {
    weekStart: resolvedWeek,
    selectedDate: resolvedDate,
    professionalFilter: professional,
    statusFilter: status,
    search: params.get('search') || '',
  }
}

function App() {
  const today = dateInBusinessZone()
  const initialState = useMemo(() => initialUrlState(today), [today])
  const [weekStart, setWeekStart] = useState(initialState.weekStart)
  const [selectedDate, setSelectedDate] = useState(initialState.selectedDate)
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [professionals, setProfessionals] = useState<Professional[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [professionalFilter, setProfessionalFilter] = useState(initialState.professionalFilter)
  const [statusFilter, setStatusFilter] = useState(initialState.statusFilter)
  const [search, setSearch] = useState(initialState.search)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [rescheduleAppointment, setRescheduleAppointment] = useState<Appointment | null>(null)
  const [cancelAppointment, setCancelAppointment] = useState<Appointment | null>(null)
  const [cancelSubmitting, setCancelSubmitting] = useState(false)
  const [cancelError, setCancelError] = useState('')
  const [feedback, setFeedback] = useState('')
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false)
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const [draggedAppointmentId, setDraggedAppointmentId] = useState<string | null>(null)
  const [dragOverDate, setDragOverDate] = useState<string | null>(null)
  const [draggingInvalid, setDraggingInvalid] = useState(false)
  const [dragSubmittingId, setDragSubmittingId] = useState<string | null>(null)
  const [calendarView, setCalendarView] = useState(false)
  const [mutatingIds, setMutatingIds] = useState<Set<string>>(new Set())
  const mobileNavigationRef = useRef<HTMLDialogElement>(null)
  const mobileFiltersRef = useRef<HTMLDialogElement>(null)
  const mobileMenuTriggerRef = useRef<HTMLButtonElement>(null)
  const mobileFiltersTriggerRef = useRef<HTMLButtonElement>(null)
  const mutationFailureConfigured = useRef(false)
  const ignoreNextUrlSync = useRef(false)

  useEffect(() => {
    function restoreUrlState() {
      const state = initialUrlState(today)
      ignoreNextUrlSync.current = true
      setWeekStart(state.weekStart)
      setSelectedDate(state.selectedDate)
      setProfessionalFilter(state.professionalFilter)
      setStatusFilter(state.statusFilter)
      setSearch(state.search)
    }
    window.addEventListener('popstate', restoreUrlState)
    return () => window.removeEventListener('popstate', restoreUrlState)
  }, [today])

  useEffect(() => {
    if (ignoreNextUrlSync.current) {
      ignoreNextUrlSync.current = false
      const params = new URLSearchParams(window.location.search)
      params.set('week', weekStart)
      params.set('date', selectedDate)
      params.set('professional', professionalFilter)
      params.set('status', statusFilter)
      if (search) params.set('search', search)
      else params.delete('search')
      window.history.replaceState(null, '', `${window.location.pathname}?${params}${window.location.hash}`)
      return
    }

    const params = new URLSearchParams()
    params.set('week', weekStart)
    params.set('date', selectedDate)
    params.set('professional', professionalFilter)
    params.set('status', statusFilter)
    if (search) params.set('search', search)
    const nextUrl = `${window.location.pathname}?${params}${window.location.hash}`
    if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== nextUrl) {
      window.history.pushState(null, '', nextUrl)
    }
  }, [weekStart, selectedDate, professionalFilter, statusFilter, search])

  useEffect(() => {
    if (mobileNavigationOpen) mobileNavigationRef.current?.showModal()
  }, [mobileNavigationOpen])

  useEffect(() => {
    if (mobileFiltersOpen) mobileFiltersRef.current?.showModal()
  }, [mobileFiltersOpen])

  function closeMobileNavigation() {
    mobileNavigationRef.current?.close()
    setMobileNavigationOpen(false)
    requestAnimationFrame(() => mobileMenuTriggerRef.current?.focus())
  }

  function closeMobileFilters() {
    mobileFiltersRef.current?.close()
    setMobileFiltersOpen(false)
    requestAnimationFrame(() => mobileFiltersTriggerRef.current?.focus())
  }

  function showUnavailableSection(section: string) {
    setFeedback(`${section} ainda não está disponível nesta demonstração.`)
  }

  function dragCanReschedule(appointment: Appointment): boolean {
    return getActionAvailability(appointment, AppointmentAction.RESCHEDULE, new Date()).enabled
  }

  function finishDrag() {
    setDraggedAppointmentId(null)
    setDragOverDate(null)
    setDraggingInvalid(false)
  }

  function destinationConflict(appointment: Appointment, professionalId: string, scheduledAt: string): boolean {
    return appointments.some((item) =>
      item.id !== appointment.id
      && item.professionalId === professionalId
      && Date.parse(item.scheduledAt) === Date.parse(scheduledAt),
    )
  }

  async function moveAppointment(
    appointment: Appointment,
    professionalId: string,
    scheduledAt: string,
  ) {
    if (dragSubmittingId) return
    if (!dragCanReschedule(appointment)) {
      setFeedback('Esta consulta não pode ser remarcada.')
      finishDrag()
      return
    }
    if (destinationConflict(appointment, professionalId, scheduledAt)) {
      setFeedback('O profissional já possui uma consulta neste horário.')
      finishDrag()
      return
    }

    setDragSubmittingId(appointment.id)
    setAppointments((current) => current.map((item) =>
      item.id === appointment.id ? { ...item, professionalId, scheduledAt } : item,
    ))
    try {
      const updated = await repository.updateAppointment(appointment.id, { professionalId, scheduledAt })
      setAppointments((current) => current.map((item) => item.id === updated.id ? updated : item))
      setFeedback('Consulta remarcada por arrastar e soltar.')
    } catch (cause) {
      setAppointments((current) => current.map((item) => item.id === appointment.id ? appointment : item))
      setFeedback(cause instanceof Error ? cause.message : 'Não foi possível remarcar a consulta.')
    } finally {
      setDragSubmittingId(null)
      finishDrag()
    }
  }

  function scheduledAtForDay(appointment: Appointment, date: string): string {
    return `${date}T${businessTimeFromInstant(appointment.scheduledAt)}:00-03:00`
  }

  function handleDayDragOver(event: DragEvent<HTMLButtonElement>, date: string) {
    event.preventDefault()
    setDragOverDate(date)
    const appointment = appointments.find((item) => item.id === draggedAppointmentId)
    if (!appointment) return
    const scheduledAt = scheduledAtForDay(appointment, date)
    setDraggingInvalid(
      !dragCanReschedule(appointment)
      || destinationConflict(appointment, appointment.professionalId, scheduledAt),
    )
  }

  function handleDayDrop(event: DragEvent<HTMLButtonElement>, date: string) {
    event.preventDefault()
    const appointment = appointments.find((item) => item.id === (event.dataTransfer.getData('text/plain') || draggedAppointmentId))
    if (!appointment) {
      finishDrag()
      return
    }
    void moveAppointment(
      appointment,
      appointment.professionalId,
      scheduledAtForDay(appointment, date),
    )
  }

  function scheduledAtForSlot(date: string, time: string): string {
    return `${date}T${time}:00-03:00`
  }

  function dropOnCalendarSlot(event: DragEvent<HTMLDivElement>, date: string, time: string) {
    event.preventDefault()
    const source = appointments.find((item) =>
      item.id === (event.dataTransfer.getData('text/plain') || draggedAppointmentId),
    )
    if (!source) return
    void moveAppointment(source, source.professionalId, scheduledAtForSlot(date, time))
  }

  useEffect(() => {
    let active = true
    Promise.all([repository.listAppointments(), repository.listProfessionals()])
      .then(([items, people]) => {
        if (!active) return
        setAppointments(items)
        setProfessionals(people)
        if (!mutationFailureConfigured.current) {
          if (Number.isInteger(initialMutationFailures) && initialMutationFailures > 0) {
            repository.configureFailures(initialMutationFailures)
            mutationFailureConfigured.current = true
          }
        }
        setProfessionalFilter((current) =>
          current === 'ALL' || people.some((professional) => professional.id === current)
            ? current
            : 'ALL',
        )
      })
      .catch(() => {
        if (active) setError('Não foi possível carregar a agenda.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  function retryLoad() {
    setLoading(true)
    setError('')
    Promise.all([repository.listAppointments(), repository.listProfessionals()])
      .then(([items, people]) => {
        setAppointments(items)
        setProfessionals(people)
      })
      .catch(() => setError('Não foi possível carregar a agenda.'))
      .finally(() => setLoading(false))
  }

  const appointmentsByDate = useMemo(() => {
    const map = new Map<string, Appointment[]>()
    appointments.forEach((appointment) => {
      const date = businessDateFromInstant(appointment.scheduledAt)
      map.set(date, [...(map.get(date) ?? []), appointment])
    })
    return map
  }, [appointments])

  const visibleAppointments = useMemo(() => appointments
    .filter((appointment) => businessDateFromInstant(appointment.scheduledAt) === selectedDate)
    .filter((appointment) => professionalFilter === 'ALL' || appointment.professionalId === professionalFilter)
    .filter((appointment) => statusFilter === 'ALL' || appointment.status === statusFilter)
    .filter((appointment) => normalize(appointment.patientName).includes(normalize(search)))
    .sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt)), [appointments, selectedDate, professionalFilter, statusFilter, search])

  const days = Array.from({ length: 7 }, (_, index) => civilAddDays(weekStart, index))

  function moveWeek(amount: number) {
    setWeekStart((current) => civilAddDays(current, amount * 7))
  }

  function goToday() {
    const current = dateInBusinessZone()
    setWeekStart(startOfWeek(current))
    setSelectedDate(current)
  }

  async function updateStatus(appointment: Appointment, status: AppointmentStatus, successMessage: string) {
    if (mutatingIds.has(appointment.id)) return
    setMutatingIds((current) => new Set(current).add(appointment.id))
    setAppointments((current) => current.map((item) =>
      item.id === appointment.id ? { ...item, status } : item,
    ))
    try {
      const updated = await repository.updateAppointment(appointment.id, { status })
      setAppointments((current) => current.map((item) => item.id === updated.id ? updated : item))
      setFeedback(successMessage)
    } catch (cause) {
      setAppointments((current) => current.map((item) => item.id === appointment.id ? appointment : item))
      setFeedback(cause instanceof Error ? cause.message : 'Não foi possível atualizar a consulta.')
    } finally {
      setMutatingIds((current) => {
        const next = new Set(current)
        next.delete(appointment.id)
        return next
      })
    }
  }

  async function confirmCancel() {
    if (!cancelAppointment || cancelSubmitting) return
    if (mutatingIds.has(cancelAppointment.id)) return
    setCancelSubmitting(true)
    setMutatingIds((current) => new Set(current).add(cancelAppointment.id))
    setCancelError('')
    const previous = cancelAppointment
    setAppointments((current) => current.map((item) =>
      item.id === previous.id ? { ...item, status: AppointmentStatus.CANCELED } : item,
    ))
    try {
      const updated = await repository.updateAppointment(previous.id, { status: AppointmentStatus.CANCELED })
      setAppointments((current) => current.map((item) => item.id === updated.id ? updated : item))
      setCancelAppointment(null)
      setFeedback('Consulta cancelada.')
    } catch (cause) {
      setAppointments((current) => current.map((item) => item.id === previous.id ? previous : item))
      setCancelError(cause instanceof Error ? cause.message : 'Não foi possível cancelar a consulta.')
    } finally {
      setCancelSubmitting(false)
      setMutatingIds((current) => {
        const next = new Set(current)
        next.delete(previous.id)
        return next
      })
    }
  }

  if (loading) return (
    <main className="agenda-loading" aria-busy="true" aria-label="Carregando agenda">
      <div className="skeleton skeleton-title" />
      <div className="skeleton-week">{Array.from({ length: 7 }, (_, index) => <div className="skeleton skeleton-day" key={index} />)}</div>
      <div className="skeleton-filters">{Array.from({ length: 3 }, (_, index) => <div className="skeleton" key={index} />)}</div>
      <div className="skeleton-list">{Array.from({ length: 5 }, (_, index) => <div className="skeleton skeleton-row" key={index} />)}</div>
    </main>
  )
  if (error) return (
    <main className="agenda-state" role="alert">
      <h1>Não foi possível carregar a agenda</h1>
      <p>{error}</p>
      <button type="button" onClick={retryLoad}>Tentar novamente</button>
    </main>
  )

  return (
    <div className="app-shell">
      <header className="mobile-header">
        <button
          ref={mobileMenuTriggerRef}
          type="button"
          className="mobile-menu-trigger"
          aria-label="Abrir navegação"
          aria-expanded={mobileNavigationOpen}
          onClick={() => setMobileNavigationOpen(true)}
        >
          ☰
        </button>
        <a className="mobile-brand" href="/" aria-label="Analu, início"><span className="brand-mark" />Agenda</a>
        <button type="button" onClick={goToday}>Hoje</button>
        <button
          ref={mobileFiltersTriggerRef}
          type="button"
          onClick={() => setMobileFiltersOpen(true)}
          aria-expanded={mobileFiltersOpen}
        >
          Filtros
        </button>
      </header>

      <aside className="sidebar">
        <a className="brand" href="/" aria-label="Analu, início"><span className="brand-mark" />analu</a>
        <nav aria-label="Navegação principal">
          <a className="nav-item active" href="#agenda" aria-current="page">Agenda</a>
          <a className="nav-item" href="#pacientes" onClick={(event) => { event.preventDefault(); showUnavailableSection('Pacientes') }}>Pacientes</a>
          <a className="nav-item" href="#profissionais" onClick={(event) => { event.preventDefault(); showUnavailableSection('Profissionais') }}>Profissionais</a>
          <a className="nav-item" href="#configuracoes" onClick={(event) => { event.preventDefault(); showUnavailableSection('Configurações') }}>Configurações</a>
        </nav>
        <div className="profile"><span>CS</span><div><strong>Clínica Saúde Plena</strong><small>Recepção</small></div></div>
      </aside>

      <main id="agenda" className="agenda">
        <header className="agenda-header">
          <div><h1>Agenda</h1><p>Gerencie os atendimentos da semana.</p></div>
          <div className="week-navigation">
            <span>{formatWeekRange(weekStart)}</span>
            <button type="button" onClick={() => moveWeek(-1)} aria-label="Semana anterior">‹</button>
            <button type="button" onClick={goToday}>Hoje</button>
            <button type="button" onClick={() => moveWeek(1)} aria-label="Próxima semana">›</button>
          </div>
        </header>

        <section className="week-strip" aria-label="Dias da semana">
          {days.map((day) => {
            const date = parseCivilDate(day)
            const count = appointmentsByDate.get(day)?.length ?? 0
            return (
              <button
                type="button"
                key={day}
                className={`day-card ${selectedDate === day ? 'selected' : ''} ${dragOverDate === day ? (draggingInvalid ? 'drop-invalid' : 'drop-valid') : ''}`}
                onClick={() => setSelectedDate(day)}
                aria-pressed={selectedDate === day}
                onDragOver={(event) => handleDayDragOver(event, day)}
                onDragLeave={() => setDragOverDate(null)}
                onDrop={(event) => handleDayDrop(event, day)}
              >
                <span>{new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' }).format(date).replace('.', '')}</span>
                <strong>{date.getUTCDate()}</strong>
                <small>{count} {count === 1 ? 'consulta' : 'consultas'}</small>
              </button>
            )
          })}
        </section>

        <section className="filters" aria-label="Filtros da agenda">
          <label><span>Buscar paciente</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nome do paciente..." /></label>
          <label><span>Profissional</span><select value={professionalFilter} onChange={(event) => setProfessionalFilter(event.target.value)}><option value="ALL">Todos</option>{professionals.map((professional) => <option key={professional.id} value={professional.id}>{professional.name}</option>)}</select></label>
          <label><span>Status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>{statusOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <div className="agenda-view-toggle" aria-label="Visualização da agenda">
            <button type="button" aria-pressed={!calendarView} onClick={() => setCalendarView(false)}>Lista</button>
            <button type="button" aria-pressed={calendarView} onClick={() => setCalendarView(true)}>Calendário</button>
          </div>
        </section>

        {calendarView && (
          <section className="weekly-calendar" aria-label="Calendário semanal">
            <div className="calendar-header">
              <div />
              {days.map((day) => (
                <strong key={day}>
                  {new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' }).format(parseCivilDate(day))}
                  {' '}
                  {parseCivilDate(day).getUTCDate()}
                </strong>
              ))}
            </div>
            {calendarTimes.map((time) => (
              <div className="calendar-row" key={time}>
                <time>{time}</time>
                {days.map((day) => {
                  const slotAppointments = appointments.filter((appointment) =>
                    businessDateFromInstant(appointment.scheduledAt) === day
                    && businessTimeFromInstant(appointment.scheduledAt) === time
                    && (professionalFilter === 'ALL' || appointment.professionalId === professionalFilter)
                    && (statusFilter === 'ALL' || appointment.status === statusFilter)
                    && normalize(appointment.patientName).includes(normalize(search)),
                  )
                  return (
                    <div
                      className="calendar-slot"
                      key={`${day}-${time}`}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => dropOnCalendarSlot(event, day, time)}
                    >
                      {slotAppointments.map((appointment) => (
                        <article
                          className="calendar-appointment"
                          key={appointment.id}
                          draggable={dragCanReschedule(appointment)}
                          onDragStart={(event) => {
                            if (!dragCanReschedule(appointment)) {
                              event.preventDefault()
                              return
                            }
                            event.dataTransfer.setData('text/plain', appointment.id)
                            event.dataTransfer.effectAllowed = 'move'
                            setDraggedAppointmentId(appointment.id)
                          }}
                          onDragEnd={finishDrag}
                        >
                          <strong>{appointment.patientName}</strong>
                          <small>{professionals.find((item) => item.id === appointment.professionalId)?.name}</small>
                        </article>
                      ))}
                    </div>
                  )
                })}
              </div>
            ))}
          </section>
        )}

        <section className={`appointments ${calendarView ? 'calendar-hidden' : ''}`} aria-labelledby="selected-day-title">
          <h2 id="selected-day-title">
            {new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(parseCivilDate(selectedDate))}
            <small>{visibleAppointments.length} {visibleAppointments.length === 1 ? 'consulta' : 'consultas'}</small>
          </h2>
          {appointmentsByDate.get(selectedDate)?.length === 0 || !appointmentsByDate.get(selectedDate) ? (
            <div className="empty-state">
              <h3>Dia sem consultas</h3>
              <p>Não há atendimentos agendados para este dia.</p>
              <button type="button" onClick={goToday}>Voltar para hoje</button>
            </div>
          ) : visibleAppointments.length === 0 && search ? (
            <div className="empty-state">
              <h3>Busca sem resultados</h3>
              <p>Nenhum paciente corresponde à busca atual.</p>
              <button type="button" onClick={() => setSearch('')}>Limpar busca</button>
            </div>
          ) : visibleAppointments.length === 0 ? (
            <div className="empty-state">
              <h3>Filtros sem resultados</h3>
              <p>Nenhuma consulta corresponde aos filtros selecionados.</p>
              <button type="button" onClick={() => { setProfessionalFilter('ALL'); setStatusFilter('ALL') }}>Limpar filtros</button>
            </div>
          ) : visibleAppointments.map((appointment) => {
            const professional = professionals.find((item) => item.id === appointment.professionalId)
            return (
              <article
                className={`appointment ${draggedAppointmentId === appointment.id ? 'dragging' : ''}`}
                key={appointment.id}
                draggable={dragCanReschedule(appointment)}
                onDragStart={(event) => {
                  if (!dragCanReschedule(appointment)) {
                    event.preventDefault()
                    return
                  }
                  event.dataTransfer.setData('text/plain', appointment.id)
                  event.dataTransfer.effectAllowed = 'move'
                  setDraggedAppointmentId(appointment.id)
                }}
                onDragEnd={finishDrag}
                onDragOver={(event) => {
                  event.preventDefault()
                  setDragOverDate(businessDateFromInstant(appointment.scheduledAt))
                  setDraggingInvalid(destinationConflict(
                    appointments.find((item) => item.id === draggedAppointmentId) ?? appointment,
                    appointment.professionalId,
                    appointment.scheduledAt,
                  ))
                }}
                onDrop={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  const source = appointments.find((item) =>
                    item.id === (event.dataTransfer.getData('text/plain') || draggedAppointmentId),
                  )
                  if (source) {
                    void moveAppointment(source, appointment.professionalId, appointment.scheduledAt)
                  }
                }}
              >
                <span className="appointment-grip" aria-hidden="true">⠿</span>
                <div className="appointment-time">
                  <time>{businessTimeFromInstant(appointment.scheduledAt)}</time>
                  <small>{appointment.duration} min</small>
                </div>
                <div className="appointment-patient">
                  <strong>{appointment.patientName}</strong>
                  <small>{professional?.name}{appointment.context ? ` · ${appointment.context}` : ''}</small>
                </div>
                <span className={`status status-${appointment.status.toLowerCase()}`}>{statusLabels[appointment.status]}</span>
                <AppointmentActionMenu
                  appointment={appointment}
                  open={openMenuId === appointment.id}
                  onOpenChange={(open) => setOpenMenuId(open ? appointment.id : null)}
                  onAction={(action) => {
                    if (action === AppointmentAction.RESCHEDULE) setRescheduleAppointment(appointment)
                    if (action === AppointmentAction.CANCEL) {
                      setCancelError('')
                      setCancelAppointment(appointment)
                    }
                    if (action === AppointmentAction.CONFIRM) {
                      void updateStatus(appointment, AppointmentStatus.CONFIRMED, 'Consulta confirmada.')
                    }
                    if (action === AppointmentAction.COMPLETE) {
                      void updateStatus(appointment, AppointmentStatus.COMPLETED, 'Consulta marcada como realizada.')
                    }
                    if (action === AppointmentAction.NO_SHOW) {
                      void updateStatus(appointment, AppointmentStatus.NO_SHOW, 'Consulta marcada como não compareceu.')
                    }
                  }}
                />
              </article>
            )
          })}
        </section>
      </main>
      {rescheduleAppointment && (
        <RescheduleModal
          appointment={rescheduleAppointment}
          appointments={appointments}
          professionals={professionals}
          repository={repository}
          onClose={() => setRescheduleAppointment(null)}
          onOptimisticChange={(updated) => {
            setAppointments((current) => current.map((item) => item.id === updated.id ? updated : item))
          }}
          onRollback={(previous) => {
            setAppointments((current) => current.map((item) => item.id === previous.id ? previous : item))
          }}
          onSuccess={(updated) => {
            setAppointments((current) => current.map((item) => item.id === updated.id ? updated : item))
            setRescheduleAppointment(null)
            setFeedback('Consulta remarcada com sucesso.')
          }}
        />
      )}
      {cancelAppointment && (
        <CancelAppointmentDialog
          appointment={cancelAppointment}
          professionals={professionals}
          submitting={cancelSubmitting}
          error={cancelError}
          onClose={() => {
            if (!cancelSubmitting) setCancelAppointment(null)
          }}
          onConfirm={() => void confirmCancel()}
        />
      )}
      <div className="feedback-region" role="status" aria-live="polite">{feedback}</div>

      {mobileNavigationOpen && (
        <dialog
          ref={mobileNavigationRef}
          className="mobile-navigation-dialog"
          aria-label="Navegação principal"
          onCancel={(event) => {
            event.preventDefault()
            closeMobileNavigation()
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeMobileNavigation()
          }}
        >
          <div className="mobile-navigation-content">
            <div className="mobile-navigation-heading">
              <strong>analu</strong>
              <button type="button" aria-label="Fechar navegação" onClick={closeMobileNavigation}>×</button>
            </div>
            <nav aria-label="Navegação principal mobile">
              <a className="nav-item active" href="#agenda" aria-current="page" onClick={closeMobileNavigation}>Agenda</a>
              <a className="nav-item" href="#pacientes" onClick={(event) => { event.preventDefault(); closeMobileNavigation(); showUnavailableSection('Pacientes') }}>Pacientes</a>
              <a className="nav-item" href="#profissionais" onClick={(event) => { event.preventDefault(); closeMobileNavigation(); showUnavailableSection('Profissionais') }}>Profissionais</a>
              <a className="nav-item" href="#configuracoes" onClick={(event) => { event.preventDefault(); closeMobileNavigation(); showUnavailableSection('Configurações') }}>Configurações</a>
            </nav>
          </div>
        </dialog>
      )}

      {mobileFiltersOpen && (
        <dialog
          ref={mobileFiltersRef}
          className="mobile-filter-dialog"
          aria-labelledby="mobile-filter-title"
          onCancel={(event) => {
            event.preventDefault()
            closeMobileFilters()
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeMobileFilters()
          }}
        >
          <div className="mobile-filter-content">
            <header>
              <h2 id="mobile-filter-title">Filtros</h2>
              <button type="button" aria-label="Fechar filtros" onClick={closeMobileFilters}>×</button>
            </header>
            <label>
              <span>Profissional</span>
              <select value={professionalFilter} onChange={(event) => setProfessionalFilter(event.target.value)}>
                <option value="ALL">Todos</option>
                {professionals.map((professional) => <option key={professional.id} value={professional.id}>{professional.name}</option>)}
              </select>
            </label>
            <label>
              <span>Status</span>
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                {statusOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <footer>
              <button type="button" onClick={() => { setProfessionalFilter('ALL'); setStatusFilter('ALL') }}>Limpar</button>
              <button type="button" onClick={closeMobileFilters}>Aplicar</button>
            </footer>
          </div>
        </dialog>
      )}
    </div>
  )
}

export default App
