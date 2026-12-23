import { test, expect } from '@playwright/test'
import { LeavePage } from '../pages/LeavePage'

// Build mock OrangeHRM leave-request records.
function createLeaveRecord(id, statusId, fromDate, toDate = null) {
    return {
        id,
        dates: {
            fromDate,
            toDate
        },
        leaveBreakdown: [
            {
                id: statusId
            }
        ]
    }
}

// Create a minimal page object because this test does not need
// browser navigation, login, or interaction with the application.
function createLeavePageWithMockApi(mockGet) {
    const leavePage = Object.create(LeavePage.prototype)

    leavePage.page = {
        url: () => 'http://localhost:8080/web/index.php/leave/viewLeaveList',

        context: () => ({
            request: {
                get: mockGet
            }
        })
    }

    return leavePage
}

test.describe('TC04 API Helper - Occupied Leave Date Ranges', () => {

    test('Verify API pagination retrieves all records', async () => {
        const requestUrls = []

        const firstPage = Array.from(
            { length: 50 },
            (_, index) =>
                createLeaveRecord(
                    index + 1,
                    (index % 3) + 1,
                    '2026-12-21'
                )
        )

        const secondPage = [
            createLeaveRecord(
                51,
                1,
                '2026-12-22',
                '2026-12-23'
            )
        ]

        const mockGet = async (requestUrl) => {
            const url = new URL(requestUrl)

            requestUrls.push(url)

            const offset = Number(url.searchParams.get('offset'))

            const data = offset === 0
                ? firstPage
                : secondPage

            return {
                ok: () => true,

                json: async () => ({
                    data,
                    meta: {
                        total: 51
                    }
                })
            }
        }

        const leavePage = createLeavePageWithMockApi(mockGet)

        const occupiedRanges =
            await leavePage.getOccupiedLeaveDateRanges(
                '2026-12-01',
                '2026-12-31'
            )

        // Verify both pages were requested.
        expect(requestUrls).toHaveLength(2)

        expect(
            requestUrls.map(url =>
                Number(url.searchParams.get('offset'))
            )
        ).toEqual([0, 50])

        // Verify the page size.
        for (const url of requestUrls) {
            expect(url.searchParams.get('limit')).toBe('50')
        }

        // Verify the requested date range.
        for (const url of requestUrls) {
            expect(url.searchParams.get('fromDate'))
                .toBe('2026-12-01')

            expect(url.searchParams.get('toDate'))
                .toBe('2026-12-31')
        }

        // Verify the endpoint and employee filter.
        expect(requestUrls[0].pathname).toBe(
            '/web/index.php/api/v2/leave/employees/leave-requests'
        )

        expect(
            requestUrls[0].searchParams.get('includeEmployees')
        ).toBe('onlyCurrent')

        // Verify the API request includes occupied statuses.
        expect(
            requestUrls[0].searchParams.getAll('statuses[]')
        ).toEqual(['1', '2', '3'])

        // Verify all 51 records were converted into date ranges.
        expect(occupiedRanges).toHaveLength(51)

        expect(occupiedRanges[0]).toEqual({
            start: '2026-12-21',
            end: '2026-12-21'
        })

        expect(occupiedRanges[50]).toEqual({
            start: '2026-12-22',
            end: '2026-12-23'
        })
    })


    test('Verify only Pending, Scheduled, and Taken statuses are included', async () => {
        const mixedStatusRecords = [
            createLeaveRecord(1, 1, '2026-12-21'),
            createLeaveRecord(2, 2, '2026-12-22'),
            createLeaveRecord(3, 3, '2026-12-23'),
            createLeaveRecord(4, 4, '2026-12-24'),
            createLeaveRecord(5, 5, '2026-12-25')
        ]

        let requestedUrl

        const mockGet = async (requestUrl) => {
            requestedUrl = new URL(requestUrl)

            return {
                ok: () => true,

                json: async () => ({
                    data: mixedStatusRecords,
                    meta: {
                        total: 5
                    }
                })
            }
        }

        const leavePage = createLeavePageWithMockApi(mockGet)

        const occupiedRanges =
            await leavePage.getOccupiedLeaveDateRanges(
                '2026-12-01',
                '2026-12-31'
            )

        // Verify the request asks the API for the three occupied statuses.
        expect(
            requestedUrl.searchParams.getAll('statuses[]')
        ).toEqual(['1', '2', '3'])

        // Verify the helper also filters unexpected statuses
        // if they appear in the API response.
        expect(occupiedRanges).toHaveLength(3)

        expect(occupiedRanges).toEqual([
            {
                start: '2026-12-21',
                end: '2026-12-21'
            },
            {
                start: '2026-12-22',
                end: '2026-12-22'
            },
            {
                start: '2026-12-23',
                end: '2026-12-23'
            }
        ])
    })

})