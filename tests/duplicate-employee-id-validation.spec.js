import { test, expect } from '@playwright/test'

import { LoginPage } from '../pages/LoginPage'
import { DashboardPage } from '../pages/DashboardPage'
import { PIMPage } from '../pages/PIMPage'
import { adminCredentials } from '../utils/testCredentials'

test('TC03.1 - Verify duplicate Employee ID is rejected during employee creation', async ({ page }) => {
    const loginPage = new LoginPage(page)
    const dashboardPage = new DashboardPage(page)
    const pimPage = new PIMPage(page)

    const uniqueSuffix = Date.now().toString()

    const originalFirstName = 'Milo'
    const originalLastName = `Original${uniqueSuffix}`

    const duplicateFirstName = 'Nemo'
    const duplicateLastName = `Duplicate${uniqueSuffix}`

    let originalEmployeeId = null
    let primaryError = null

    try {
        // Login as Admin.
        await page.goto('/', {
            waitUntil: 'domcontentloaded',
            timeout: 30000
        })

        await loginPage.login(
            adminCredentials.username,
            adminCredentials.password
        )

        await expect(dashboardPage.dashboardHeading).toBeVisible({
            timeout: 30000
        })

        // Create the original employee.
        await pimPage.navigateToPIM()
        await pimPage.navigateToAddEmployee()

        await pimPage.firstName.fill(originalFirstName)
        await pimPage.middleName.fill('')
        await pimPage.lastName.fill(originalLastName)

        await pimPage.saveButton.click()

        // Wait until OrangeHRM confirms employee creation.
        await pimPage.waitForEmployeeCreation()

        // Capture the Employee ID immediately after successful creation.
        originalEmployeeId = await pimPage.getEmployeeId()

        // Verify the saved employee details.
        await expect(pimPage.firstName).toHaveValue(originalFirstName)
        await expect(pimPage.middleName).toHaveValue('')
        await expect(pimPage.lastName).toHaveValue(originalLastName)

        expect(originalEmployeeId).toBeTruthy()

        console.log(
            'TC03.1 original Employee ID:',
            originalEmployeeId
        )

        // Open Add Employee and reuse the existing Employee ID.
        await pimPage.navigateToPIM()
        await pimPage.navigateToAddEmployee()

        await pimPage.firstName.fill(duplicateFirstName)
        await pimPage.lastName.fill(duplicateLastName)

        await expect(pimPage.employeeId).toBeEditable()

        await pimPage.employeeId.fill(originalEmployeeId)

        await expect(pimPage.employeeId).toHaveValue(
            originalEmployeeId
        )

        // Submit the duplicate Employee ID.
        await pimPage.saveButton.click()

        // Verify duplicate Employee ID validation.
        await expect(pimPage.employeeIdError).toBeVisible({
            timeout: 15000
        })

        await expect(pimPage.employeeIdError).toHaveText(
            'Employee Id already exists'
        )

        // Confirm that the duplicate employee was not created.
        await expect(page).toHaveURL(/\/pim\/addEmployee/)

        await expect(pimPage.firstName).toHaveValue(duplicateFirstName)

        await expect(pimPage.employeeId).toHaveValue(originalEmployeeId)

        // Verify the original employee remains unchanged.
        await pimPage.navigateToEmployeeList()

        const originalEmployeeRow =
            await pimPage.searchEmployeeById(originalEmployeeId)

        await expect(originalEmployeeRow).toContainText(
            originalFirstName
        )

        await expect(originalEmployeeRow).toContainText(
            originalLastName
        )

        await expect(originalEmployeeRow).toContainText(
            originalEmployeeId
        )

    } catch (error) {
        primaryError = error
        throw error

    } finally {
        // Delete only the original employee created by this test.
        if (!page.isClosed() && originalEmployeeId) {
            try {
                await pimPage.navigateToPIM()
                await pimPage.navigateToEmployeeList()

                const employeeCount =
                    await pimPage.searchEmployeeCountById(
                        originalEmployeeId
                    )

                if (employeeCount === 1) {
                    const employeeRow =
                        await pimPage.getEmployeeRowById(
                            originalEmployeeId
                        )

                    await pimPage.deleteEmployee(employeeRow)

                    await pimPage.verifyEmployeeDeleted(
                        originalEmployeeId
                    )

                    console.log(
                        `TC03.1 cleanup: employee ${originalEmployeeId} deleted`
                    )
                } else {
                    console.log(
                        `TC03.1 cleanup: employee ${originalEmployeeId} was not found`
                    )
                }

            } catch (cleanupError) {
                console.error(
                    'TC03.1 cleanup failed:',
                    cleanupError.message
                )

                if (!primaryError) {
                    throw cleanupError
                }
            }
        }
    }
})
