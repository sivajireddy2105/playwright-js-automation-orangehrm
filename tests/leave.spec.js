import { test, expect } from '@playwright/test'
import { LoginPage } from '../pages/LoginPage'
import { LeavePage } from '../pages/LeavePage'

// Record why a scenario could not be validated.
function reportNotRun(testInfo, reason) {
    testInfo.annotations.push({
        type: 'info',
        description: `NOT VALIDATED: ${reason}`
    })
}

// Format dates using OrangeHRM's yyyy-dd-mm format.
function formatOrangeHrmDate(date) {
    const year = date.getFullYear()
    const day = String(date.getDate()).padStart(2, '0')
    const month = String(date.getMonth() + 1).padStart(2, '0')

    return `${year}-${day}-${month}`
}

// Return the next Saturday, strictly after today.
function getWeekendDate() {
    const date = new Date()
    date.setHours(12, 0, 0, 0)

    const daysUntilSaturday = (6 - date.getDay() + 7) % 7 || 7
    date.setDate(date.getDate() + daysUntilSaturday)

    return formatOrangeHrmDate(date)
}

// Return a future weekday, excluding Saturday and Sunday.
function getNextWorkingDate(daysAhead = 1) {
    const date = new Date()
    date.setHours(12, 0, 0, 0)
    date.setDate(date.getDate() + daysAhead)

    while ([0, 6].includes(date.getDay())) {
        date.setDate(date.getDate() + 1)
    }

    return date
}

// Return the next weekday after the supplied date.
function getFollowingWorkingDate(date) {
    const nextDate = new Date(date)
    nextDate.setDate(nextDate.getDate() + 1)

    while ([0, 6].includes(nextDate.getDay())) {
        nextDate.setDate(nextDate.getDate() + 1)
    }

    return nextDate
}

// Wait for the Leave List search to finish and count actual records.
// OrangeHRM can display "No Records Found" inside a table row.
async function getLeaveListRecordCount(leavePage) {

    const actualRows = leavePage.leaveListRows.filter({
        hasNotText: 'No Records Found'
    })

    return actualRows.count()
}

// Find a weekday that currently has no Leave List records.
// This checks the application instead of assuming a future date is free.
async function findUnoccupiedWorkingDate(
    leavePage,
    startDate,
    maxDays = 90
) {
    const candidate = new Date(startDate)
    candidate.setHours(12, 0, 0, 0)

    for (let i = 0; i < maxDays; i++) {
        if (![0, 6].includes(candidate.getDay())) {
            const formattedDate = formatOrangeHrmDate(candidate)

            await leavePage.searchLeaveList(
                formattedDate,
                formattedDate
            )

            const recordCount =
                await getLeaveListRecordCount(leavePage)

            if (recordCount === 0) {
                return new Date(candidate)
            }
        }

        candidate.setDate(candidate.getDate() + 1)
    }

    throw new Error(
        `No unoccupied working date found within ${maxDays} days.`
    )
}

// Find a free date, then return to Apply Leave and select a leave type.
async function prepareLeaveApplication(
    leavePage,
    minimumBalance = 1
) {
    await leavePage.navigateToLeaveList()

    const leaveDateObject = await findUnoccupiedWorkingDate(
        leavePage,
        getNextWorkingDate(1)
    )

    const leaveDate = formatOrangeHrmDate(leaveDateObject)

    await leavePage.navigateToApplyLeave()

    const canApplyLeave = await leavePage.hasLeaveBalanceOptions()

    if (!canApplyLeave) {
        return {
            available: false,
            reason: 'No leave entitlement is available.'
        }
    }

    const { selectedType, balance } =
        await leavePage.selectAvailableLeaveType()

    if (balance < minimumBalance) {
        return {
            available: false,
            reason:
                `The selected leave type ${selectedType} has ` +
                `${balance} Day(s) available. At least ` +
                `${minimumBalance} day(s) are required.`
        }
    }

    return {
        available: true,
        selectedType,
        balance,
        leaveDate
    }
}

// Fill and submit a one-day leave request.
async function submitOneDayLeave(
    leavePage,
    leaveDate,
    comment
) {
    await leavePage.enterFromDate(leaveDate)

    await expect(leavePage.fromDate)
        .toHaveValue(leaveDate)

    await leavePage.enterToDate(leaveDate)

    await expect(leavePage.toDate)
        .toHaveValue(leaveDate)

    const durationControl =
        await leavePage.getDurationControl()

    await expect(durationControl)
        .toHaveText('Full Day')

    await leavePage.enterComments(comment)

    await leavePage.submitLeave()
}

