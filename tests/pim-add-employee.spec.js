import { test, expect } from '@playwright/test'

import { LoginPage } from '../pages/LoginPage'
import { DashboardPage } from '../pages/DashboardPage'
import { PIMPage } from '../pages/PIMPage'
import { adminCredentials } from '../utils/testCredentials'


// This scenario validates the complete employee lifecycle:
// create, retrieve, update, verify, delete, and confirm deletion.
test('TC03 - Verify user can create, update and delete an employee', async ({ page }) => {

    // This is a multi-step end-to-end lifecycle test involving several
    // server interactions. Allow additional execution time without
    // introducing fixed delays or weakening individual assertions.
    test.setTimeout(60000)

    // Arrange: initialize the page objects needed for authentication and employee management.
    const loginPage = new LoginPage(page)
    const dashboardPage = new DashboardPage(page)
    const pimPage = new PIMPage(page)

    // Use dynamic values so the test does not collide with existing employee records.
    const firstName = 'Reddy'
    const uniqueSuffix = Date.now().toString()
    const lastName = `T${uniqueSuffix}`
    const middleName = 'QA'

    // Track the created employee so cleanup can run if a later step fails.
    let generatedEmployeeId = null
    let primaryError = null

    try {

        // Act: open the application and sign in with admin credentials.
        await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 30000 })
        await loginPage.login(adminCredentials.username, adminCredentials.password)

        // Assert: confirm the user has reached the dashboard after login.
        await expect(page).toHaveURL(/\/dashboard\/index/, { timeout: 30000 })
        await expect(dashboardPage.dashboardHeading).toBeVisible()

        // Act: navigate to the PIM module and open the add-employee form.
        await pimPage.navigateToPIM()
        await expect(pimPage.pimHeading).toHaveText('PIM')

        await pimPage.navigateToAddEmployee()
        generatedEmployeeId = await pimPage.addNewEmployee(
            firstName,
            middleName,
            lastName
        )

        // Assert: verify the employee details were saved correctly.
        await expect(pimPage.firstName).toHaveValue(firstName)
        await expect(pimPage.middleName).toHaveValue(middleName)
        await expect(pimPage.lastName).toHaveValue(lastName)

        // Navigate to Employee List and wait for the initial list to load.
        await pimPage.navigateToEmployeeList()

        // Search for the newly created employee using its generated ID.
        const newlyAddedEmployeeRow =
            await pimPage.searchEmployeeById(generatedEmployeeId)

        // Confirm that the employee record is available before editing.
        await expect(newlyAddedEmployeeRow).toBeVisible()

        // Open the created employee's details page for editing.
        await pimPage.editEmployee(newlyAddedEmployeeRow)

        // Prepare the updated employee information.
        const updatedFirstName = `${firstName}21`
        const updatedLastName = `U${Date.now().toString()}`

        // Update the first name and last name.
        await pimPage.updateEmployeeDetails({
            firstName: updatedFirstName,
            lastName: updatedLastName
        })

        // Save the updated employee information.
        await pimPage.saveEmployeeDetails()

        // Return to Employee List after saving the employee details.
        await pimPage.navigateToEmployeeList()

        // Search again using the original Employee ID.
        // The Employee ID should remain unchanged after updating personal details.
        const updatedEmployeeRow =
            await pimPage.searchEmployeeById(generatedEmployeeId)

        // Verify that the same employee record contains all updated information.
        // Row-level assertions avoid depending on fragile cell-index assumptions.
        await expect(updatedEmployeeRow).toContainText(generatedEmployeeId)
        await expect(updatedEmployeeRow).toContainText(
            `${updatedFirstName} ${middleName}`
        )
        await expect(updatedEmployeeRow).toContainText(updatedLastName)

        // Delete the same employee after verifying the updated information.
        await pimPage.deleteEmployee(updatedEmployeeRow)

        // Confirm that the employee no longer appears in the filtered list.
        await pimPage.verifyEmployeeDeleted(generatedEmployeeId)

    } catch (error) {
        primaryError = error
        throw error

    } finally {

        // Run cleanup only when an Employee ID was successfully captured.
        if (generatedEmployeeId && !page.isClosed()) {
            try {
                console.log(
                    `TC03 cleanup: checking employee ${generatedEmployeeId}`
                )

                // Return to Employee List if the test failed on another page.
                if (!page.url().includes('/pim/viewEmployeeList')) {
                    await pimPage.navigateToEmployeeList()
                }

                // Handle a delete confirmation dialog left open by a failed step.
                if (
                    await pimPage.confirmDeleteButton
                        .isVisible()
                        .catch(() => false)
                ) {
                    await pimPage.confirmDeleteButton.click()
                }

                // Search for the exact employee created by this test.
                await expect(pimPage.searchEmployeeId).toBeVisible({
                    timeout: 30000
                })

                await pimPage.searchEmployeeId.fill(generatedEmployeeId)

                const responsePromise =
                    pimPage.waitForEmployeeListResponse(generatedEmployeeId)

                await pimPage.searchButton.click()

                await responsePromise

                const employeeRow =
                    pimPage.getEmployeeRowById(generatedEmployeeId)

                const employeeCount = await employeeRow.count()

                if (employeeCount === 1) {
                    console.log(
                        `TC03 cleanup: deleting employee ${generatedEmployeeId}`
                    )

                    await pimPage.deleteEmployee(employeeRow)
                }

                // Confirm that the employee no longer exists.
                await pimPage.verifyEmployeeDeleted(generatedEmployeeId)

                console.log(
                    `TC03 cleanup: employee ${generatedEmployeeId} is absent`
                )

            } catch (cleanupError) {

                console.error(
                    `TC03 cleanup failed for employee ${generatedEmployeeId}:`,
                    cleanupError.message
                )

                // Preserve the original test failure if one already occurred.
                if (!primaryError) {
                    throw cleanupError
                }
            }
        }
    }
})