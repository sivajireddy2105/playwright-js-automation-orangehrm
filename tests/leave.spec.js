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

// Convert OrangeHRM's yyyy-dd-mm display format into a local Date.
function parseOrangeHrmDate(value) {
    const [year, day, month] = value.split('-').map(Number)

    return new Date(year, month - 1, day, 12, 0, 0, 0)
}

// Return the next Saturday, strictly after today.
function getWeekendDate() {
    const date = new Date()

    date.setHours(12, 0, 0, 0)

    const daysUntilSaturday =
        (6 - date.getDay() + 7) % 7 || 7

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

// Count actual Leave List records.
async function getLeaveListRecordCount(leavePage) {
    const actualRows = leavePage.leaveListRows.filter({
        hasNotText: 'No Records Found'
    })

    return actualRows.count()
}

// Find a weekday that currently has no Leave List records.
async function findUnoccupiedWorkingDate(
    leavePage,
    startDate,
    maxDays = 90
) {
    const rangeStart = new Date(startDate)
    rangeStart.setHours(12, 0, 0, 0)

    const rangeEnd = new Date(rangeStart)
    rangeEnd.setDate(rangeEnd.getDate() + maxDays - 1)

    // Search the entire date range with one Leave List search.
    await leavePage.searchLeaveList(
        formatOrangeHrmDate(rangeStart),
        formatOrangeHrmDate(rangeEnd)
    )

    const rows = leavePage.leaveListRows.filter({
        hasNotText: 'No Records Found'
    })

    const occupiedRanges = []

    // Read rows using Playwright locators rather than evaluateAll().
    // This avoids relying on a browser-side DOM evaluation for every row.
    const rowCount = await rows.count()

    for (let index = 0; index < rowCount; index++) {
        const row = rows.nth(index)
        const cells = row.locator('.oxd-table-cell')

        const cellCount = await cells.count()

        if (cellCount < 2) {
            continue
        }

        const dateText = (
            await cells.nth(1).innerText()
        ).trim()

        const match = dateText.match(
            /(\d{4}-\d{2}-\d{2})(?:\s+to\s+(\d{4}-\d{2}-\d{2}))?/
        )

        if (!match) {
            continue
        }

        occupiedRanges.push({
            start: parseOrangeHrmDate(match[1]),
            end: parseOrangeHrmDate(match[2] || match[1])
        })
    }

    // Find the first weekday outside all existing leave ranges.
    const candidate = new Date(rangeStart)

    for (let day = 0; day < maxDays; day++) {
        if (![0, 6].includes(candidate.getDay())) {
            const candidateTime = candidate.getTime()

            const isOccupied = occupiedRanges.some(range =>
                candidateTime >= range.start.getTime() &&
                candidateTime <= range.end.getTime()
            )

            if (!isOccupied) {
                return new Date(candidate)
            }
        }

        candidate.setDate(candidate.getDate() + 1)
    }

    throw new Error(
        `No unoccupied working date found within ${maxDays} days.`
    )
}

// Select a leave type with sufficient balance and find a free date.
//
// Important sequence:
// 1. Start on Apply Leave.
// 2. Check entitlement.
// 3. Select an eligible leave type.
// 4. Navigate to Leave List and find a free date.
// 5. Return to Apply Leave and select the same leave type again.
async function prepareLeaveApplication(
    leavePage,
    minimumBalance = 1
) {
    await leavePage.navigateToApplyLeave()

    const canApplyLeave =
        await leavePage.hasLeaveBalanceOptions()

    if (!canApplyLeave) {
        return {
            available: false,
            reason:
                'The Apply Leave page reports that no leave balance options are available.'
        }
    }

    const selection =
        await leavePage.selectAvailableLeaveType(
            minimumBalance
        )

    if (!selection.available) {
        return {
            available: false,
            reason: selection.reason
        }
    }

    const selectedType = selection.selectedType

    // Only search Leave List after entitlement is confirmed.
    await leavePage.navigateToLeaveList()

    const leaveDateObject =
        await findUnoccupiedWorkingDate(
            leavePage,
            getNextWorkingDate(1)
        )

    const leaveDate =
        formatOrangeHrmDate(leaveDateObject)

    // Return to Apply Leave and reselect the same leave type.
    await leavePage.navigateToApplyLeave()

    const finalSelection =
        await leavePage.selectAvailableLeaveType(
            minimumBalance,
            selectedType
        )

    if (!finalSelection.available) {
        return {
            available: false,
            reason:
                `The leave type "${selectedType}" was selected initially, but could not be selected again after returning from Leave List. ${finalSelection.reason}`
        }
    }

    if (finalSelection.selectedType !== selectedType) {
        return {
            available: false,
            reason:
                `Expected leave type "${selectedType}" but selected "${finalSelection.selectedType}" after returning from Leave List.`
        }
    }

    return {
        available: true,
        selectedType,
        balance: finalSelection.balance,
        leaveDate
    }
}

// Fill and submit a one-day leave request.
async function submitOneDayLeave(
    leavePage,
    leaveDate,
    comment,
    selectedType,
    expectSubmission = true,
    allowNoWorkingDaysRejection = false
) {
    // Verify the intended leave type is selected.
    const currentType = (
        await leavePage.leaveTypeDropdown.innerText()
    ).trim()

    if (currentType !== selectedType) {
        const selection =
            await leavePage.selectAvailableLeaveType(
                1,
                selectedType
            )

        if (!selection.available) {
            throw new Error(
                `Unable to select "${selectedType}" before submission. ${selection.reason}`
            )
        }
    }

    await expect(leavePage.leaveTypeDropdown)
        .toHaveText(selectedType)

    const balance = await leavePage.getLeaveBalance()

    expect(
        balance,
        `Insufficient balance for "${selectedType}".`
    ).toBeGreaterThanOrEqual(1)

    // Populate and verify the request.
    await leavePage.enterFromDate(leaveDate)
    await expect(leavePage.fromDate).toHaveValue(leaveDate)

    await leavePage.enterToDate(leaveDate)
    await expect(leavePage.toDate).toHaveValue(leaveDate)

    const durationControl =
        await leavePage.getDurationControl()

    await expect(durationControl).toBeVisible()

    await leavePage.enterComments(comment)

    // TC04.6 overlapping request:
    // Do not wait for a POST because UI validation is expected.
    if (!expectSubmission) {
        await leavePage.submitLeave()
        return false
    }

    // Register the response listener before clicking Apply.
    const submissionResponsePromise =
        leavePage.page.waitForResponse(
            response => {
                const url = new URL(response.url())

                return (
                    response.request().method() === 'POST' &&
                    url.pathname.includes(
                        '/api/v2/leave/leave-requests'
                    )
                )
            },
            {
                timeout: 30000
            }
        )

    await leavePage.submitLeave()

    const submissionResponse =
        await submissionResponsePromise

    const submissionStatus = submissionResponse.status()
    const responseBody = await submissionResponse.text()

    console.log(
        `[LEAVE SUBMISSION] HTTP ${submissionStatus}`,
        responseBody
    )

    if (submissionStatus !== 200) {
        if (
            allowNoWorkingDaysRejection &&
            submissionStatus === 400 &&
            responseBody.includes('No Working Days Selected')
        ) {
            return false
        }

        throw new Error(
            `Leave submission failed with HTTP ${submissionStatus}. ` +
            `Leave Type: ${selectedType}; ` +
            `Date: ${leaveDate}; ` +
            `Response: ${responseBody}`
        )
    }

    return true
}

// Retry only when OrangeHRM explicitly rejects a date because
// it contains no working days.
async function submitFirstValidOneDayLeave(
    leavePage,
    startDate,
    comment,
    selectedType,
    maxAttempts = 30
) {
    let candidate = parseOrangeHrmDate(startDate)

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const leaveDate = formatOrangeHrmDate(candidate)

        const submitted = await submitOneDayLeave(
            leavePage,
            leaveDate,
            comment,
            selectedType,
            true,
            true
        )

        if (submitted) {
            return leaveDate
        }

        // The application rejected this date as a non-working day.
        candidate.setDate(candidate.getDate() + 1)

        await leavePage.navigateToLeaveList()

        candidate = await findUnoccupiedWorkingDate(
            leavePage,
            candidate,
            maxAttempts - attempt
        )

        await leavePage.navigateToApplyLeave()

        // Re-select the original leave type for the retry.
        const selection =
            await leavePage.selectAvailableLeaveType(
                1,
                selectedType
            )

        if (!selection.available) {
            throw new Error(
                `Unable to retry with the original leave type "${selectedType}". ${selection.reason}`
            )
        }

        if (selection.selectedType !== selectedType) {
            throw new Error(
                `Expected leave type "${selectedType}" but selected "${selection.selectedType}".`
            )
        }
    }

    throw new Error(
        `Unable to find an eligible leave date within ${maxAttempts} submission attempts.`
    )
}

