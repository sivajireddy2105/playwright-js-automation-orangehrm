import { expect } from '@playwright/test'

export class PIMPage {

    constructor(page) {
        this.page = page

        // PIM module navigation and page-state locators.
        this.pimMenu = page.getByRole('link', { name: 'PIM', exact: true })
        this.pimHeading = page.locator('span.oxd-topbar-header-breadcrumb')

        this.employeeListLink = page.getByRole('link', { name: 'Employee List', exact: true })

        // Employee list and search locators.
        this.searchEmployeeId = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Employee Id' })
            .locator('input')

        this.searchButton = page.getByRole('button', { name: 'Search' })
        this.employeeTable = page.locator('.oxd-table')
        this.employeeRows = this.employeeTable.locator('.oxd-table-body .oxd-table-card')

        // Add employee form locators.
        this.addEmployeeButton = page.locator(
            '//button[@class="oxd-button oxd-button--medium oxd-button--secondary"]'
        )

        this.firstName = page.getByPlaceholder('First Name')
        this.middleName = page.getByPlaceholder('Middle Name')
        this.lastName = page.getByPlaceholder('Last Name')

        this.saveButton = page.getByRole('button', {
            name: ' Save ',
            exact: true
        })

        this.loadingSpinner = page.locator('.oxd-loading-spinner').first()
        this.formLoader = page.locator('.oxd-form-loader')

        // Employee ID duplicate validation.
        this.employeeIdError = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Employee Id' })
            .getByText('Employee Id already exists')

        // Employee details page locators.
        this.employeeFullName = page.locator('div.orangehrm-edit-employee-name')

        this.employeeId = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Employee Id' })
            .locator('input')

        // Employee list action buttons.
        this.editIcon = page.locator('button:has(i.bi-pencil-fill)')
        this.deleteIcon = page.locator('button:has(i.bi-trash)')

        // Delete confirmation.
        this.confirmDeleteButton = page.getByRole('button', {
            name: 'Yes, Delete'
        })

        // Mandatory field validation.
        this.lastNameRequiredError = this.lastName.locator(
            'xpath=../following-sibling::span[contains(@class, "oxd-input-field-error-message")]'
        )

        // Create Login Details controls.
        this.createLoginDetailsToggle = page.locator(
            '.oxd-switch-wrapper .oxd-switch-input'
        )

        this.createLoginDetailsCheckbox = page.locator(
            '.oxd-switch-wrapper input[type="checkbox"]'
        )

        this.userNameInput = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Username' })
            .locator('input')

        this.usernameAlreadyExistsError = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Username' })
            .getByText('Username already exists', { exact: true })

        this.enabledRadio = page.locator('input[type="radio"][value="1"]')

        // Password locators.
        // Password
        // Password
        this.passwordInput = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Password' })
            .filter({ hasNotText: 'Confirm Password' })
            .locator('input')
            .first()

        // Confirm Password
        this.confirmPasswordInput = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Confirm Password' })
            .locator('input')
            .last()

        this.passwordMismatchError = page.getByText(
            'Passwords do not match',
            { exact: true }
        )

        // Creation failure diagnostics.
        this.validationMessages = page.locator(
            '.oxd-input-field-error-message'
        )

        this.toastMessages = page.locator(
            '.oxd-toast-content-text'
        )
    }


    // Open the PIM module.
    async navigateToPIM() {
        await this.pimMenu.click()

        await expect(this.pimHeading).toHaveText('PIM', {
            timeout: 30000
        })
    }


    // Open an employee record for editing.
    async editEmployee(row) {
        await row.locator(this.editIcon).click()

        await expect(this.page).toHaveURL(
            /\/pim\/viewPersonalDetails\/empNumber\/\d+/,
            { timeout: 30000 }
        )

        await this.waitForEmployeeFormReady()

        await expect(this.lastName).toBeVisible({
            timeout: 30000
        })
    }


