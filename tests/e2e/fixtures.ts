/// <reference lib="dom" />
import { test as base, expect } from '@playwright/test'

export * from '@playwright/test'

/**
 * Every test fails on a content security policy violation, so each flow (Anki import,
 * review, the FSRS trainer's threads, offline) also checks that the policy lets it work.
 * A test that triggers one on purpose removes it from `cspViolations`.
 */
export const test = base.extend<{ cspViolations: string[] }>({
  cspViolations: [
    async ({ page }, use) => {
      const violations: string[] = []
      page.on('console', (message) => {
        if (/Content Security Policy/i.test(message.text()))
          violations.push(message.text())
      })
      await page.addInitScript(() => {
        document.addEventListener('securitypolicyviolation', (event) => {
          console.error(
            `Content Security Policy violation: ${event.violatedDirective} ${event.blockedURI}`,
          )
        })
      })
      await use(violations)
      expect(violations, 'content security policy violations').toEqual([])
    },
    { auto: true },
  ],
})
