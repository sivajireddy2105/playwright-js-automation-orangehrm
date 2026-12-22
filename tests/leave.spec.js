import { test, expect } from '@playwright/test'
import { LoginPage } from '../pages/LoginPage'
import { LeavePage } from '../pages/LeavePage'
import { adminCredentials } from '../utils/testCredentials'

// Skip a test when a required test-data prerequisite is unavailable.
function skipForPrerequisite(testInfo, reason) {
    testInfo.skip(
        true,
        `Prerequisite unavailable: ${reason}`
    )
}

// Format dates using OrangeHRM's yyyy-mm-dd format.
function formatOrangeHrmDate(date) {
    const year = date.getFullYear()
    const day = String(date.getDate()).padStart(2, '0')
    const month = String(date.getMonth() + 1).padStart(2, '0')

    return `${year}-${month}-${day}`
}

// Convert OrangeHRM's yyyy-mm-dd display format into a local Date.
function parseOrangeHrmDate(value) {
    const [year, month, day] = value.split('-').map(Number)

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

// Find a weekday that currently has no relevant Leave List records.
async function findUnoccupiedWorkingDate(
    leavePage,
    startDate,
    maxDays = 90
) {
    const rangeStart = new Date(startDate)
    rangeStart.setHours(12, 0, 0, 0)

    const rangeEnd = new Date(rangeStart)
    rangeEnd.setDate(rangeEnd.getDate() + maxDays - 1)

    // Preserve the existing Leave List UI search and synchronization.
    await leavePage.searchLeaveList(
        formatOrangeHrmDate(rangeStart),
        formatOrangeHrmDate(rangeEnd)
    )

    // Retrieve all relevant leave requests through the API.
    const occupiedDateRanges =
        await leavePage.getOccupiedLeaveDateRanges(
            formatOrangeHrmDate(rangeStart),
            formatOrangeHrmDate(rangeEnd)
        )

    // Convert API date strings into Date objects for comparison.
    const occupiedRanges = occupiedDateRanges.map(range => ({
        start: parseOrangeHrmDate(range.start),
        end: parseOrangeHrmDate(range.end)
    }))

    const candidate = new Date(rangeStart)

    for (let day = 0; day < maxDays; day++) {
        // Exclude Saturday and Sunday.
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
// 1. Start on Apply Leave.
// 2. Check entitlement.
// 3. Select an eligible leave type.
// 4. Navigate to Leave List and find a free date.
// 5. Return to Apply Leave and select the same leave type again.
//
// Insufficient initial balance is a prerequisite limitation.
// Failure to reselect a previously available type is a test failure.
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
            prerequisiteMissing: true,
            reason:
                'The Apply Leave page reports that no leave balance options are available.'
        }
    }

    const selection =
        await leavePage.selectAvailableLeaveType(
            minimumBalance
        )

    if (!selection.available) {
        if (selection.prerequisiteMissing) {
            return {
                available: false,
                prerequisiteMissing: true,
                reason: selection.reason
            }
        }

        throw new Error(
            `Initial leave type selection failed: ${selection.reason}`
        )
    }

    const selectedType = selection.selectedType

    await leavePage.navigateToLeaveList()

    const leaveDateObject =
        await findUnoccupiedWorkingDate(
            leavePage,
            getNextWorkingDate(1)
        )

    const leaveDate =
        formatOrangeHrmDate(leaveDateObject)

    await leavePage.navigateToApplyLeave()

    const finalSelection =
        await leavePage.selectAvailableLeaveType(
            minimumBalance,
            selectedType
        )

    if (!finalSelection.available) {
        throw new Error(
            `The leave type "${selectedType}" was selected initially, but could not be selected again after returning from Leave List. ${finalSelection.reason}`
        )
    }

    if (finalSelection.selectedType !== selectedType) {
        throw new Error(
            `Expected leave type "${selectedType}" but selected "${finalSelection.selectedType}" after returning from Leave List.`
        )
    }

    return {
        available: true,
        prerequisiteMissing: false,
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

    await leavePage.enterFromDate(leaveDate)
    await expect(leavePage.fromDate).toHaveValue(leaveDate)

    await leavePage.enterToDate(leaveDate)
    await expect(leavePage.toDate).toHaveValue(leaveDate)

    const durationControl =
        await leavePage.getDurationControl()

    await expect(durationControl).toBeVisible()

    await leavePage.enterComments(comment)

    // TC04.6: UI validation is expected; no POST response is expected.
    if (!expectSubmission) {
        await leavePage.submitLeave()
        return false
    }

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

    try {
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

    } catch (error) {
        console.error(
            `[LEAVE SUBMISSION] Submission failed for ${leaveDate}. Checking for a possibly created request.`
        )

        try {
            await cleanupPendingLeaveRequest(
                leavePage,
                leaveDate,
                comment
            )
        } catch (cleanupError) {
            console.error(
                '[LEAVE SUBMISSION] Emergency cleanup failed:',
                cleanupError
            )
        }
        throw error
    }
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

        candidate.setDate(candidate.getDate() + 1)

        await leavePage.navigateToLeaveList()

        candidate = await findUnoccupiedWorkingDate(
            leavePage,
            candidate,
            maxAttempts - attempt
        )

        await leavePage.navigateToApplyLeave()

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

// Cancel a test-created pending request and verify it is removed
// from the active Leave List.
// Cancelled records may remain in OrangeHRM history, but they are
// no longer active requests or occupied dates.
async function cleanupPendingLeaveRequest(
    leavePage,
    leaveDate,
    comment
) {
    await leavePage.navigateToLeaveList()

    await leavePage.searchLeaveList(
        leaveDate,
        leaveDate
    )

    const matchingRequest =
        leavePage.leaveListRows.filter({
            hasText: comment
        })

    const recordCount = await matchingRequest.count()

    // The request may already have been cancelled.
    if (recordCount === 0) {
        console.log(
            `[LEAVE CLEANUP] No active request found: ${comment}`
        )

        return
    }

    if (recordCount !== 1) {
        throw new Error(
            `Expected one request for cleanup, but found ${recordCount}. Comment: ${comment}`
        )
    }

    await leavePage.cancelLeaveRequest(comment)

    // Refresh the Leave List and verify the active request is gone.
    await leavePage.searchLeaveList(
        leaveDate,
        leaveDate
    )

    await expect(
        leavePage.leaveListRows.filter({
            hasText: comment
        })
    ).toHaveCount(0, {
        timeout: 15000
    })

    console.log(
        `[LEAVE CLEANUP] Successfully cancelled: ${comment}`
    )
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
            adminCredentials.username,
            adminCredentials.password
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
        async () => {
            const canApplyLeave =
                await leavePage.hasLeaveBalanceOptions()

            if (!canApplyLeave) {
                await expect(
                    leavePage.noLeaveBalanceMessage
                ).toBeVisible()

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
                skipForPrerequisite(
                    testInfo,
                    'The Apply Leave page reports no eligible leave balance options.'
                )
            }

            const selection =
                await leavePage.selectAvailableLeaveType(3)

            if (!selection.available) {
                if (selection.prerequisiteMissing) {
                    skipForPrerequisite(
                        testInfo,
                        selection.reason
                    )
                }

                throw new Error(
                    `Leave type selection failed: ${selection.reason}`
                )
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
                skipForPrerequisite(
                    testInfo,
                    'The Apply Leave page reports no eligible leave balance options.'
                )
            }

            const selection =
                await leavePage.selectAvailableLeaveType(3)

            if (!selection.available) {
                if (selection.prerequisiteMissing) {
                    skipForPrerequisite(
                        testInfo,
                        selection.reason
                    )
                }

                throw new Error(
                    `Leave type selection failed: ${selection.reason}`
                )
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
                skipForPrerequisite(
                    testInfo,
                    'The Apply Leave page reports no eligible leave balance options.'
                )
            }

            const selection =
                await leavePage.selectAvailableLeaveType(3)

            if (!selection.available) {
                if (selection.prerequisiteMissing) {
                    skipForPrerequisite(
                        testInfo,
                        selection.reason
                    )
                }

                throw new Error(
                    `Leave type selection failed: ${selection.reason}`
                )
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

            await expect(leavePage.fromDate)
                .toHaveValue(fromDate)

            await leavePage.enterToDate(earlierDate)

            await expect(leavePage.toDate)
                .toHaveValue(earlierDate)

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
    // TC04.4 - Weekend date form behaviour (safe / no submission)
    // --------------------------------------------------

    test(
        'TC04.4 - Verify weekend date entry without submitting a leave request',
        async ({ page }, testInfo) => {
            const canApplyLeave =
                await leavePage.hasLeaveBalanceOptions()

            if (!canApplyLeave) {
                skipForPrerequisite(
                    testInfo,
                    'The Apply Leave page reports no eligible leave balance options.'
                )
            }

            const selection =
                await leavePage.selectAvailableLeaveType(3)

            if (!selection.available) {
                if (selection.prerequisiteMissing) {
                    skipForPrerequisite(
                        testInfo,
                        selection.reason
                    )
                }

                throw new Error(
                    `Leave type selection failed: ${selection.reason}`
                )
            }

            const weekendDate = getWeekendDate()

            expect(
                parseOrangeHrmDate(weekendDate).getDay()
            ).toBe(6)

            let submissionAttempted = false

            const blockLeaveSubmission = async route => {
                if (route.request().method() === 'POST') {
                    submissionAttempted = true
                    await route.abort('blockedbyclient')
                    return
                }

                await route.continue()
            }

            await page.route(
                '**/api/v2/leave/leave-requests',
                blockLeaveSubmission
            )

            try {
                await leavePage.enterFromDate(weekendDate)

                await expect(leavePage.fromDate)
                    .toHaveValue(weekendDate)

                await leavePage.enterToDate(weekendDate)

                await expect(leavePage.toDate)
                    .toHaveValue(weekendDate)

                const durationControl =
                    await leavePage.getDurationControl()

                await expect(durationControl).toBeVisible()

                await expect(leavePage.applyButton)
                    .toBeVisible()

                testInfo.annotations.push({
                    type: 'info',
                    description:
                        'PARTIALLY VALIDATED: Weekend date entry was verified without submission. Backend weekend rejection was deliberately not tested to prevent persistent test data.'
                })
            } finally {
                await page.unroute(
                    '**/api/v2/leave/leave-requests',
                    blockLeaveSubmission
                )
            }

            expect(
                submissionAttempted,
                'A leave submission was attempted and blocked by the safety guard.'
            ).toBe(false)
        }
    )


    // --------------------------------------------------
    // TC04.4.1 - Validate unoccupied working date selection
    // --------------------------------------------------

    test(
        'TC04.4.1 - Verify unoccupied working date selection using live API data',
        async () => {
            // Start from the existing occupied leave date.
            const startDate = new Date(2026, 11, 21, 12, 0, 0, 0)
            const maxDays = 14

            // Navigate to Leave List before searching occupied dates.
            await leavePage.navigateToLeaveList()

            // Exercise the actual helper used by Leave application tests.
            const availableDate =
                await findUnoccupiedWorkingDate(
                    leavePage,
                    startDate,
                    maxDays
                )

            const availableDateString =
                formatOrangeHrmDate(availableDate)

            // Retrieve the same live date range for independent verification.
            const rangeEnd = new Date(startDate)
            rangeEnd.setDate(
                rangeEnd.getDate() + maxDays - 1
            )

            const occupiedRanges =
                await leavePage.getOccupiedLeaveDateRanges(
                    formatOrangeHrmDate(startDate),
                    formatOrangeHrmDate(rangeEnd)
                )

            // Verify the returned date is a working day.
            expect([0, 6]).not.toContain(
                availableDate.getDay()
            )

            // Verify the date does not overlap any occupied leave range.
            const isOccupied = occupiedRanges.some(range =>
                availableDateString >= range.start &&
                availableDateString <= range.end
            )

            expect(isOccupied).toBe(false)

            // Verify the selected date is within the search window.
            expect(
                availableDate.getTime()
            ).toBeGreaterThanOrEqual(startDate.getTime())

            expect(
                availableDate.getTime()
            ).toBeLessThanOrEqual(rangeEnd.getTime())

            console.log('\n--- Unoccupied Working Date Validation ---')
            console.log(`Search start: ${formatOrangeHrmDate(startDate)}`)
            console.log(`Selected date: ${availableDateString}`)
            console.log(`Occupied ranges: ${occupiedRanges.length}`)
            console.log('Weekend validation: Passed')
            console.log('Overlap validation: Passed')
            console.log('Date window validation: Passed')
        }
    )


    // --------------------------------------------------
    // TC04.5 - Successful leave application with cleanup
    // --------------------------------------------------

    test(
        'TC04.5 - Verify successful leave application and cleanup',
        async ({ }, testInfo) => {
            const application =
                await prepareLeaveApplication(
                    leavePage,
                    1
                )

            if (application.prerequisiteMissing) {
                skipForPrerequisite(
                    testInfo,
                    application.reason
                )
            }

            const {
                selectedType,
                leaveDate: initialLeaveDate,
                balance: initialBalance
            } = application

            const comment =
                `TC04.5 automated leave request ${Date.now()}`

            let leaveDate = null

            try {
                // Submit the request and verify its persistence.
                leaveDate =
                    await submitFirstValidOneDayLeave(
                        leavePage,
                        initialLeaveDate,
                        comment,
                        selectedType
                    )

                await verifyPersistedLeave(
                    leavePage,
                    leaveDate,
                    comment,
                    selectedType
                )
            } finally {
                // Clean up even if the persistence assertion fails.
                if (leaveDate) {
                    await cleanupPendingLeaveRequest(
                        leavePage,
                        leaveDate,
                        comment
                    )
                }
            }

            // Verify that cancellation restored the original balance.
            await leavePage.navigateToApplyLeave()

            const restoredSelection =
                await leavePage.selectAvailableLeaveType(
                    1,
                    selectedType
                )

            expect(
                restoredSelection.available,
                restoredSelection.reason
            ).toBe(true)

            expect(restoredSelection.balance).toBe(
                initialBalance
            )

            console.log(
                `[TC04.5] Initial balance: ${initialBalance}`
            )

            console.log(
                `[TC04.5] Restored balance: ${restoredSelection.balance}`
            )
        }
    )


    // --------------------------------------------------
    // TC04.6 - Overlapping leave request with cleanup
    // --------------------------------------------------

    test(
        'TC04.6 - Verify overlapping leave request validation',
        async ({ page }, testInfo) => {
            const application =
                await prepareLeaveApplication(
                    leavePage,
                    2
                )

            if (application.prerequisiteMissing) {
                skipForPrerequisite(
                    testInfo,
                    application.reason
                )
            }

            const selectedType = application.selectedType

            const firstComment =
                `TC04.6 first leave request ${Date.now()}`

            let leaveDate = null

            try {
                // Create and verify the first request.
                leaveDate =
                    await submitFirstValidOneDayLeave(
                        leavePage,
                        application.leaveDate,
                        firstComment,
                        selectedType
                    )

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
                    throw new Error(
                        'The first request was persisted, but the Apply Leave page no longer provides leave options.'
                    )
                }

                const secondSelection =
                    await leavePage.selectAvailableLeaveType(
                        1,
                        selectedType
                    )

                if (!secondSelection.available) {
                    throw new Error(
                        'The first request was persisted, but the original leave type is no longer available for the second request.'
                    )
                }

                if (
                    secondSelection.selectedType !== selectedType
                ) {
                    throw new Error(
                        'The originally selected leave type was not selected again for the overlapping request.'
                    )
                }

                const secondComment =
                    `TC04.6 overlapping leave request ${Date.now()}`

                // Safety guard: prevent an unexpected overlapping POST
                // from creating a second persistent leave request.
                let overlappingSubmissionAttempted = false

                const blockOverlappingSubmission = async route => {
                    if (route.request().method() === 'POST') {
                        overlappingSubmissionAttempted = true

                        await route.abort('blockedbyclient')
                        return
                    }

                    await route.continue()
                }

                await page.route(
                    '**/api/v2/leave/leave-requests',
                    blockOverlappingSubmission
                )

                try {
                    // Submit the same date without allowing a second POST.
                    await submitOneDayLeave(
                        leavePage,
                        leaveDate,
                        secondComment,
                        selectedType,
                        false
                    )

                    // Verify the overlap validation.
                    await expect(leavePage.overlapHeading)
                        .toBeVisible({
                            timeout: 15000
                        })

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

                } finally {
                    // Always remove the route interceptor.
                    await page.unroute(
                        '**/api/v2/leave/leave-requests',
                        blockOverlappingSubmission
                    )
                }

                // A POST attempt means the application tried to submit
                // an overlapping request. It was blocked for data safety.
                expect(
                    overlappingSubmissionAttempted,
                    'An overlapping leave POST was attempted and blocked by the safety guard.'
                ).toBe(false)

            } finally {
                // The first request must not remain Pending Approval.
                if (leaveDate) {
                    await cleanupPendingLeaveRequest(
                        leavePage,
                        leaveDate,
                        firstComment
                    )
                }
            }
        }
    )


    // --------------------------------------------------
    // TC04.7 - Cancel pending leave request and restore balance
    // --------------------------------------------------

    test(
        'TC04.7 - Verify cancellation of a pending leave request and balance restoration',
        async ({ }, testInfo) => {
            const application =
                await prepareLeaveApplication(
                    leavePage,
                    1
                )

            if (application.prerequisiteMissing) {
                skipForPrerequisite(
                    testInfo,
                    application.reason
                )
            }

            const selectedType = application.selectedType
            const initialBalance = application.balance

            const comment =
                `TC04.7 cancellation request ${Date.now()}`

            let leaveDate = null

            try {
                // Create and verify the request.
                leaveDate =
                    await submitFirstValidOneDayLeave(
                        leavePage,
                        application.leaveDate,
                        comment,
                        selectedType
                    )

                await verifyPersistedLeave(
                    leavePage,
                    leaveDate,
                    comment,
                    selectedType
                )

                // Perform the cancellation under test.
                await leavePage.cancelLeaveRequest(comment)

                await leavePage.searchLeaveList(
                    leaveDate,
                    leaveDate
                )

                const cancelledRequest =
                    leavePage.leaveListRows.filter({
                        hasText: comment
                    })

                await expect(cancelledRequest).toHaveCount(0, {
                    timeout: 15000
                })

                // Verify balance restoration.
                await leavePage.navigateToApplyLeave()

                const restoredSelection =
                    await leavePage.selectAvailableLeaveType(
                        1,
                        selectedType
                    )

                expect(
                    restoredSelection.available,
                    restoredSelection.reason
                ).toBe(true)

                expect(
                    restoredSelection.balance
                ).toBe(initialBalance)

                await expect(leavePage.leaveBalance.last())
                    .toContainText(
                        initialBalance.toFixed(2)
                    )

            } finally {
                // If normal cancellation did not complete, attempt cleanup.
                if (leaveDate) {
                    await cleanupPendingLeaveRequest(
                        leavePage,
                        leaveDate,
                        comment
                    )
                }
            }
        }
    )
})