    // Delete an employee.
    async deleteEmployee(row) {
        await row.locator(this.deleteIcon).click()

        await expect(this.confirmDeleteButton).toBeVisible({
            timeout: 30000
        })

        await expect(this.confirmDeleteButton).toBeEnabled({
            timeout: 30000
        })

        await this.confirmDeleteButton.click()
    }


    // Verify that an employee no longer exists.
    async verifyEmployeeDeleted(employeeId) {
        await expect(this.searchEmployeeId).toBeVisible({
            timeout: 30000
        })

        await this.searchEmployeeId.fill(employeeId)

        await expect(this.searchEmployeeId).toHaveValue(employeeId)

        const responsePromise =
            this.waitForEmployeeListResponse(employeeId)

        await this.searchButton.click()

        await responsePromise

        const deletedEmployeeRow =
            this.getEmployeeRowById(employeeId)

        await expect(deletedEmployeeRow).toHaveCount(0, {
            timeout: 30000
        })
    }


    // Open the Add Employee form.
    async navigateToAddEmployee() {
        await expect(this.addEmployeeButton).toBeVisible({
            timeout: 30000
        })

        await this.addEmployeeButton.click()

        await expect(this.page).toHaveURL(
            /\/pim\/addEmployee/,
            { timeout: 30000 }
        )

        await expect(this.loadingSpinner).toBeHidden({
            timeout: 30000
        })

        await expect(this.firstName).toBeVisible({
            timeout: 30000
        })

        await expect(this.firstName).toBeEditable()
    }


    // Create an employee without login details.
    async addNewEmployee(firstName, middleName, lastName) {
        await this.firstName.fill(firstName)
        await this.middleName.fill(middleName)
        await this.lastName.fill(lastName)

        await this.saveButton.click()

        const duplicateEmployeeId = await this.employeeIdError
            .waitFor({
                state: 'visible',
                timeout: 5000
            })
            .then(() => true)
            .catch(() => false)

        if (duplicateEmployeeId) {
            const uniqueEmployeeId = String(
                Math.floor(100000 + Math.random() * 900000)
            )

            await this.employeeId.fill(uniqueEmployeeId)

            await expect(this.employeeId).toHaveValue(uniqueEmployeeId)

            await this.saveButton.click()
        }

        // Verify creation and capture useful diagnostics if it fails.
        await this.waitForEmployeeCreation()

        await expect(this.firstName).toBeVisible({
            timeout: 30000
        })

        await expect(this.lastName).toBeVisible({
            timeout: 30000
        })

        await expect(this.employeeId).toHaveValue(/\S+/, {
            timeout: 30000
        })

        await expect(this.firstName).toHaveValue(firstName)
        await expect(this.middleName).toHaveValue(middleName)
        await expect(this.lastName).toHaveValue(lastName)
    }


    // Update employee information.
    async updateEmployeeDetails({
        firstName,
        middleName,
        lastName
    } = {}) {

        await this.waitForEmployeeFormReady()

        if (firstName !== undefined) {
            await this.firstName.click()
            await this.firstName.press('Control+A')
            await this.firstName.press('Backspace')

            await expect(this.firstName).toHaveValue('')

            await this.firstName.fill(firstName)

            await expect(this.firstName).toHaveValue(firstName)
        }

        if (middleName !== undefined) {
            await this.middleName.click()
            await this.middleName.press('Control+A')
            await this.middleName.press('Backspace')

            await expect(this.middleName).toHaveValue('')

            await this.middleName.fill(middleName)

            await expect(this.middleName).toHaveValue(middleName)
        }

        if (lastName !== undefined) {
            await this.lastName.click()
            await this.lastName.press('Control+A')
            await this.lastName.press('Backspace')

            await expect(this.lastName).toHaveValue('')

            await this.lastName.fill(lastName)

            await expect(this.lastName).toHaveValue(lastName)
        }
    }


