import { expect, test } from '@playwright/test'

test('landing matches the approved design and routes to sign-in', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'The wedding lifafa, reimagined for modern families.',
  )

  // Hero artifact: the auspicious envelope workspace preview.
  await expect(page.getByText(/Auspicious Envelope/i)).toBeVisible()
  await expect(page.getByText(/Seal No\. LF-2025/i)).toBeVisible()
  await expect(page.getByText('Rohan & Priyam').first()).toBeVisible()
  await expect(page.getByText(/142 Households Connected/i)).toBeVisible()

  // Section coverage from the supplied design.
  for (const heading of [
    /Wedding planning shouldn’t live in ten different places/i,
    /One place for everything that brings the wedding together/i,
    /From first thought to forever cherished/i,
    /How Lifafa brings calm to the celebration/i,
    /Dignified for grandparents\. Effortless for you/i,
    /Every contribution, for a new beginning/i,
  ]) {
    await expect(page.getByRole('heading', { name: heading })).toBeVisible()
  }

  // Command-center and demonstration content.
  await expect(page.getByText(/Udaipur Celebration Hub/i)).toBeVisible()
  await expect(page.getByText(/Clarity before the celebration/i)).toBeVisible()
  await expect(page.getByText(/Inviting a family should feel effortless/i)).toBeVisible()
  await expect(page.getByText(/Let everyone contribute to the memories/i)).toBeVisible()

  await page
    .getByRole('link', { name: /open your wedding lifafa/i })
    .first()
    .click()
  await expect(page).toHaveURL(/\/sign-in$/)
})

test('authentication scaffold validates email', async ({ page }) => {
  await page.goto('/sign-in')
  await expect(page.getByRole('heading', { name: /plan your wedding together/i })).toBeVisible()
  await page.getByRole('textbox', { name: /email address/i }).fill('not-an-email')
  await page.getByRole('button', { name: /email me a sign-in link/i }).click()
  await expect(page.getByText(/enter a valid email address/i)).toBeVisible()
})

test('dashboard identifies preview data and inactive future sections', async ({ page }) => {
  await page.goto('/app')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Good morning')
  await expect(page.getByText(/uses fixture data/i)).toBeVisible()
  await expect(page.getByText('Events')).not.toHaveAttribute('href')
})
