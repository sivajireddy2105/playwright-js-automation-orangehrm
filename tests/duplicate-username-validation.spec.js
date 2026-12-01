import { test, expect } from '@playwright/test'
import { LoginPage } from '../pages/LoginPage'
import { DashboardPage } from '../pages/DashboardPage'
import { PIMPage } from '../pages/PIMPage'
import { UserManagementPage } from '../pages/UserManagementPage'
import { adminCredentials } from '../utils/testCredentials'

test('TC08 - Verify duplicate username is rejected during employee account creation', async ({ page }) => {

    // Allow additional time for employee creation and duplicate-account validation.
    test.setTimeout(120000)

    const loginPage = new LoginPage(page)
    const dashboardPage = new DashboardPage(page)
    const pimPage = new PIMPage(page)
    const userManagementPage = new UserManagementPage(page)

    const uniqueSuffix = Date.now().toString()
    const firstEmployeeFirstName = 'Milo'
    const firstEmployeeLastName = `User${uniqueSuffix}`
    const existingUsername = `dup_user_${uniqueSuffix}`
    const password = `R!v9#${uniqueSuffix}Qa$7`
    const secondEmployeeFirstName = 'Nemo'
    const secondEmployeeLastName = `Duplicate${uniqueSuffix}`

    let firstEmployeeId = null
    let secondEmployeeId = null
    let primaryError = null

    try {
        await page.goto('/', {
            waitUntil: 'domcontentloaded',
            timeout: 30000
        })

        await loginPage.login(
            adminCredentials.username,
            adminCredentials.password
        )

        await expect(page).toHaveURL(/\/dashboard\/index/, {
            timeout: 30000
        })

        await expect(dashboardPage.dashboardHeading).toBeVisible({
            timeout: 30000
        })

        // Create the first employee and its login account.
        await pimPage.navigateToPIM()
        await pimPage.navigateToAddEmployee()

        await pimPage.firstName.fill(firstEmployeeFirstName)
        await pimPage.lastName.fill(firstEmployeeLastName)
        await pimPage.enableCreateLoginDetails()
        await pimPage.verifyLoginDetailsDefaults()

        await pimPage.enterLoginDetails(
            existingUsername,
            password,
            password
        )

        // Capture the generated ID before saving.
        // This also supports cleanup if the save helper fails
        // after the employee record has been created.
        firstEmployeeId = await pimPage.getEmployeeId()

        const savedFirstEmployeeId =
            await pimPage.saveNewEmployee()

        expect(savedFirstEmployeeId).toBe(firstEmployeeId)

        // Attempt to create another employee with the same username.
        await pimPage.navigateToEmployeeList()
        await pimPage.navigateToAddEmployee()

        await pimPage.firstName.fill(secondEmployeeFirstName)
        await pimPage.lastName.fill(secondEmployeeLastName)

        // Capture the generated ID before submitting.
        secondEmployeeId = await pimPage.getEmployeeId()

        await pimPage.enableCreateLoginDetails()
        await pimPage.verifyLoginDetailsDefaults()

        await pimPage.enterLoginDetails(
            existingUsername,
            password,
            password
        )

        console.log('TC08 first employee ID:', firstEmployeeId)

        // Submit; duplicate validation should follow.
        await pimPage.saveButton.click()

        await pimPage.verifyUsernameAlreadyExists()

    } catch (error) {
        primaryError = error
        throw error

    } finally {
        if (!page.isClosed()) {
            const cleanupErrors = []

            // Remove the login account if it exists.
            // Do not depend on a flag set only after employee creation.
            try {
                await dashboardPage.navigateToAdmin()
                await userManagementPage.verifySystemUsersPage()

                await userManagementPage.deleteSystemUserIfExists(
                    existingUsername
                )

                await userManagementPage.verifySystemUserDeleted(
                    existingUsername
                )

                console.log(
                    'TC08 cleanup: system user cleanup verified'
                )

            } catch (cleanupError) {
                cleanupErrors.push(cleanupError)

                console.error(
                    'TC08 cleanup: system user cleanup failed:',
                    cleanupError.message
                )
            }

            // Check and remove both employee records independently.
            for (const employeeId of [
                secondEmployeeId,
                firstEmployeeId
            ]) {
                if (!employeeId) continue

                try {
                    await pimPage.navigateToPIM()
                    await pimPage.navigateToEmployeeList()

                    const employeeCount =
                        await pimPage.searchEmployeeCountById(employeeId)

                    if (employeeCount === 1) {
                        const employeeRow =
                            await pimPage.getEmployeeRowById(employeeId)

                        await pimPage.deleteEmployee(employeeRow)
                        await pimPage.verifyEmployeeDeleted(employeeId)

                        console.log(
                            `TC08 cleanup: employee ${employeeId} deleted`
                        )

                    } else {
                        console.log(
                            `TC08 cleanup: employee ${employeeId} was not found`
                        )
                    }

                } catch (cleanupError) {
                    cleanupErrors.push(cleanupError)

                    console.error(
                        `TC08 cleanup failed for employee ${employeeId}:`,
                        cleanupError.message
                    )
                }
            }

            // Preserve the original test failure.
            // If the test passed, report the first cleanup failure.
            if (!primaryError && cleanupErrors.length > 0) {
                throw cleanupErrors[0]
            }
        }
    }
})