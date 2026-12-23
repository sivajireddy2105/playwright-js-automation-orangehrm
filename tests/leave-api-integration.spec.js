import { test, expect } from '@playwright/test'
import { LoginPage } from '../pages/LoginPage'
import { LeavePage } from '../pages/LeavePage'
import { adminCredentials } from '../utils/testCredentials'

test.describe('TC04 API Integration - Occupied Leave Date Ranges', () => {

    test('Verify occupied leave date ranges using the live OrangeHRM API', async ({ page }) => {

        test.setTimeout(60000)

        // Step 1: Login to the existing OrangeHRM application.
        const loginPage = new LoginPage(page)

        await page.goto('/')

        await loginPage.login(
            adminCredentials.username,
            adminCredentials.password
        )

        // Step 2: Initialize LeavePage using the authenticated page.
        const leavePage = new LeavePage(page)

        // Step 3: Retrieve occupied leave ranges from the live API.
        // This operation only sends a GET request.
        const fromDate = '2026-12-01'
        const toDate = '2026-12-31'

        const occupiedRanges =
            await leavePage.getOccupiedLeaveDateRanges(
                fromDate,
                toDate
            )

        // Step 4: Validate the returned data structure.
        expect(Array.isArray(occupiedRanges)).toBe(true)

        for (const range of occupiedRanges) {
            expect(range).toHaveProperty('start')
            expect(range).toHaveProperty('end')

            expect(range.start).toMatch(/^\d{4}-\d{2}-\d{2}$/)
            expect(range.end).toMatch(/^\d{4}-\d{2}-\d{2}$/)

            // ISO date strings can be compared chronologically.
            expect(range.end >= range.start).toBe(true)
        }

        // Step 5: Display the live API result for review.
        console.log('\n--- Live Occupied Leave Date Ranges ---')
        console.log(`Requested range: ${fromDate} to ${toDate}`)
        console.log(`Records returned: ${occupiedRanges.length}`)
        console.log(JSON.stringify(occupiedRanges, null, 2))

        console.log('\n--- Live API Integration Validation ---')
        console.log('API retrieval: Successful')
        console.log('Response structure: Valid')
        console.log('Date format: Valid')
        console.log('Date range ordering: Valid')
    })

})