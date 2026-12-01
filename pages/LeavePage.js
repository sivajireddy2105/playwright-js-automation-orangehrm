import { expect } from '@playwright/test'

export class LeavePage {
    constructor(page) {
        this.page = page

        // --------------------------------------------------
        // Navigation locators
        // --------------------------------------------------

        this.leaveMenu = page.getByRole('link', {
            name: 'Leave',
            exact: true
        })

        this.applyLeaveLink = page.getByRole('link', {
            name: 'Apply',
            exact: true
        })

        this.leaveListLink = page.getByRole('link', {
            name: 'Leave List',
            exact: true
        })

        // --------------------------------------------------
        // Apply Leave page locators
        // --------------------------------------------------

        this.applyLeaveHeading = page.getByRole('heading', {
            name: 'Apply Leave',
            exact: true
        })

        this.noLeaveBalanceMessage = page.getByText(
            'No Leave Types with Leave Balance',
            { exact: true }
        )

        this.applyLeaveForm = page.locator('.oxd-form')
        this.formLoader = page.locator('.oxd-form-loader')

        this.leaveTypeGroup = page.locator('.oxd-input-group')
            .filter({
                has: page.getByText('Leave Type', { exact: true })
            })

        this.leaveTypeDropdown = this.leaveTypeGroup.locator(
            '.oxd-select-text-input'
        )

        this.leaveBalance = page.locator(
            '.orangehrm-leave-balance-text'
        )

        // From Date and To Date fields.
        this.fromDateGroup = page.locator('.oxd-input-group')
            .filter({
                has: page.getByText('From Date', { exact: true })
            })

        this.toDateGroup = page.locator('.oxd-input-group')
            .filter({
                has: page.getByText('To Date', { exact: true })
            })

        this.fromDate = this.fromDateGroup.getByPlaceholder(
            'yyyy-dd-mm',
            { exact: true }
        )

        this.toDate = this.toDateGroup.getByPlaceholder(
            'yyyy-dd-mm',
            { exact: true }
        )

        // Duration control.
        this.durationLabel = page.getByText('Duration', {
            exact: true
        })

        this.fullDayDuration = page.getByText('Full Day', {
            exact: true
        })

        // Comments field.
        this.commentsBox = page.locator('.oxd-input-group')
            .filter({
                has: page.getByText('Comments', { exact: true })
            })
            .locator('textarea')

        this.applyButton = page.getByRole('button', {
            name: 'Apply',
            exact: true
        })

        // --------------------------------------------------
        // Submission feedback locators
        // --------------------------------------------------

        this.overlapHeading = page.getByRole('heading', {
            name: 'Overlapping Leave Request(s) Found',
            exact: true
        })

        // --------------------------------------------------
        // Leave List page locators
        // --------------------------------------------------

        this.leaveListHeading = page.getByRole('heading', {
            name: 'Leave List',
            exact: true
        })

        this.leaveListFilter = page.locator('.oxd-table-filter')

        this.leaveListFromDate = this.leaveListFilter
            .getByPlaceholder('yyyy-dd-mm', { exact: true })
            .nth(0)

        this.leaveListToDate = this.leaveListFilter
            .getByPlaceholder('yyyy-dd-mm', { exact: true })
            .nth(1)

        this.searchButton = this.leaveListFilter.getByRole('button', {
            name: 'Search',
            exact: true
        })

        this.leaveListTable = page.locator('.oxd-table-body')

        this.leaveListLoader = page.locator('.oxd-table-loader')

        this.leaveListRows = this.leaveListTable.locator(
            '.oxd-table-row'
        )
    }

    // ==================================================
    // Navigation
    // ==================================================

    async navigateToLeave() {
        await this.leaveMenu.click()

        try {
            await expect(this.page).toHaveURL(
                /\/leave\/viewLeaveList/,
                { timeout: 15000 }
            )

            await expect(this.leaveListHeading).toBeVisible({
                timeout: 15000
            })

            await expect(this.applyLeaveLink).toBeVisible({
                timeout: 10000
            })

        } catch (error) {
            console.log('\n========== LEAVE NAVIGATION DEBUG ==========')
            console.log('Current URL:', this.page.url())
            console.log('Page title:', await this.page.title())

            console.log(
                'Visible page content:',
                (await this.page.locator('body').innerText()).slice(0, 4000)
            )

            console.log(
                'Leave List heading count:',
                await this.leaveListHeading.count()
            )

            console.log(
                'Application loader count:',
                await this.formLoader.count()
            )

            console.log('============================================\n')

            throw error
        }
    }

    async navigateToApplyLeave() {
        await expect(this.applyLeaveLink).toBeVisible({
            timeout: 15000
        })

        await this.applyLeaveLink.click()

        // Wait until the Apply Leave page is displayed.
        await expect(this.applyLeaveHeading).toBeVisible({
            timeout: 20000
        })

        // Wait until the form loader stops intercepting interactions.
        await expect(this.formLoader).toBeHidden({
            timeout: 20000
        })

        // Confirm the form has reached a meaningful state.
        await expect(
            this.noLeaveBalanceMessage.or(this.leaveTypeDropdown)
        ).toBeVisible({
            timeout: 15000
        })
    }

    async navigateToLeaveList() {
        await this.leaveListLink.click()

        await expect(this.leaveListHeading).toBeVisible({
            timeout: 30000
        })

        await expect(this.formLoader).toBeHidden({
            timeout: 30000
        })
    }

