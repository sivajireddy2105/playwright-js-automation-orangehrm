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
            'yyyy-mm-dd',
            { exact: true }
        )

        this.toDate = this.toDateGroup.getByPlaceholder(
            'yyyy-mm-dd',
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
            .getByPlaceholder('yyyy-mm-dd', {
                exact: true
            })
            .nth(0)

        this.leaveListToDate = this.leaveListFilter
            .getByPlaceholder('yyyy-mm-dd', {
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

        this.noLeaveListRecords = page
            .locator('.orangehrm-paper-container')
            .locator('.orangehrm-header-container')
            .getByText('No Records Found', {
                exact: true
            })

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
    // Insufficient balance is reported as a missing prerequisite.
    // Unexpected dropdown/API/UI behaviour remains a test failure.

    async selectAvailableLeaveType(
        minimumBalance = 1,
        preferredType = null
    ) {
        await expect(this.applyLeaveHeading).toBeVisible({
            timeout: 15000
        })

        const canApplyLeave =
            await this.hasLeaveBalanceOptions()

        if (!canApplyLeave) {
            return {
                available: false,
                prerequisiteMissing: true,
                reason:
                    'The Apply Leave page reports no eligible leave balance options.'
            }
        }

        await expect(this.leaveTypeDropdown).toBeVisible({
            timeout: 10000
        })

        await this.leaveTypeDropdown.click()

        const firstOption = this.leaveTypeOptions.first()

        await expect(firstOption).toBeVisible({
            timeout: 5000
        })

        const availableTypes =
            (await this.leaveTypeOptions.allTextContents())
                .map(option => option.trim())
                .filter(option =>
                    option &&
                    option !== '-- Select --' &&
                    option !== 'No Records Found'
                )

        if (availableTypes.length === 0) {
            throw new Error(
                'The Leave Type dropdown opened but contained no selectable leave types.'
            )
        }

        if (
            preferredType &&
            !availableTypes.includes(preferredType)
        ) {
            throw new Error(
                `The requested leave type "${preferredType}" is no longer available.`
            )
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
                    prerequisiteMissing: false,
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
            prerequisiteMissing: true,
            reason: preferredType
                ? `Leave type "${preferredType}" has a balance below the required ${minimumBalance} day(s).`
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
        if (await this.durationLabel.isVisible().catch(() => false)) {
            await expect(this.durationDropdown).toBeVisible()

            await expect(this.durationDropdown)
                .toHaveText('Full Day')

            return this.durationDropdown
        }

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

        const leaveListResponsePromise =
            this.page.waitForResponse(
                response => {
                    const url = new URL(response.url())

                    return (
                        response.request().method() === 'GET' &&
                        url.pathname ===
                        '/web/index.php/api/v2/leave/employees/leave-requests'
                    )
                },
                {
                    timeout: 30000
                }
            )

        await this.searchButton.click()

        const leaveListResponse =
            await leaveListResponsePromise

        if (!leaveListResponse.ok()) {
            throw new Error(
                `Leave List API failed with HTTP ${leaveListResponse.status()}`
            )
        }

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

    // Retrieve all occupied leave date ranges through the API.
    //
    // Included statuses:
    // 1 = Pending Approval
    // 2 = Scheduled
    // 3 = Taken
    //
    // Cancelled and Rejected requests are excluded.
    // Pagination is controlled using meta.total, limit and offset.

    async getOccupiedLeaveDateRanges(fromDate, toDate) {
        const pageSize = 50
        const occupiedDateRanges = []

        const apiUrl = new URL(
            '/web/index.php/api/v2/leave/employees/leave-requests',
            this.page.url()
        )

        const requestContext = this.page.context().request

        let offset = 0
        let totalRecords = null
        let retrievedRecords = 0

        while (totalRecords === null || offset < totalRecords) {
            const params = new URLSearchParams({
                limit: String(pageSize),
                offset: String(offset),
                fromDate,
                toDate,
                includeEmployees: 'onlyCurrent'
            })

            for (const statusId of [1, 2, 3]) {
                params.append('statuses[]', String(statusId))
            }

            apiUrl.search = params.toString()

            const response = await requestContext.get(
                apiUrl.toString(),
                {
                    headers: {
                        accept: 'application/json'
                    },
                    timeout: 30000
                }
            )

            if (!response.ok()) {
                throw new Error(
                    `Leave requests API failed at offset ${offset}. ` +
                    `HTTP status: ${response.status()}`
                )
            }

            const result = await response.json()

            if (
                !Array.isArray(result.data) ||
                !Number.isInteger(result.meta?.total) ||
                result.meta.total < 0
            ) {
                throw new Error(
                    'Invalid Leave List API response: expected data array and meta.total.'
                )
            }

            if (totalRecords === null) {
                totalRecords = result.meta.total
            } else if (result.meta.total !== totalRecords) {
                throw new Error(
                    `Leave List total changed during pagination. ` +
                    `Expected ${totalRecords}, received ${result.meta.total}.`
                )
            }

            if (result.data.length > pageSize) {
                throw new Error(
                    `Leave List API returned ${result.data.length} records ` +
                    `for a page size of ${pageSize}.`
                )
            }

            if (
                result.data.length === 0 &&
                offset < totalRecords
            ) {
                throw new Error(
                    `Leave List pagination stopped unexpectedly at offset ${offset}. ` +
                    `Expected ${totalRecords} records.`
                )
            }

            for (const record of result.data) {
                const relevantStatus = record.leaveBreakdown?.some(
                    status => [1, 2, 3].includes(Number(status.id))
                )

                if (!relevantStatus) {
                    continue
                }

                const startDate = record.dates?.fromDate
                const endDate = record.dates?.toDate || startDate

                const validDate = value => {
                    if (
                        typeof value !== 'string' ||
                        !/^\d{4}-\d{2}-\d{2}$/.test(value)
                    ) {
                        return false
                    }

                    const [year, month, day] =
                        value.split('-').map(Number)

                    const date = new Date(
                        Date.UTC(year, month - 1, day)
                    )

                    return (
                        date.getUTCFullYear() === year &&
                        date.getUTCMonth() === month - 1 &&
                        date.getUTCDate() === day
                    )
                }

                if (
                    !validDate(startDate) ||
                    !validDate(endDate) ||
                    endDate < startDate
                ) {
                    throw new Error(
                        `Leave request ${record.id} has an invalid date range: ` +
                        `${startDate} to ${endDate}.`
                    )
                }

                occupiedDateRanges.push({
                    start: startDate,
                    end: endDate
                })
            }

            retrievedRecords += result.data.length
            offset += result.data.length
        }

        if (retrievedRecords !== totalRecords) {
            throw new Error(
                `Leave List pagination incomplete. ` +
                `Expected ${totalRecords} records but retrieved ${retrievedRecords}.`
            )
        }

        return occupiedDateRanges
    }

    // Cancel one specific pending leave request using its unique comment.
    async cancelLeaveRequest(comment) {
        const targetRow = this.leaveListRows.filter({
            hasText: comment
        })

        await expect(targetRow).toHaveCount(1, {
            timeout: 15000
        })

        await expect(targetRow).toContainText(
            'Pending Approval'
        )

        const actionsButton = targetRow.locator(
            '.oxd-table-cell-actions button'
        )

        await expect(actionsButton).toBeVisible()
        await actionsButton.click()

        const cancelOption = targetRow.locator(
            '.oxd-dropdown-menu'
        ).getByText('Cancel Leave', {
            exact: true
        })

        await expect(cancelOption).toBeVisible()
        await cancelOption.click()
    }

    // ==================================================
    // Common date handling
    // ==================================================
    async replaceDateValue(locator, date) {
        await expect(locator).toBeVisible()

        await locator.evaluate((element, value) => {
            const nativeSetter = Object.getOwnPropertyDescriptor(
                HTMLInputElement.prototype,
                'value'
            ).set

            nativeSetter.call(element, value)

            element.dispatchEvent(
                new Event('input', { bubbles: true })
            )

            element.dispatchEvent(
                new Event('change', { bubbles: true })
            )
        }, date)

        await locator.press('Tab')

        await expect(locator).toHaveValue(date)
    }
}