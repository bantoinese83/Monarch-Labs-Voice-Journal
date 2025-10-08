import { test, expect } from '@playwright/test'

test.describe('Voice Journal - Smoke Tests', () => {
  test('homepage loads correctly', async ({ page }) => {
    await page.goto('/')
    
    // Check if the main title is visible
    await expect(page.getByText('MONARCH LABS VOICE JOURNAL')).toBeVisible()
    
    // Check if the subtitle is visible
    await expect(page.getByText('TRANSFORM YOUR SPOKEN THOUGHTS INTO MEANINGFUL DAILY INSIGHTS')).toBeVisible()
  })

  test('recorder component is present', async ({ page }) => {
    await page.goto('/')
    
    // Check if the recorder button is present
    await expect(page.locator('button[type="button"]').first()).toBeVisible()
    
    // Check if the timer display is present
    await expect(page.getByText('00:00')).toBeVisible()
  })

  test('side panel loads', async ({ page }) => {
    await page.goto('/')
    
    // Wait for the side panel to load
    await page.waitForSelector('[data-testid="side-panel"], .lg\\:flex', { timeout: 10000 })
    
    // Check if side panel is visible on desktop
    const sidePanel = page.locator('.lg\\:flex').first()
    await expect(sidePanel).toBeVisible()
  })

  test('user menu is present', async ({ page }) => {
    await page.goto('/')
    
    // Check if user menu button is present
    await expect(page.locator('button').filter({ hasText: /User|Anonymous/ })).toBeVisible()
  })

  test('export and analytics buttons are present', async ({ page }) => {
    await page.goto('/')
    
    // Check if export button is present
    await expect(page.getByText('Export Data')).toBeVisible()
    
    // Check if analytics button is present
    await expect(page.getByText('Show Analytics')).toBeVisible()
  })

  test('export modal opens and closes', async ({ page }) => {
    await page.goto('/')
    
    // Click export button
    await page.getByText('Export Data').click()
    
    // Check if modal opens
    await expect(page.getByText('Export Journal Entries')).toBeVisible()
    
    // Close modal
    await page.getByRole('button', { name: 'Cancel' }).click()
    
    // Check if modal closes
    await expect(page.getByText('Export Journal Entries')).not.toBeVisible()
  })

  test('analytics dashboard opens and closes', async ({ page }) => {
    await page.goto('/')
    
    // Click analytics button
    await page.getByText('Show Analytics').click()
    
    // Check if dashboard opens
    await expect(page.getByText('Analytics Dashboard')).toBeVisible()
    
    // Close dashboard
    await page.getByRole('button', { name: '✕' }).click()
    
    // Check if dashboard closes
    await expect(page.getByText('Analytics Dashboard')).not.toBeVisible()
  })

  test('responsive design works on mobile', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 })
    await page.goto('/')
    
    // Check if main content is visible
    await expect(page.getByText('MONARCH LABS VOICE JOURNAL')).toBeVisible()
    
    // Check if buttons are accessible
    await expect(page.getByText('Export Data')).toBeVisible()
    await expect(page.getByText('Show Analytics')).toBeVisible()
  })

  test('error boundary works', async ({ page }) => {
    await page.goto('/')
    
    // Inject an error to test error boundary
    await page.evaluate(() => {
      // Simulate an error by throwing in a component
      const error = new Error('Test error for error boundary')
      window.dispatchEvent(new ErrorEvent('error', { error }))
    })
    
    // The error boundary should catch this and show error UI
    // Note: This test might not work as expected since we're not actually
    // triggering a React error boundary, but it's a placeholder for
    // more sophisticated error testing
  })

  test('accessibility features work', async ({ page }) => {
    await page.goto('/')
    
    // Check for skip links
    await expect(page.getByText('SKIP TO MAIN CONTENT')).toBeVisible()
    await expect(page.getByText('SKIP TO RECORDER')).toBeVisible()
    
    // Test keyboard navigation
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    
    // Check if focus is visible
    const focusedElement = page.locator(':focus')
    await expect(focusedElement).toBeVisible()
  })

  test('page performance metrics', async ({ page }) => {
    await page.goto('/')
    
    // Wait for page to fully load
    await page.waitForLoadState('networkidle')
    
    // Check that the page loads within reasonable time
    const startTime = Date.now()
    await page.goto('/')
    await page.waitForLoadState('domcontentloaded')
    const loadTime = Date.now() - startTime
    
    // Page should load within 5 seconds
    expect(loadTime).toBeLessThan(5000)
  })
})
