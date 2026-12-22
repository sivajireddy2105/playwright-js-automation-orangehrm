import { expect } from '@playwright/test'

export class UserManagementPage {
    constructor(page) {
        this.page = page

        // =========================
        // System Users page
        // =========================

        this.topBarHeader = page.locator('span.oxd-topbar-header-breadcrumb')

        this.systemUsersHeading = page.getByRole('heading', {
            name: /System Users/i,
            exact: true
        })

        this.addButton = page.getByRole('button', {
            name: /Add/i,
            exact: true
        })

        // =========================
        // Add User page
        // =========================

        this.addUserHeading = page.getByRole('heading', {
            name: /Add User/i,
            exact: true
        })

        this.userRoleDropdown = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'User Role' })
            .locator('.oxd-select-text-input')

        this.employeeNameInput = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Employee Name' })
            .locator('input')

        this.statusDropdown = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Status' })
            .locator('.oxd-select-text-input')

        this.usernameInput = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Username' })
            .locator('input')

        this.passwordInput = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Password' })
            .locator('input')
            .first()

        this.confirmPasswordInput = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Confirm Password' })
            .locator('input')
            .last()

        this.saveButton = page.getByRole('button', {
            name: /Save/i,
            exact: true
        })

        // =========================
        // System users search
        // =========================

        this.searchUsernameInput = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Username' })
            .locator('input')

        this.searchButton = page.getByRole('button', {
            name: /Search/i,
            exact: true
        })

        this.userTable = page.locator('.oxd-table')

        this.userRows = this.userTable.locator(
            '.oxd-table-body .oxd-table-card'
        )

        this.confirmDeleteButton = page.getByRole('button', {
            name: 'Yes, Delete'
        })
    }


    // =========================
    // System Users page
    // =========================

    async verifySystemUsersPage() {
        await expect(this.topBarHeader).toHaveText(
            /Admin\s*User Management/
        )

        await expect(this.systemUsersHeading).toBeVisible()
    }


    async openAddUserPage() {
        await this.addButton.click()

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

        await expect(this.userTable).toBeVisible({
            timeout: 30000
        })

        await expect(
            this.userTable.locator('.oxd-table-header')
        ).toBeVisible({
            timeout: 30000
        })
    }


    async SearchAndverifySystemUser(username, employeename) {

        await expect(this.userTable).toBeVisible()
        await expect(this.searchUsernameInput).toBeVisible()
        await expect(this.searchButton).toBeEnabled()

        await this.searchUsernameInput.fill(username)

        await expect(this.searchUsernameInput).toHaveValue(username)

        await this.searchButton.click()

        const userRow = this.userRows.filter({
            hasText: username
        })

        await expect(userRow).toHaveCount(1, {
            timeout: 30000
        })

        await expect(userRow).toBeVisible()
        await expect(userRow).toContainText('Admin')
        await expect(userRow).toContainText(employeename)
        await expect(userRow).toContainText('Enabled')

        return userRow
    }


    // Search for a system user by username.
    async searchSystemUserByUsername(username) {

        await expect(this.searchUsernameInput).toBeVisible({
            timeout: 30000
        })

        await this.searchUsernameInput.fill(username)

        await this.searchButton.click()

        const userRow = this.userRows.filter({
            has: this.page.getByText(username, {
                exact: true
            })
        })

        await expect(userRow).toHaveCount(1, {
            timeout: 30000
        })

        await expect(userRow).toBeVisible()

        return userRow
    }


    // Delete a system user by its unique username.
    async deleteSystemUser(username) {

        const userRow = await this.searchSystemUserByUsername(username)

        const deleteButton = userRow.locator(
            'button:has(i.bi-trash)'
        )

        await expect(deleteButton).toBeVisible()
        await deleteButton.click()

        await expect(this.confirmDeleteButton).toBeVisible({
            timeout: 30000
        })

        await expect(this.confirmDeleteButton).toBeEnabled()

        await this.confirmDeleteButton.click()

        await expect(userRow).toHaveCount(0, {
            timeout: 30000
        })
    }


    // Verify that a system user no longer exists.
    async verifySystemUserDeleted(username) {

        await this.searchUsernameInput.fill(username)

        await this.searchButton.click()

        const userRow = this.userRows.filter({
            has: this.page.getByText(username, {
                exact: true
            })
        })

        await expect(userRow).toHaveCount(0, {
            timeout: 30000
        })
    }


    // Delete a system user if the supplied username exists.
    async deleteSystemUserIfExists(username) {

        await expect(this.searchUsernameInput).toBeVisible({
            timeout: 30000
        })

        await this.searchUsernameInput.fill(username)

        await this.searchButton.click()

        const userRow = this.userRows.filter({
            has: this.page.getByText(username, {
                exact: true
            })
        })

        // Wait for the search results to render before deciding
        // that the user does not exist.
        try {
            await expect(userRow).toHaveCount(1, {
                timeout: 10000
            })
        } catch (error) {

            const rowCount = await userRow.count()

            if (rowCount === 0) {
                console.log(
                    `TC05 cleanup: system user "${username}" was not found`
                )

                return false
            }

            throw error
        }

        const deleteButton = userRow.locator(
            'button:has(i.bi-trash)'
        )

        await expect(deleteButton).toBeVisible()

        await deleteButton.click()

        await expect(this.confirmDeleteButton).toBeVisible({
            timeout: 30000
        })

        await this.confirmDeleteButton.click()

        await expect(userRow).toHaveCount(0, {
            timeout: 30000
        })

        console.log(
            `TC05 cleanup: system user "${username}" deleted`
        )

        return true
    }
}