    // Save updated employee information.
    async saveEmployeeDetails() {
        const updatedFirstName = await this.firstName.inputValue()
        const updatedMiddleName = await this.middleName.inputValue()
        const updatedLastName = await this.lastName.inputValue()

        await this.saveButton.first().click()

        await expect(this.formLoader).toBeHidden({
            timeout: 30000
        })

        await expect(this.firstName).toHaveValue(updatedFirstName, {
            timeout: 30000
        })

        await expect(this.middleName).toHaveValue(updatedMiddleName, {
            timeout: 30000
        })

        await expect(this.lastName).toHaveValue(updatedLastName, {
            timeout: 30000
        })
    }


    // Return to Employee List.
    async navigateToEmployeeList() {
        const responsePromise =
            this.waitForEmployeeListResponse()

        await this.employeeListLink.click()

        await responsePromise

        await expect(this.page).toHaveURL(
            /\/pim\/viewEmployeeList/,
            { timeout: 30000 }
        )

        await expect(this.searchEmployeeId).toBeVisible({
            timeout: 30000
        })

        await expect(this.employeeTable).toBeVisible({
            timeout: 30000
        })
    }


    // Search for an employee by ID.
    async searchEmployeeById(employeeId) {
        await expect(this.searchEmployeeId).toBeVisible({
            timeout: 30000
        })

        await this.searchEmployeeId.fill(employeeId)

        await expect(this.searchEmployeeId).toHaveValue(employeeId)

        const responsePromise =
            this.waitForEmployeeListResponse(employeeId)

        await this.searchButton.click()

        await responsePromise

        const matchingEmployeeRow =
            this.getEmployeeRowById(employeeId)

        await expect(matchingEmployeeRow).toHaveCount(1, {
            timeout: 30000
        })

        await expect(matchingEmployeeRow).toBeVisible({
            timeout: 30000
        })

        return matchingEmployeeRow
    }


    // Return the employee row matching the supplied ID.
    getEmployeeRowById(employeeId) {
        return this.employeeRows.filter({
            has: this.page.locator(
                '.oxd-table-cell:nth-child(2)',
                { hasText: employeeId }
            )
        })
    }


    // Find an employee by ID.
    async findEmployeeById(employeeId) {
        const row = this.getEmployeeRowById(employeeId)

        await expect(row).toHaveCount(1, {
            timeout: 30000
        })

        await expect(row).toBeVisible({
            timeout: 30000
        })

        return row
    }


    // Verify mandatory Last Name validation.
    async verifyLastNameRequired() {
        await expect(this.lastNameRequiredError).toBeVisible({
            timeout: 10000
        })
    }


    // Enter Last Name and verify the required error disappears.
    async enterLastName(lastName) {
        await this.lastName.fill(lastName)

        await expect(this.lastName).toHaveValue(lastName)

        await expect(this.lastNameRequiredError).toBeHidden({
            timeout: 10000
        })
    }


    // Enable Create Login Details.
    async enableCreateLoginDetails() {
        await expect(this.createLoginDetailsCheckbox).not.toBeChecked()

        await this.createLoginDetailsToggle.click()

        await expect(this.createLoginDetailsCheckbox).toBeChecked()

        await expect(this.userNameInput).toBeVisible({
            timeout: 10000
        })

        await expect(this.passwordInput).toBeVisible({
            timeout: 10000
        })

        await expect(this.confirmPasswordInput).toBeVisible({
            timeout: 10000
        })
    }


    // Verify the default login status.
    async verifyLoginDetailsDefaults() {
        await expect(this.enabledRadio).toBeChecked()
    }


    // Enter login credentials.
    async enterLoginDetails(userName, password, confirmPassword) {
        await this.userNameInput.fill(userName)
        await this.passwordInput.fill(password)
        await this.confirmPasswordInput.fill(confirmPassword)

        await expect(this.userNameInput).toHaveValue(userName)
        await expect(this.passwordInput).toHaveValue(password)
        await expect(this.confirmPasswordInput).toHaveValue(confirmPassword)
    }


    // Verify duplicate username validation.
    async verifyUsernameAlreadyExists() {
        await expect(this.usernameAlreadyExistsError).toBeVisible({
            timeout: 30000
        })

        await expect(this.usernameAlreadyExistsError).toHaveText(
            'Username already exists'
        )
    }


