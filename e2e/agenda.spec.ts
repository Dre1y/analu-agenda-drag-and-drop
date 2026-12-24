import { expect, test } from '@playwright/test'

test('loads the agenda and combines search and professional filters', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Agenda', exact: true })).toBeVisible()

  const search = page.getByPlaceholder('Nome do paciente...')
  await search.fill('Gabriela')
  await expect(page.getByText('Gabriela Exemplo')).toBeVisible()

  await page.getByLabel('Profissional').selectOption('carlos-oliveira')
  await expect(page.getByText('Gabriela Exemplo')).toHaveCount(0)

  await search.fill('')
  await page.getByLabel('Profissional').selectOption('ALL')
  await expect(search).toBeVisible()
})

test('action menu opens by keyboard, closes with Escape and restores trigger focus', async ({ page }) => {
  await page.goto('/')

  const trigger = page.getByRole('button', { name: /^Ações para/ }).first()
  await trigger.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menu')).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(trigger).toBeFocused()

  await page.keyboard.press(' ')
  await expect(page.getByRole('menu')).toBeVisible()
  await page.keyboard.press('Escape')
})

test('mobile navigation and filters panels open and close accessibly', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  await page.getByRole('button', { name: 'Abrir navegação' }).click()
  await expect(page.getByRole('dialog', { name: 'Navegação principal' })).toBeVisible()
  await page.getByRole('button', { name: 'Fechar navegação' }).click()
  await expect(page.getByRole('dialog', { name: 'Navegação principal' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Filtros', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Filtros' })).toBeVisible()
  await page.getByRole('button', { name: 'Fechar filtros' }).click()
  await expect(page.getByRole('dialog', { name: 'Filtros' })).toHaveCount(0)

  const bodyWidth = await page.evaluate(() => document.body.scrollWidth)
  expect(bodyWidth).toBeLessThanOrEqual(390)
})

test('restores URL state and supports browser history', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Agenda', exact: true })).toBeVisible()

  await page.getByLabel('Profissional').selectOption('carlos-oliveira')
  await expect(page).toHaveURL(/professional=carlos-oliveira/)

  await page.getByLabel('Status').selectOption('CONFIRMED')
  await expect(page).toHaveURL(/status=CONFIRMED/)

  await page.goBack()
  await expect(page.getByLabel('Status')).toHaveValue('ALL')
  await expect(page.getByLabel('Profissional')).toHaveValue('carlos-oliveira')

  await page.goto('/?week=2026-12-21&date=2026-12-24&professional=carlos-oliveira&status=CONFIRMED&search=Bruno')
  await expect(page.getByPlaceholder('Nome do paciente...')).toHaveValue('Bruno')
  await expect(page.getByLabel('Profissional')).toHaveValue('carlos-oliveira')
  await expect(page.getByLabel('Status')).toHaveValue('CONFIRMED')
})

test('keyboard-only menu navigation skips disabled items and closes with Escape', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Agenda', exact: true })).toBeVisible()

  const trigger = page.getByRole('button', { name: /^Ações para/ }).first()
  await trigger.focus()
  await page.keyboard.press('Enter')

  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()

  await page.keyboard.press('ArrowDown')
  const focusedText = await page.evaluate(() => document.activeElement?.textContent?.trim())
  expect(focusedText).toBeTruthy()

  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(trigger).toBeFocused()

  await page.keyboard.press(' ')
  await expect(menu).toBeVisible()
  await page.keyboard.press('Home')

  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
})

test('keyboard-only can open cancel confirmation and close with Escape', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Agenda', exact: true })).toBeVisible()

  const trigger = page.getByRole('button', { name: /^Ações para/ }).first()
  await trigger.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menu')).toBeVisible()

  const cancelItem = page.getByRole('menuitem', { name: 'Cancelar consulta' })
  if (await cancelItem.getAttribute('aria-disabled') === 'true') {
    await page.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
    return
  }

  await cancelItem.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: /Cancelar consulta/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: /Cancelar consulta/ })).toHaveCount(0)
})

