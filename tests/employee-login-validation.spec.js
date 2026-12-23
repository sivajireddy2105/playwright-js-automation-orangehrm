import { test, expect } from '@playwright/test'

import { LoginPage } from '../pages/LoginPage'
import { DashboardPage } from '../pages/DashboardPage'
import { PIMPage } from '../pages/PIMPage'
import { UserManagementPage } from '../pages/UserManagementPage'
import { adminCredentials } from '../utils/testCredentials'

test('TC07 - Verify employee creation with login details and ESS authentication', async ({ page }) => {

    // Allow additional time for the complete employee and ESS authentication lifecycle.
    test.setTimeout(120000)

    const loginPage = new LoginPage(page)
    const dashboardPage = new DashboardPage(page)
    const pimPage = new PIMPage(page)
    const userManagementPage = new UserManagementPage(page)

    const uniqueSuffix = Date.now().toString()
    const firstName = 'Milo'
    const lastName = `ESS${uniqueSuffix}`
    const userName = `ess_user_${uniqueSuffix}`
    const password = `R!v9#${uniqueSuffix}Qa$7`
    const mismatchedPassword = `${password}Mismatch`

    const employeeDisplayName = `${firstName} ${lastName}`

    let generatedEmployeeId = null
    let primaryError = null

    try {
        // 1. Login as Admin
        await page.goto('/', {
            waitUntil: 'domcontentloaded',
            timeout: 60000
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

        // 2. Navigate to PIM → Add Employee
        await pimPage.navigateToPIM()
        await pimPage.navigateToAddEmployee()

        // 3. Enter First Name only
        await pimPage.firstName.fill(firstName)
        await expect(pimPage.firstName).toHaveValue(firstName)

        // 4. Trigger mandatory-field validation
        await pimPage.saveButton.click()
        await pimPage.verifyLastNameRequired()

        // 5. Correct Last Name
        await pimPage.enterLastName(lastName)

        // 6. Enable Create Login Details
        await pimPage.enableCreateLoginDetails()

        // 7. Verify default login configuration
        await pimPage.verifyLoginDetailsDefaults()

        // 8. Enter login details
        await pimPage.enterLoginDetails(
            userName,
            password,
            mismatchedPassword
        )

        // 9. Trigger password mismatch validation
        await pimPage.saveButton.click()
        await pimPage.verifyPasswordMismatch()

        // 10. Correct Confirm Password
        await pimPage.correctConfirmPassword(password)

        // 11. Create employee and ESS account; capture ID immediately.
        generatedEmployeeId = await pimPage.saveNewEmployee()

        // 12. Verify employee creation
        await expect(pimPage.employeeFullName).toContainText(
            employeeDisplayName
        )

        await expect(pimPage.firstName).toHaveValue(firstName)
        await expect(pimPage.lastName).toHaveValue(lastName)

        expect(generatedEmployeeId).toBeTruthy()

        // 13. Logout Admin
        await dashboardPage.logout()

        // 14. Login using newly created ESS credentials
        await loginPage.login(userName, password)

        // 15. Verify successful authentication
        await expect(dashboardPage.dashboardHeading).toBeVisible({
            timeout: 30000
        })

        // 16. Verify created account is the active user
        const userProfileName = page.locator('.oxd-userdropdown-name')

        await expect(userProfileName).toHaveText(employeeDisplayName, {
            timeout: 30000
        })

        // 17. Verify Admin module is unavailable to ESS user
        const adminMenu = page.getByRole('link', {
            name: 'Admin',
            exact: true
        })

        await expect(adminMenu).toHaveCount(0)

    } catch (error) {
        primaryError = error
        throw error

    } finally {
        if (!page.isClosed() && generatedEmployeeId) {
            const cleanupErrors = []

            // Remove the ESS account first.
            try {
                const profileName = page.locator('.oxd-userdropdown-name')

                if (await profileName.isVisible().catch(() => false)) {
                    await dashboardPage.logout()
                }

                // Establish an Admin session for cleanup.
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

                await dashboardPage.navigateToAdmin()
                await userManagementPage.verifySystemUsersPage()

                await userManagementPage.deleteSystemUser(userName)
                await userManagementPage.verifySystemUserDeleted(userName)

                console.log('TC07 cleanup: ESS account deleted')

            } catch (cleanupError) {
                cleanupErrors.push(cleanupError)

                console.error(
                    'TC07 cleanup: ESS account cleanup failed:',
                    cleanupError.message
                )
            }

            // Remove the employee record.
            try {
                await pimPage.navigateToPIM()
                await pimPage.navigateToEmployeeList()

                const employeeCount =
                    await pimPage.searchEmployeeCountById(generatedEmployeeId)

                if (employeeCount === 1) {
                    const employeeRow =
                        await pimPage.getEmployeeRowById(generatedEmployeeId)

                    await pimPage.deleteEmployee(employeeRow)
                    await pimPage.verifyEmployeeDeleted(generatedEmployeeId)

                    console.log(
                        `TC07 cleanup: employee ${generatedEmployeeId} deleted`
                    )
                } else {
                    console.log(
                        `TC07 cleanup: employee ${generatedEmployeeId} was not found`
                    )
                }

            } catch (cleanupError) {
                cleanupErrors.push(cleanupError)

                console.error(
                    'TC07 cleanup: employee cleanup failed:',
                    cleanupError.message
                )
            }

            // Preserve the original test failure if one occurred.
            if (!primaryError && cleanupErrors.length > 0) {
                throw cleanupErrors[0]
            }
        }
    }
})