    // Verify password mismatch validation.
    async verifyPasswordMismatch() {
        await expect(this.passwordMismatchError).toBeVisible({
            timeout: 10000
        })
    }


    // Correct the confirmation password.
    async correctConfirmPassword(password) {
        await this.confirmPasswordInput.fill(password)

        await expect(this.confirmPasswordInput).toHaveValue(password)

        await expect(this.passwordMismatchError).toBeHidden({
            timeout: 10000
        })
    }


    // Save employee with ESS login details.
    async saveNewEmployee() {
        await this.saveButton.click()

        const duplicateEmployeeId = await this.employeeIdError
            .waitFor({
                state: 'visible',
                timeout: 5000
            })
            .then(() => true)
            .catch(() => false)

        if (duplicateEmployeeId) {
            const uniqueEmployeeId = String(
                Math.floor(100000 + Math.random() * 900000)
            )

            await this.employeeId.fill(uniqueEmployeeId)

            await expect(this.employeeId).toHaveValue(uniqueEmployeeId)

            await this.saveButton.click()
        }

        // Verify creation and capture useful diagnostics if it fails.
        await this.waitForEmployeeCreation()

        await expect(this.loadingSpinner).toBeHidden({
            timeout: 30000
        })

        await expect(this.firstName).toBeVisible({
            timeout: 30000
        })

        await expect(this.lastName).toBeVisible({
            timeout: 30000
        })
    }


    // Capture the employee creation failure details.
    async waitForEmployeeCreation() {
        try {
            await expect(this.page).toHaveURL(
                /\/pim\/viewPersonalDetails\/empNumber\/\d+/,
                { timeout: 30000 }
            )

            return true
        } catch (error) {
            // Capture diagnostics only while the page is still available.
            let currentUrl = 'Page or browser already closed'
            let validationMessages = []
            let toastMessages = []

            if (!this.page.isClosed()) {
                try {
                    currentUrl = this.page.url()

                    validationMessages =
                        await this.validationMessages.allTextContents()

                    toastMessages =
                        await this.toastMessages.allTextContents()
                } catch (diagnosticError) {
                    console.log(
                        'Unable to collect additional diagnostics:',
                        diagnosticError.message
                    )
                }
            }

            console.error('\n========== EMPLOYEE CREATION FAILURE ==========')
            console.error('Current URL:', currentUrl)
            console.error('Validation messages:', validationMessages)
            console.error('Toast messages:', toastMessages)
            console.error('Original error:', error.message)
            console.error('================================================\n')

            throw error
        }
    }

    // Retrieve the generated Employee ID.
    async getEmployeeId() {
        await expect(this.employeeId).toHaveValue(/\S+/, {
            timeout: 30000
        })

        return await this.employeeId.inputValue()
    }


    // Wait until the employee form is ready.
    async waitForEmployeeFormReady() {
        await expect(this.formLoader).toBeHidden({
            timeout: 30000
        })

        await expect(this.firstName).toBeVisible({
            timeout: 30000
        })

        await expect(this.firstName).toBeEditable({
            timeout: 30000
        })

        await this.firstName.click({
            trial: true,
            timeout: 30000
        })
    }


    // Wait for the Employee List API response.
    async waitForEmployeeListResponse(employeeId) {
        const response = await this.page.waitForResponse(response => {
            const request = response.request()

            if (request.method() !== 'GET') {
                return false
            }

            const url = new URL(response.url())

            if (!url.pathname.endsWith('/api/v2/pim/employees')) {
                return false
            }

            if (
                url.searchParams.get('includeEmployees') !==
                'onlyCurrent'
            ) {
                return false
            }

            const responseEmployeeId =
                url.searchParams.get('employeeId')

            return employeeId
                ? responseEmployeeId === String(employeeId)
                : !responseEmployeeId
        }, {
            timeout: 30000
        })

        expect(
            response.ok(),
            `Employee list API request failed: ${response.status()} ${response.url()}`
        ).toBeTruthy()

        return response
    }
}