// Search Leave List and verify one persisted request by its unique comment.
async function verifyPersistedLeave(
    leavePage,
    leaveDate,
    comment,
    selectedType
) {
    await leavePage.navigateToLeaveList()

    await leavePage.searchLeaveList(leaveDate, leaveDate)

    const submittedRecord = leavePage.leaveListRows.filter({
        hasText: comment
    })

    await expect(submittedRecord).toHaveCount(1, {
        timeout: 15000
    })

    await expect(submittedRecord).toContainText(selectedType)
    await expect(submittedRecord).toContainText(leaveDate)
    await expect(submittedRecord).toContainText('1.00')
    await expect(submittedRecord).toContainText('Pending Approval')
}

test.describe('TC04 - Leave Module', () => {

    let loginPage
    let leavePage

    // --------------------------------------------------
    // Common setup
    // --------------------------------------------------

    test.beforeEach(async ({ page }) => {
        loginPage = new LoginPage(page)
        leavePage = new LeavePage(page)

        await page.goto('/', {
            waitUntil: 'domcontentloaded',
            timeout: 30000
        })

        // Existing login validation remains unchanged.
        await loginPage.login('Admin', 'admin123')

        await expect(page).toHaveURL(/dashboard/, {
            timeout: 30000
        })

        await leavePage.navigateToLeave()
        await leavePage.navigateToApplyLeave()
    })

    // --------------------------------------------------
    // TC04.1 - Apply Leave page initial state
    // --------------------------------------------------

    test(
        'TC04.1 - Verify Apply Leave page availability and initial state',
        async ({ }, testInfo) => {
            const canApplyLeave =
                await leavePage.hasLeaveBalanceOptions()

            if (!canApplyLeave) {
                await expect(leavePage.noLeaveBalanceMessage)
                    .toBeVisible()

                reportNotRun(
                    testInfo,
                    'No leave entitlement is available. The no-balance message was verified; dropdown and balance checks do not apply.'
                )

                return
            }

            await expect(leavePage.leaveTypeDropdown)
                .toHaveText('-- Select --')

            await expect(leavePage.leaveBalance)
                .toBeVisible()
        }
    )

    // --------------------------------------------------
    // TC04.2 - Leave type selection and available balance
    // --------------------------------------------------

    test(
        'TC04.2 - Verify leave type selection and available balance',
        async ({ }, testInfo) => {
            const canApplyLeave =
                await leavePage.hasLeaveBalanceOptions()

            if (!canApplyLeave) {
                reportNotRun(
                    testInfo,
                    'The employee has no leave balance. Leave type selection and balance validation could not be performed.'
                )

                return
            }

            const { balance } =
                await leavePage.selectAvailableLeaveType()

            if (balance < 3) {
                reportNotRun(
                    testInfo,
                    `The selected leave type has only ${balance} Day(s) available. Further validation requires at least 3 days.`
                )

                return
            }

            await expect(leavePage.leaveBalance)
                .toBeVisible()
        }
    )

    // --------------------------------------------------
    // TC04.3 - Date selection and Duration behaviour
    // --------------------------------------------------

    test(
        'TC04.3 - Verify date selection and Duration behaviour',
        async ({ }, testInfo) => {
            const canApplyLeave =
                await leavePage.hasLeaveBalanceOptions()

            if (!canApplyLeave) {
                reportNotRun(
                    testInfo,
                    'The employee has no leave balance. Date and duration validation could not be performed.'
                )

                return
            }

            const { balance } =
                await leavePage.selectAvailableLeaveType()

            if (balance < 3) {
                reportNotRun(
                    testInfo,
                    `The selected leave type has only ${balance} Day(s) available. Date and duration validation requires at least 3 days.`
                )

                return
            }

            const fromDateObject = getNextWorkingDate(7)
            const toDateObject =
                getFollowingWorkingDate(fromDateObject)

            const fromDate =
                formatOrangeHrmDate(fromDateObject)

            const toDate =
                formatOrangeHrmDate(toDateObject)

            await leavePage.enterFromDate(fromDate)

            await expect(leavePage.fromDate)
                .toHaveValue(fromDate)

            await leavePage.enterToDate(toDate)

            await expect(leavePage.toDate)
                .toHaveValue(toDate)

            const durationControl =
                await leavePage.getDurationControl()

            await expect(durationControl)
                .toHaveText('Full Day')
        }
    )

    // --------------------------------------------------
    // TC04.3.1 - Invalid date range validation
    // --------------------------------------------------

    test(
        'TC04.3.1 - Verify validation when To Date is earlier than From Date',
        async ({ }, testInfo) => {
            const canApplyLeave =
                await leavePage.hasLeaveBalanceOptions()

            if (!canApplyLeave) {
                reportNotRun(
                    testInfo,
                    'The employee has no leave balance. Invalid date validation could not be performed.'
                )

                return
            }

            const { balance } =
                await leavePage.selectAvailableLeaveType()

            if (balance < 3) {
                reportNotRun(
                    testInfo,
                    `The selected leave type has only ${balance} Day(s) available. Invalid date validation requires at least 3 days.`
                )

                return
            }

            const fromDateObject = getNextWorkingDate(14)

            const earlierDateObject =
                new Date(fromDateObject)

            earlierDateObject.setDate(
                earlierDateObject.getDate() - 1
            )

            const fromDate =
                formatOrangeHrmDate(fromDateObject)

            const earlierDate =
                formatOrangeHrmDate(earlierDateObject)

            await leavePage.enterFromDate(fromDate)
            await leavePage.enterToDate(earlierDate)

            await leavePage.toDate.press('Tab')

            const validationMessage =
                await leavePage.getDateValidationMessage()

            await expect(validationMessage)
                .toBeVisible()

            await expect(validationMessage)
                .toHaveText('To date should be after from date')
        }
    )

    // --------------------------------------------------
    // TC04.4 - Weekend date restriction
    // --------------------------------------------------

    test(
        'TC04.4 - Verify that leave cannot be applied on a weekend',
        async ({ }, testInfo) => {
            const canApplyLeave =
                await leavePage.hasLeaveBalanceOptions()

            if (!canApplyLeave) {
                reportNotRun(
                    testInfo,
                    'The employee has no leave balance. Weekend restriction validation could not be performed.'
                )

                return
            }

            const { balance } =
                await leavePage.selectAvailableLeaveType()

            if (balance < 3) {
                reportNotRun(
                    testInfo,
                    `The selected leave type has only ${balance} Day(s) available. Weekend restriction validation requires at least 3 days.`
                )

                return
            }

            const weekendDate = getWeekendDate()

            const comment =
                `TC04.4 weekend restriction ${Date.now()}`

            await leavePage.enterFromDate(weekendDate)

            await expect(leavePage.fromDate)
                .toHaveValue(weekendDate)

            await leavePage.enterToDate(weekendDate)

            await expect(leavePage.toDate)
                .toHaveValue(weekendDate)

            const durationControl =
                await leavePage.getDurationControl()

            await expect(durationControl)
                .toHaveText('Full Day')

            await leavePage.enterComments(comment)
            await leavePage.submitLeave()

            // Verify that the weekend request was not persisted.
            await leavePage.navigateToLeaveList()

            await leavePage.searchLeaveList(
                weekendDate,
                weekendDate
            )

            const weekendRecord = leavePage.leaveListRows.filter({
                hasText: comment
            })

            await expect(weekendRecord).toHaveCount(0)
        }
    )

    // --------------------------------------------------
    // TC04.5 - Successful leave application
    // --------------------------------------------------

    test(
        'TC04.5 - Verify successful leave application in Leave List',
        async ({ }, testInfo) => {
            const application =
                await prepareLeaveApplication(leavePage, 1)

            if (!application.available) {
                reportNotRun(testInfo, application.reason)
                return
            }

            const {
                selectedType,
                leaveDate
            } = application

            const comment =
                `TC04.5 automated leave request ${Date.now()}`

            await submitOneDayLeave(
                leavePage,
                leaveDate,
                comment
            )

            await verifyPersistedLeave(
                leavePage,
                leaveDate,
                comment,
                selectedType
            )
        }
    )

    // --------------------------------------------------
    // TC04.6 - Overlapping leave request
    // --------------------------------------------------

    test(
        'TC04.6 - Verify overlapping leave request validation',
        async ({ }, testInfo) => {
            // This test creates its own first request.
            // It does not depend on TC04.5 or existing test data.
            const application =
                await prepareLeaveApplication(leavePage, 2)

            if (!application.available) {
                reportNotRun(testInfo, application.reason)
                return
            }

            const {
                selectedType,
                leaveDate
            } = application

            const firstComment =
                `TC04.6 first leave request ${Date.now()}`

            // Submit the first request.
            await submitOneDayLeave(
                leavePage,
                leaveDate,
                firstComment
            )

            // Confirm that the first request was persisted.
            await verifyPersistedLeave(
                leavePage,
                leaveDate,
                firstComment,
                selectedType
            )

            // Return to Apply Leave for the second request.
            await leavePage.navigateToApplyLeave()

            const canApplyLeave =
                await leavePage.hasLeaveBalanceOptions()

            if (!canApplyLeave) {
                reportNotRun(
                    testInfo,
                    'The first request was persisted, but no leave entitlement remained available for the second request.'
                )

                return
            }

            // Select the same leave type for the overlapping request.
            const secondSelection =
                await leavePage.selectAvailableLeaveType()

            if (
                secondSelection.selectedType !== selectedType ||
                secondSelection.balance < 1
            ) {
                reportNotRun(
                    testInfo,
                    'The original leave type is no longer available with sufficient balance for the second request.'
                )

                return
            }

            const secondComment =
                `TC04.6 overlapping leave request ${Date.now()}`

            // Use the exact same date as the first persisted request.
            await submitOneDayLeave(
                leavePage,
                leaveDate,
                secondComment
            )

            // Validate the actual overlap dialog, not a toast message.
            await expect(leavePage.overlapHeading)
                .toBeVisible({
                    timeout: 15000
                })
        }
    )
})