    // ==================================================
    // Leave availability and leave type selection
    // ==================================================

    async hasLeaveBalanceOptions() {
        await expect(this.applyLeaveHeading).toBeVisible({
            timeout: 30000
        })

        await expect(
            this.noLeaveBalanceMessage.or(this.leaveTypeDropdown)
        ).toBeVisible({
            timeout: 30000
        })

        if (await this.noLeaveBalanceMessage.isVisible()) {
            return false
        }

        await expect(this.leaveTypeDropdown).toBeVisible()

        return true
    }

    // Retrieve all available leave types dynamically.
    async getLeaveTypeOptions() {
        await this.leaveTypeDropdown.click()

        const options = this.page.locator('.oxd-select-option')

        await expect(options.first()).toBeVisible()

        const optionTexts = await options.allTextContents()

        await this.page.keyboard.press('Escape')

        return optionTexts
            .map(option => option.trim())
            .filter(option => option && option !== '-- Select --')
    }

    // Read the balance for the currently selected leave type.
    async getLeaveBalance() {
        await expect(this.leaveBalance).toBeVisible()

        const balanceText = (
            await this.leaveBalance.textContent()
        )?.trim() ?? ''

        const balance = Number.parseFloat(balanceText)

        if (Number.isNaN(balance)) {
            throw new Error(
                `Unable to read leave balance: ${balanceText}`
            )
        }

        return balance
    }

    // Inspect every available leave type and select the one
    // with the highest available balance.

    async selectAvailableLeaveType() {
        // Open the dropdown and collect its available options.
        await this.leaveTypeDropdown.click()

        const options = this.page.locator('.oxd-select-option')

        await expect(options.first()).toBeVisible()

        const availableTypes = (await options.allTextContents())
            .map(option => option.trim())
            .filter(option => option && option !== '-- Select --')

        if (availableTypes.length === 0) {
            throw new Error(
                'The Leave Type dropdown contains no selectable options.'
            )
        }

        const leaveTypeBalances = []

        const escapeRegExp = value =>
            value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

        for (let index = 0; index < availableTypes.length; index++) {
            const leaveType = availableTypes[index]

            // The first iteration uses the already-open dropdown.
            // Later iterations reopen it after the previous selection.
            if (index > 0) {
                await this.leaveTypeDropdown.click()
            }

            const selectedOption = options.filter({
                hasText: new RegExp(
                    `^${escapeRegExp(leaveType)}$`
                )
            })

            await expect(selectedOption).toBeVisible({
                timeout: 10000
            })

            await selectedOption.click()

            await expect(this.leaveTypeDropdown)
                .toHaveText(leaveType)

            await expect(this.formLoader)
                .toBeHidden({ timeout: 15000 })

            const balance = await this.getLeaveBalance()

            leaveTypeBalances.push({
                leaveType,
                balance
            })
        }

        // Identify the leave type with the highest available balance.
        const highestBalance = leaveTypeBalances.reduce(
            (highest, current) =>
                current.balance > highest.balance
                    ? current
                    : highest
        )

        // Re-select the leave type with the highest balance.
        await this.leaveTypeDropdown.click()

        const highestOption = options.filter({
            hasText: new RegExp(
                `^${escapeRegExp(highestBalance.leaveType)}$`
            )
        })

        await expect(highestOption).toBeVisible({
            timeout: 10000
        })

        await highestOption.click()

        await expect(this.leaveTypeDropdown)
            .toHaveText(highestBalance.leaveType)

        await expect(this.formLoader)
            .toBeHidden({ timeout: 15000 })

        const finalBalance = await this.getLeaveBalance()

        return {
            selectedType: highestBalance.leaveType,
            balance: finalBalance,
            allBalances: leaveTypeBalances
        }
    }


    // ==================================================
    // Date selection and duration
    // ==================================================

    async enterFromDate(date) {
        await this.replaceDateValue(this.fromDate, date)
    }

    async enterToDate(date) {
        await this.replaceDateValue(this.toDate, date)
    }

    async getDurationControl() {
        await expect(this.durationLabel).toBeVisible()
        await expect(this.fullDayDuration).toBeVisible()

        return this.fullDayDuration
    }

    async enterComments(comment) {
        await expect(this.commentsBox).toBeVisible()

        await this.commentsBox.fill(comment)

        await expect(this.commentsBox).toHaveValue(comment)
    }

    async getDateValidationMessage() {
        return this.page.getByText(
            'To date should be after from date',
            { exact: true }
        )
    }

    // ==================================================
    // Leave submission
    // ==================================================

    async submitLeave() {
        await this.applyButton.click()
    }

    // ==================================================
    // Leave List
    // ==================================================

    async searchLeaveList(fromDate, toDate) {
        await this.leaveListFromDate.fill(fromDate)
        await this.leaveListToDate.fill(toDate)

        await this.searchButton.click()

        // Wait for the Leave List search request to finish.
        await expect(this.leaveListLoader).toBeVisible({
            timeout: 10000
        })

        await expect(this.leaveListLoader).toBeHidden({
            timeout: 15000
        })
    }

    // ==================================================
    // Common date handling
    // ==================================================

    async replaceDateValue(locator, date) {
        await expect(locator).toBeVisible()
        await expect(locator).toBeEditable()

        await locator.click()
        await locator.press('Control+A')
        await locator.press('Backspace')
        await locator.pressSequentially(date)

        await expect(locator).toHaveValue(date)
    }
}