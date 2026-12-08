import { expect } from '@playwright/test'

export class UserManagementPage {
    constructor(page) {
        this.page = page

        // =========================
        // System Users page
        // =========================

        // Single topbar header container
        // System users page displays: Admin / User Management
        this.topBarHeader = page.locator('span.oxd-topbar-header-breadcrumb')

        this.systemUsersHeading = page.getByRole('heading', { name: /System Users/i, exact: true })

        this.addButton = page.getByRole('button', { name: /Add/i, exact: true })

        // =========================
        // Add User page
        // =========================

        this.addUserHeading = page.getByRole('heading', { name: /Add User/i, exact: true })

        // User role
        this.userRoleDropdown = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'User Role' })
            .locator('.oxd-select-text-input')

        // Employee name
        this.employeeNameInput = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Employee Name' })
            .locator('input')

        // Status 
        this.statusDropdown = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Status' })
            .locator('.oxd-select-text-input')

        // Username
        this.usernameInput = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Username' })
            .locator('input')

        // Password 
        this.passwordInput = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Password' })
            .locator('input').first()

        // Confirm Password
        this.confirmPasswordInput = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Confirm Password' })
            .locator('input').last()

        // Save button
        this.saveButton = page.getByRole('button', { name: /Save/i, exact: true })


        // System users search
        this.searchUsernameInput = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Username' })
            .locator('input')

        this.searchButton = page.getByRole('button', { name: /Search/i, exact: true })

        // User records
        this.userTable = page.locator('.oxd-table')
        this.userRows = this.userTable.locator('.oxd-table-body .oxd-table-card')
    }


    // =========================
    // System Users page
    // =========================
    async verifySystemUsersPage() {

        await expect(this.topBarHeader).toHaveText(/Admin\s*User Management/)

        await expect(this.systemUsersHeading).toBeVisible()
    }

    // Verify add users page
    async openAddUserPage() {

        await this.addButton.click()

        // Add User page header is only "Admin"
        await expect(this.topBarHeader).toHaveText('Admin')

        await expect(this.addUserHeading).toBeVisible()
    }


    async addSystemUser({ employeeName, username, password }) {

        // User role
        await this.userRoleDropdown.click()
        await this.page.getByRole('option', {
            name: /Admin/i,
            exact: true
        }).click()

        // Employee name
        await this.employeeNameInput.fill(employeeName)

        const employeeSuggestion = this.page.getByRole('option', {
            name: employeeName,
            exact: true
        }).first()

        await expect(employeeSuggestion).toBeVisible()
        await employeeSuggestion.click()

        // Status
        await this.statusDropdown.click()
        await this.page.getByRole('option', {
            name: /Enabled/i,
            exact: true
        }).click()

        // Username
        await this.usernameInput.fill(username)

        // Password
        await this.passwordInput.fill(password)
        await this.confirmPasswordInput.fill(password)

        // Save
        await this.saveButton.click()

        // Wait for save operation to complete
        const loadingSpinner = this.page.locator('.oxd-loading-spinner')
        await expect(loadingSpinner).toBeHidden({
            timeout: 30000
        })

        await expect(this.page).toHaveURL(
            /\/admin\/viewSystemUsers/,
            { timeout: 30000 }
        )

        await expect(this.systemUsersHeading).toBeVisible({
            timeout: 30000
        })

        await expect(this.searchUsernameInput).toBeVisible({
            timeout: 30000
        })
        // Wait for the System Users table to finish loading
        await expect(this.userTable).toBeVisible({
            timeout: 30000
        })

        await expect(this.userTable.locator('.oxd-table-header')).toBeVisible({
            timeout: 30000
        })
    }


    async SearchAndverifySystemUser(username, employeename) {

        // Ensure the System Users table is ready before starting a new search.
        await expect(this.userTable).toBeVisible()
        await expect(this.searchUsernameInput).toBeVisible()
        await expect(this.searchButton).toBeEnabled()

        // Search using the unique username created by this test.
        await this.searchUsernameInput.fill(username)
        await expect(this.searchUsernameInput).toHaveValue(username)

        await this.searchButton.click()

        // Wait specifically for the newly created user's row.
        // This avoids relying on the total row count while old table data may still be displayed.
        const userRow = this.userRows.filter({
            hasText: username
        })

        await expect(userRow).toHaveCount(1, {
            timeout: 30000
        })

        // Verify the retrieved record belongs to the expected employee and has the expected settings.
        await expect(userRow).toBeVisible()
        await expect(userRow).toContainText('Admin')
        await expect(userRow).toContainText(employeename)
        await expect(userRow).toContainText('Enabled')

        return userRow
    }
}