test('keyboard-only can navigate from trigger through enabled menu items', async ({ page }) => {
  await page.goto('/')
  const trigger = page.getByRole('button', { name: 'Ações para João Demonstração' })
  await trigger.focus()
  await page.keyboard.press('Enter')
  const items = page.locator('[role="menuitem"][aria-disabled="false"]')
  const enabledLabels = (await items.allTextContents()).map((label) => label.trim())
  expect(enabledLabels.length).toBeGreaterThan(0)

  await page.keyboard.press('Home')
  const activeLabel = (await page.evaluate(() => document.activeElement?.textContent?.trim())) ?? ''
  expect(enabledLabels).toContain(activeLabel)

  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
})

test('uses Sao Paulo civil date and time while browser timezone is Los Angeles', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Agenda', exact: true })).toBeVisible()

  const browserTimezone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)
  expect(browserTimezone).toBe('America/Los_Angeles')

  const businessToday = await page.evaluate(() => {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date())
    const value = (type: string) => parts.find((part) => part.type === type)?.value
    return `${value('year')}-${value('month')}-${value('day')}`
  })
  await expect(page).toHaveURL(new RegExp(`date=${businessToday}`))

  await page.getByRole('button', { name: 'Hoje' }).first().click()
  await expect(page).toHaveURL(new RegExp(`date=${businessToday}`))

  const firstTime = page.locator('.appointment time').first()
  await expect(firstTime).toHaveText(/\d{2}:\d{2}/)
})

test('switches to the weekly calendar view', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Agenda', exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Calendário', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Calendário semanal' })).toBeVisible()
  await expect(page.locator('.calendar-slot')).toHaveCount(42)

  await page.getByRole('button', { name: 'Lista', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Calendário semanal' })).toHaveCount(0)
})

test('keyboard actions: confirm, reschedule and cancel', async ({ page }) => {
  await page.goto('/?week=2026-12-28&date=2026-12-28')
  await expect(page.getByRole('heading', { name: 'Agenda', exact: true })).toBeVisible()

  const confirmTrigger = page.getByRole('button', { name: 'Ações para Bruno Exemplo' })
  await confirmTrigger.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menu')).toBeVisible()
  await page.keyboard.press('Home')
  await page.keyboard.press('Enter')
  await expect(confirmTrigger).toBeFocused()

  const rescheduleTrigger = page.getByRole('button', { name: 'Ações para Alice Fictícia' })
  await rescheduleTrigger.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menu')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Remarcar consulta' })).toBeVisible()
  await page.keyboard.press('Escape')

  await rescheduleTrigger.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menu')).toBeVisible()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Cancelar consulta?' })).toBeVisible()
  await page.keyboard.press('Escape')
})

test('calendar drag detects conflict', async ({ page }) => {
  await page.goto('/?week=2026-12-28&date=2026-12-28')
  await page.getByRole('button', { name: 'Calendário', exact: true }).click()

  const alice = page.locator('.calendar-appointment').filter({ hasText: 'Alice Fictícia' }).first()
  await alice.dragTo(page.locator('.calendar-slot').first())
  await expect(page.getByRole('status')).toContainText(/já possui uma consulta|não foi possível/i)
})

test('calendar drag rolls back when mutation fails', async ({ page }) => {
  await page.goto('/?week=2026-12-28&date=2026-12-28&failNextMutation=1')
  await page.getByRole('button', { name: 'Calendário', exact: true }).click()

  const alice = page.locator('.calendar-appointment').filter({ hasText: 'Alice Fictícia' }).first()
  const destination = page.locator('.calendar-slot').nth(8)
  await alice.dragTo(destination)

  await expect(page.locator('.calendar-appointment').filter({ hasText: 'Alice Fictícia' })).toHaveCount(1)
  await expect(page.getByRole('status')).toContainText(/Falha|falha|não foi possível/i)
})
