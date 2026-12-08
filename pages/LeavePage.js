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
                has: page.getByText('Leave Type', {
                    exact: true
                })
            })

        this.leaveTypeDropdown = this.leaveTypeGroup.locator(
            '.oxd-select-text'
        )

        this.leaveBalance = page.locator(
            '.orangehrm-leave-balance-text'
        )

        this.leaveTypeOptions = page.locator(
            '.oxd-select-option:visible'
        )

        // From Date and To Date fields.
        this.fromDateGroup = page.locator('.oxd-input-group')
            .filter({
                has: page.getByText('From Date', {
                    exact: true
                })
            })

        this.toDateGroup = page.locator('.oxd-input-group')
            .filter({
                has: page.getByText('To Date', {
                    exact: true
                })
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
                has: page.getByText('Comments', {
                    exact: true
                })
            })
            .locator('textarea')

        this.applyButton = page.getByRole('button', {
            name: 'Apply',
            exact: true
        })

        this.partialDaysLabel = page.getByText('Partial Days', {
            exact: true
        })

        this.partialDaysDropdown = page.locator('.oxd-input-group')
            .filter({
                has: this.partialDaysLabel
            })
            .locator('.oxd-select-text-input')

        this.durationDropdown = page.locator('.oxd-input-group')
            .filter({
                has: this.durationLabel
            })
            .locator('.oxd-select-text-input')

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

        this.leaveListFilter = page.locator(
            '.oxd-table-filter'
        )

        this.leaveListFromDate = this.leaveListFilter
            .getByPlaceholder('yyyy-dd-mm', {
                exact: true
            })
            .nth(0)

        this.leaveListToDate = this.leaveListFilter
            .getByPlaceholder('yyyy-dd-mm', {
                exact: true
            })
            .nth(1)

        this.searchButton = this.leaveListFilter.getByRole(
            'button',
            {
                name: 'Search',
                exact: true
            }
        )

        this.leaveListTable = page.locator(
            '.oxd-table-body'
        )

        this.leaveListLoader = page.locator(
            '.oxd-table-loader'
        )

        this.noLeaveListRecords = page.getByText(
            'No Records Found',
            { exact: true }
        )

        this.leaveListRows = this.page
            .locator('.oxd-table-body .oxd-table-row')
    }

    // ==================================================
    // Navigation
    // ==================================================

    async navigateToLeave() {
        await expect(this.leaveMenu).toBeVisible({
            timeout: 15000
        })

        await this.leaveMenu.click()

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
    }

    async navigateToApplyLeave() {
        if (
            await this.applyLeaveHeading.isVisible().catch(() => false)
        ) {
            return
        }

        await expect(this.applyLeaveLink).toBeVisible({
            timeout: 15000
        })

        await this.applyLeaveLink.click()

        await expect(this.page).toHaveURL(
            /\/leave\/applyLeave/,
            { timeout: 15000 }
        )

        await expect(this.applyLeaveHeading).toBeVisible({
            timeout: 15000
        })

        // Wait for either a usable Leave Type dropdown or
        // the explicit no-entitlement message.
        await this.waitForLeaveAvailabilityState()
    }

    async navigateToLeaveList() {
        if (
            await this.leaveListHeading.isVisible().catch(() => false)
        ) {
            return
        }

        await expect(this.leaveListLink).toBeVisible({
            timeout: 15000
        })

        await this.leaveListLink.click()

        await expect(this.page).toHaveURL(
            /\/leave\/viewLeaveList/,
            { timeout: 15000 }
        )

        await expect(this.leaveListHeading).toBeVisible({
            timeout: 15000
        })
    }

    // ==================================================
    // Leave availability
    // ==================================================


    async waitForLeaveAvailabilityState() {
        await expect(this.applyLeaveHeading).toBeVisible({
            timeout: 30000
        })

        // Wait until the page reaches one of its actual availability states.
        await expect.poll(
            async () => {
                const noBalanceVisible =
                    await this.noLeaveBalanceMessage
                        .isVisible()
                        .catch(() => false)

                if (noBalanceVisible) {
                    return 'unavailable'
                }

                const dropdownVisible =
                    await this.leaveTypeDropdown
                        .isVisible()
                        .catch(() => false)

                if (!dropdownVisible) {
                    return 'loading'
                }

                // A visible dropdown is not necessarily interactive.
                const loaderVisible =
                    await this.formLoader
                        .isVisible()
                        .catch(() => false)

                if (loaderVisible) {
                    return 'loading'
                }

                return 'available'
            },
            {
                timeout: 30000,
                intervals: [250, 500, 1000]
            }
        ).not.toBe('loading')
    }

    async hasLeaveBalanceOptions() {
        await this.waitForLeaveAvailabilityState()

        const noBalanceVisible =
            await this.noLeaveBalanceMessage
                .isVisible()
                .catch(() => false)

        if (noBalanceVisible) {
            return false
        }

        return this.leaveTypeDropdown
            .isVisible()
            .catch(() => false)
    }

    // ==================================================
    // Leave type selection and API balance retrieval
    // ==================================================

    async getLeaveTypeOptions() {
        const canApplyLeave =
            await this.hasLeaveBalanceOptions()

        if (!canApplyLeave) {
            return []
        }

        await this.leaveTypeDropdown.click()

        await expect(this.leaveTypeOptions.first()).toBeVisible({
            timeout: 5000
        })

        const optionTexts =
            await this.leaveTypeOptions.allTextContents()

        await this.page.keyboard.press('Escape')

        return optionTexts
            .map(option => option.trim())
            .filter(option =>
                option &&
                option !== '-- Select --' &&
                option !== 'No Records Found'
            )
    }

    async getLeaveBalance() {
        const visibleBalance = this.leaveBalance.last()

        await expect(visibleBalance).toBeVisible({
            timeout: 15000
        })

        const balanceText = (
            await visibleBalance.innerText()
        ).trim()

        const match = balanceText.match(
            /(\d+(?:\.\d+)?)/
        )

        if (!match) {
            throw new Error(
                `Unable to read numeric leave balance: "${balanceText}"`
            )
        }

        return Number.parseFloat(match[1])
    }

    // Retrieve the balance API response for a selected leave type.

    async waitForLeaveBalanceResponse(selectionLocator) {
        const responsePromise = this.page.waitForResponse(
            response => {
                const url = new URL(response.url())

                return (
                    response.request().method() === 'GET' &&
                    /\/api\/v2\/leave\/leave-balance\/leave-type\/\d+$/
                        .test(url.pathname)
                )
            },
            {
                timeout: 15000
            }
        )

        await selectionLocator.click()

        const response = await responsePromise

        if (!response.ok()) {
            throw new Error(
                `Leave balance API failed: HTTP ${response.status()}`
            )
        }

        const body = await response.json()

        const result = {
            balance: body?.data?.balance?.balance,
            leaveTypeName: body?.meta?.leaveType?.name,
            leaveTypeId: body?.meta?.leaveType?.id
        }

        if (
            result.leaveTypeName == null ||
            result.balance == null ||
            result.leaveTypeId == null
        ) {
            throw new Error(
                `Invalid leave balance API response: ${JSON.stringify(body)}`
            )
        }

        return result
    }

    // Select an eligible leave type dynamically.
    // Keep the dropdown open while collecting options.
    // Reopen it only when checking another leave type.

    async selectAvailableLeaveType(
        minimumBalance = 1,
        preferredType = null
    ) {
        await expect(this.applyLeaveHeading).toBeVisible({
            timeout: 15000
        })

        // Check entitlement before accessing the dropdown.
        const canApplyLeave =
            await this.hasLeaveBalanceOptions()

        if (!canApplyLeave) {
            return {
                available: false,
                reason:
                    'The Apply Leave page reports no eligible leave balance options.'
            }
        }

        await expect(this.leaveTypeDropdown).toBeVisible({
            timeout: 10000
        })

        await this.leaveTypeDropdown.click()

        const firstOption = this.leaveTypeOptions.first()

        try {
            await expect(firstOption).toBeVisible({
                timeout: 5000
            })
        } catch {
            return {
                available: false,
                reason:
                    'The Leave Type dropdown contained no selectable leave types.'
            }
        }

        const availableTypes =
            (await this.leaveTypeOptions.allTextContents())
                .map(option => option.trim())
                .filter(option =>
                    option &&
                    option !== '-- Select --' &&
                    option !== 'No Records Found'
                )

        if (
            preferredType &&
            !availableTypes.includes(preferredType)
        ) {
            await this.page.keyboard.press('Escape')

            return {
                available: false,
                reason:
                    `The requested leave type "${preferredType}" is not available.`
            }
        }

        const typesToCheck = preferredType
            ? [preferredType]
            : availableTypes

        for (
            let index = 0;
            index < typesToCheck.length;
            index++
        ) {
            const selectedType = typesToCheck[index]

            // Reopen the dropdown when checking another leave type.
            if (index > 0) {
                await this.leaveTypeDropdown.click()

                await expect(this.leaveTypeOptions.first())
                    .toBeVisible({
                        timeout: 10000
                    })
            }

            const escapedType = selectedType.replace(
                /[.*+?^${}()|[\]\\]/g,
                '\\$&'
            )

            const option = this.leaveTypeOptions.filter({
                hasText: new RegExp(`^${escapedType}$`)
            })

            await expect(option).toHaveCount(1)
            await expect(option).toBeVisible()

            // Register the API listener before selecting the option.
            const apiResult =
                await this.waitForLeaveBalanceResponse(option)

            if (apiResult.leaveTypeName !== selectedType) {
                throw new Error(
                    `Selected leave type "${selectedType}" but API returned "${apiResult.leaveTypeName}".`
                )
            }

            await expect(this.leaveTypeDropdown)
                .toHaveText(selectedType)

            const uiBalance = await this.getLeaveBalance()

            if (uiBalance !== apiResult.balance) {
                throw new Error(
                    `Leave balance mismatch for ${selectedType}. ` +
                    `API: ${apiResult.balance}, UI: ${uiBalance}`
                )
            }

            if (apiResult.balance >= minimumBalance) {
                return {
                    available: true,
                    selectedType,
                    leaveTypeId: apiResult.leaveTypeId,
                    balance: apiResult.balance,
                    allBalances: [{
                        leaveType: selectedType,
                        balance: apiResult.balance
                    }]
                }
            }
        }

        return {
            available: false,
            reason: preferredType
                ? `Leave type "${preferredType}" does not have the required balance of ${minimumBalance} day(s).`
                : `No eligible leave type has the required balance of ${minimumBalance} day(s).`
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
        // UI variant 1: Duration with Full Day.
        if (await this.durationLabel.isVisible().catch(() => false)) {
            await expect(this.durationDropdown).toBeVisible()

            await expect(this.durationDropdown)
                .toHaveText('Full Day')

            return this.durationDropdown
        }

        // UI variant 2: Partial Days dropdown.
        await expect(this.partialDaysLabel).toBeVisible()
        await expect(this.partialDaysDropdown).toBeVisible()

        await expect(this.partialDaysDropdown)
            .toHaveText('-- Select --')

        return this.partialDaysDropdown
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
        await expect(this.leaveListHeading).toBeVisible({
            timeout: 15000
        })

        await this.replaceDateValue(
            this.leaveListFromDate,
            fromDate
        )

        await this.replaceDateValue(
            this.leaveListToDate,
            toDate
        )

        await expect(this.leaveListFromDate).toHaveValue(fromDate)
        await expect(this.leaveListToDate).toHaveValue(toDate)

        await this.searchButton.click()

        // Wait until the table is no longer loading.
        await expect(this.leaveListLoader).toBeHidden({
            timeout: 30000
        })

        // Wait for a meaningful result state:
        // either one or more records, or the empty-state message.
        await expect.poll(
            async () => {
                const loaderVisible =
                    await this.leaveListLoader
                        .isVisible()
                        .catch(() => false)

                if (loaderVisible) {
                    return 'loading'
                }

                const emptyVisible =
                    await this.noLeaveListRecords
                        .isVisible()
                        .catch(() => false)

                if (emptyVisible) {
                    return 'empty'
                }

                const rowCount =
                    await this.leaveListRows.count()

                if (rowCount > 0) {
                    return 'records'
                }

                return 'loading'
            },
            {
                timeout: 30000,
                intervals: [250, 500, 1000]
            }
        ).not.toBe('loading')
    }

    // ==================================================
    // Common date handling
    // ==================================================

    async replaceDateValue(locator, date) {
        await expect(locator).toBeVisible()

        await locator.clear()

        await locator.fill(date)

        await expect(locator).toHaveValue(date)
    }
}