// Search Leave List and verify one persisted request by its unique comment.
async function verifyPersistedLeave(
    leavePage,
    leaveDate,
    comment,
    selectedType
) {
    await leavePage.navigateToLeaveList()

    await leavePage.searchLeaveList(
        leaveDate,
        leaveDate
    )

    const submittedRecord =
        leavePage.leaveListRows.filter({
            hasText: comment
        })

    await expect(submittedRecord).toHaveCount(1, {
        timeout: 15000
    })

    await expect(submittedRecord)
        .toContainText(selectedType)

    await expect(submittedRecord)
        .toContainText(leaveDate)

    await expect(submittedRecord)
        .toContainText('1.00')

    await expect(submittedRecord)
        .toContainText('Pending Approval')
}

// ==================================================
// TC04 - Leave Module
// ==================================================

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

        await loginPage.login(
            'Admin',
            'admin123'
        )

        await expect(page).toHaveURL(
            /dashboard/,
            { timeout: 30000 }
        )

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
                await expect(
                    leavePage.noLeaveBalanceMessage
                ).toBeVisible()

                reportNotRun(
                    testInfo,
                    'No leave entitlement is available. The no-balance message was verified.'
                )

                return
            }

            await expect(
                leavePage.leaveTypeDropdown
            ).toHaveText('-- Select --')

            await expect(
                leavePage.leaveBalance
            ).toBeVisible()
        }
    )

    // --------------------------------------------------
    // TC04.2 - Leave type selection and balance
    // --------------------------------------------------

    test(
        'TC04.2 - Verify leave type selection and available balance',
        async ({ }, testInfo) => {
            const canApplyLeave =
                await leavePage.hasLeaveBalanceOptions()

            if (!canApplyLeave) {
                reportNotRun(
                    testInfo,
                    'The Apply Leave page reports no eligible leave balance options.'
                )

                return
            }

            const selection =
                await leavePage.selectAvailableLeaveType(3)

            if (!selection.available) {
                reportNotRun(
                    testInfo,
                    selection.reason
                )

                return
            }

            expect(selection.balance).toBeGreaterThanOrEqual(3)

            await expect(
                leavePage.leaveTypeDropdown
            ).toHaveText(selection.selectedType)

            await expect(
                leavePage.leaveBalance
            ).toBeVisible()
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
                    'The Apply Leave page reports no eligible leave balance options.'
                )

                return
            }

            const selection =
                await leavePage.selectAvailableLeaveType(3)

            if (!selection.available) {
                reportNotRun(
                    testInfo,
                    selection.reason
                )

                return
            }

            const fromDateObject =
                getNextWorkingDate(7)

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

            await expect(durationControl).toBeVisible()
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
                    'The Apply Leave page reports no eligible leave balance options.'
                )

                return
            }

            const selection =
                await leavePage.selectAvailableLeaveType(3)

            if (!selection.available) {
                reportNotRun(
                    testInfo,
                    selection.reason
                )

                return
            }

            const fromDateObject =
                getNextWorkingDate(14)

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
                .toHaveText(
                    'To date should be after from date'
                )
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
                    'The Apply Leave page reports no eligible leave balance options.'
                )

                return
            }

            const selection =
                await leavePage.selectAvailableLeaveType(3)

            if (!selection.available) {
                reportNotRun(
                    testInfo,
                    selection.reason
                )

                return
            }

            const weekendDate =
                getWeekendDate()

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

            await expect(durationControl).toBeVisible()

            await leavePage.enterComments(comment)
            await leavePage.submitLeave()

            // Verify that the weekend request was not persisted.
            await leavePage.navigateToLeaveList()

            await leavePage.searchLeaveList(
                weekendDate,
                weekendDate
            )

            const weekendRecord =
                leavePage.leaveListRows.filter({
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
                await prepareLeaveApplication(
                    leavePage,
                    1
                )

            if (!application.available) {
                reportNotRun(
                    testInfo,
                    application.reason
                )

                return
            }

            const {
                selectedType,
                leaveDate: initialLeaveDate
            } = application

            const comment =
                `TC04.5 automated leave request ${Date.now()}`

            // Try the candidate date and retry only if OrangeHRM
            // explicitly rejects it as a non-working day.
            const leaveDate =
                await submitFirstValidOneDayLeave(
                    leavePage,
                    initialLeaveDate,
                    comment,
                    selectedType
                )

            // Verify that the successful request was persisted.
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
        async ({ page }, testInfo) => {

            // Create the first leave request independently.
            const application =
                await prepareLeaveApplication(
                    leavePage,
                    2
                )

            if (!application.available) {
                reportNotRun(
                    testInfo,
                    application.reason
                )

                return
            }

            const selectedType = application.selectedType

            const firstComment =
                `TC04.6 first leave request ${Date.now()}`

            // Submit the first request. If the candidate is a configured
            // holiday, try the next unoccupied weekday.
            const leaveDate =
                await submitFirstValidOneDayLeave(
                    leavePage,
                    application.leaveDate,
                    firstComment,
                    selectedType
                )

            // Verify that the first request was persisted.
            await verifyPersistedLeave(
                leavePage,
                leaveDate,
                firstComment,
                selectedType
            )

            // Return to Apply Leave for the overlapping request.
            await leavePage.navigateToApplyLeave()

            const canApplyLeave =
                await leavePage.hasLeaveBalanceOptions()

            if (!canApplyLeave) {
                reportNotRun(
                    testInfo,
                    'The first request was persisted, but the Apply Leave page no longer provides leave options.'
                )

                return
            }

            // Select the same leave type for the second request.
            const secondSelection =
                await leavePage.selectAvailableLeaveType(
                    1,
                    selectedType
                )

            if (!secondSelection.available) {
                reportNotRun(
                    testInfo,
                    'The first request was persisted, but the original leave type is no longer available for the second request.'
                )

                return
            }

            if (secondSelection.selectedType !== selectedType) {
                reportNotRun(
                    testInfo,
                    'The originally selected leave type was not selected again for the overlapping request.'
                )

                return
            }

            const secondComment =
                `TC04.6 overlapping leave request ${Date.now()}`

            // Submit the second request for the same date.
            // No POST response is expected when UI validation blocks it.
            await submitOneDayLeave(
                leavePage,
                leaveDate,
                secondComment,
                selectedType,
                false
            )

            // Verify the overlap validation heading.
            await expect(leavePage.overlapHeading)
                .toBeVisible({
                    timeout: 15000
                })

            // Verify the original request details inside the overlap table.
            const overlapTable = page.getByRole('table')

            await expect(
                overlapTable.getByText(firstComment, {
                    exact: true
                })
            ).toBeVisible()

            await expect(
                overlapTable.getByText(leaveDate, {
                    exact: true
                })
            ).toBeVisible()

            await expect(
                overlapTable.getByText(selectedType, {
                    exact: true
                })
            ).toBeVisible()

            await expect(
                overlapTable.getByText('Pending Approval', {
                    exact: true
                })
            ).toBeVisible()
        }
    )
})