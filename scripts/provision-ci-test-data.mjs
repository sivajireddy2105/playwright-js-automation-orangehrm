import 'dotenv/config'
import { chromium } from '@playwright/test'

const BASE_URL = process.env.ORANGEHRM_BASE_URL?.trim()?.replace(/\/$/, '')
const API_BASE_URL = `${BASE_URL}/web/index.php/api/v2`

const USERNAME = process.env.ORANGEHRM_ADMIN_USERNAME?.trim()
const PASSWORD = process.env.ORANGEHRM_ADMIN_PASSWORD

const REQUIRED_LEAVE_DAYS = 15
const REQUIRED_JOB_TITLE = 'QA Engineer'
const REQUIRED_LEAVE_TYPE = 'Annual leave'

if (!BASE_URL || !USERNAME || !PASSWORD) {
    throw new Error(
        'Set ORANGEHRM_BASE_URL, ORANGEHRM_ADMIN_USERNAME and ORANGEHRM_ADMIN_PASSWORD.'
    )
}

function assert(condition, message) {
    if (!condition) {
        throw new Error(message)
    }
}

async function main() {
    let browser

    try {
        console.log('Starting OrangeHRM CI test-data provisioning...')

        browser = await chromium.launch({ headless: true })

        const context = await browser.newContext()
        const page = await context.newPage()

        // --------------------------------------------------
        // 1. Administrator authentication
        // --------------------------------------------------

        await page.goto(`${BASE_URL}/web/index.php/auth/login`, {
            waitUntil: 'domcontentloaded',
            timeout: 30000
        })

        await page.getByRole('textbox', { name: 'Username' }).fill(USERNAME)
        await page.getByRole('textbox', { name: 'Password' }).fill(PASSWORD)
        await page.getByRole('button', { name: ' Login ' }).click()

        await page.waitForURL('**/dashboard/index', {
            timeout: 30000
        })

        console.log('Administrator authentication successful.')

        // --------------------------------------------------
        // 2. Authenticated API request helper
        // --------------------------------------------------

        const api = context.request

        async function request(method, path, data) {
            const options = {
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json'
                },
                ...(data === undefined ? {} : { data })
            }

            const response = await api[method](
                `${API_BASE_URL}${path}`,
                options
            )

            const bodyText = await response.text()

            let body

            try {
                body = bodyText ? JSON.parse(bodyText) : {}
            } catch {
                body = {
                    rawResponse: bodyText.slice(0, 1000)
                }
            }

            if (!response.ok()) {
                throw new Error(
                    `${method.toUpperCase()} ${path} failed: ` +
                    `HTTP ${response.status()} - ${JSON.stringify(body)}`
                )
            }

            return body
        }

        // --------------------------------------------------
        // 3. Resolve administrator employee number
        // --------------------------------------------------

        const usersResponse = await request(
            'get',
            `/admin/users?username=${encodeURIComponent(USERNAME)}`
        )

        const adminUser = usersResponse.data?.find(
            user =>
                user.userName === USERNAME &&
                !user.deleted
        )

        const empNumber = adminUser?.employee?.empNumber

        assert(
            empNumber,
            `Could not resolve an active employee for administrator "${USERNAME}".`
        )

        console.log(`Administrator employee resolved: ${empNumber}`)

        // --------------------------------------------------
        // 4. Ensure required Recruitment job title exists
        // --------------------------------------------------

        let jobTitlesResponse = await request(
            'get',
            '/admin/job-titles'
        )

        let jobTitle = jobTitlesResponse.data?.find(
            item => item.title === REQUIRED_JOB_TITLE
        )

        if (!jobTitle) {
            console.log(`Creating job title: ${REQUIRED_JOB_TITLE}`)

            await request(
                'post',
                '/admin/job-titles',
                {
                    title: REQUIRED_JOB_TITLE
                }
            )

            jobTitlesResponse = await request(
                'get',
                '/admin/job-titles'
            )

            jobTitle = jobTitlesResponse.data?.find(
                item => item.title === REQUIRED_JOB_TITLE
            )
        }

        assert(
            jobTitle,
            `Job title "${REQUIRED_JOB_TITLE}" was not created.`
        )

        console.log(`Job title verified: ${jobTitle.title}`)

        // --------------------------------------------------
        // 5. Ensure Leave Period is configured
        // --------------------------------------------------

        let leavePeriodResponse = await request(
            'get',
            '/leave/leave-period'
        )

        if (!leavePeriodResponse.meta?.leavePeriodDefined) {
            console.log('Configuring Leave Period: January 1.')

            await request(
                'put',
                '/leave/leave-period',
                {
                    startMonth: 1,
                    startDay: 1
                }
            )

            leavePeriodResponse = await request(
                'get',
                '/leave/leave-period'
            )
        }

        assert(
            leavePeriodResponse.meta?.leavePeriodDefined === true,
            'Leave Period is not configured.'
        )

        const currentPeriod =
            leavePeriodResponse.meta.currentLeavePeriod

        assert(
            currentPeriod?.startDate &&
            currentPeriod?.endDate,
            `Current Leave Period dates are missing: ${JSON.stringify(currentPeriod)}`
        )

        const fromDate = currentPeriod.startDate
        const toDate = currentPeriod.endDate

        console.log(
            `Leave Period verified: ${fromDate} to ${toDate}`
        )

        // --------------------------------------------------
        // 6. Ensure Annual leave type exists
        // --------------------------------------------------

        let leaveTypesResponse = await request(
            'get',
            `/leave/leave-types?name=${encodeURIComponent(REQUIRED_LEAVE_TYPE)}`
        )

        let leaveType = leaveTypesResponse.data?.find(
            item =>
                item.name === REQUIRED_LEAVE_TYPE &&
                !item.deleted
        )

        if (!leaveType) {
            console.log(`Creating leave type: ${REQUIRED_LEAVE_TYPE}`)

            await request(
                'post',
                '/leave/leave-types',
                {
                    name: REQUIRED_LEAVE_TYPE,
                    situational: false
                }
            )

            leaveTypesResponse = await request(
                'get',
                `/leave/leave-types?name=${encodeURIComponent(REQUIRED_LEAVE_TYPE)}`
            )

            leaveType = leaveTypesResponse.data?.find(
                item =>
                    item.name === REQUIRED_LEAVE_TYPE &&
                    !item.deleted
            )
        }

        assert(
            leaveType?.id,
            `Leave type "${REQUIRED_LEAVE_TYPE}" is unavailable.`
        )

        console.log(
            `Leave type verified: ${leaveType.name} (ID ${leaveType.id})`
        )

        // --------------------------------------------------
        // 7. Check existing leave entitlement
        // --------------------------------------------------

        const entitlementQuery = new URLSearchParams({
            empNumber: String(empNumber),
            leaveTypeId: String(leaveType.id),
            fromDate,
            toDate
        })

        const entitlementPath =
            `/leave/leave-entitlements?${entitlementQuery}`

        let entitlementsResponse = await request(
            'get',
            entitlementPath
        )

        const entitlements = (
            entitlementsResponse.data ?? []
        ).filter(
            item =>
                !item.deleted &&
                Number(item.employee?.empNumber) === Number(empNumber) &&
                Number(item.leaveType?.id) === Number(leaveType.id)
        )

        const coveringEntitlement = entitlements.find(
            item =>
                item.fromDate <= fromDate &&
                item.toDate >= toDate
        )

        if (coveringEntitlement) {
            const availableDays =
                Number(coveringEntitlement.entitlement) -
                Number(coveringEntitlement.daysUsed ?? 0)

            assert(
                availableDays >= 3,
                `Existing Annual leave entitlement has only ${availableDays} available days.`
            )

            console.log(
                `Existing entitlement verified: ${availableDays} available days.`
            )
        } else {
            assert(
                entitlements.length === 0,
                'An overlapping entitlement already exists but does not cover the current Leave Period. ' +
                'Refusing to create a potentially duplicate entitlement.'
            )

            console.log(
                `Creating ${REQUIRED_LEAVE_DAYS}-day Annual leave entitlement...`
            )

            await request(
                'post',
                '/leave/leave-entitlements',
                {
                    empNumber: Number(empNumber),
                    leaveTypeId: Number(leaveType.id),
                    fromDate,
                    toDate,
                    entitlement: REQUIRED_LEAVE_DAYS,
                    bulkAssign: false
                }
            )

            // Verify the newly created entitlement.
            entitlementsResponse = await request(
                'get',
                entitlementPath
            )

            const createdEntitlement = (
                entitlementsResponse.data ?? []
            ).find(
                item =>
                    !item.deleted &&
                    Number(item.employee?.empNumber) === Number(empNumber) &&
                    Number(item.leaveType?.id) === Number(leaveType.id) &&
                    item.fromDate <= fromDate &&
                    item.toDate >= toDate
            )

            assert(
                createdEntitlement,
                'New Annual leave entitlement could not be verified.'
            )

            const availableDays =
                Number(createdEntitlement.entitlement) -
                Number(createdEntitlement.daysUsed ?? 0)

            assert(
                availableDays >= 3,
                `Created entitlement has insufficient available days: ${availableDays}.`
            )

            console.log(
                `New entitlement verified: ${availableDays} available days.`
            )
        }

        // --------------------------------------------------
        // 8. Provisioning summary
        // --------------------------------------------------

        console.log('')
        console.log('===== CI TEST DATA PROVISIONING SUMMARY =====')
        console.log(`Administrator: ${USERNAME}`)
        console.log(`Employee number: ${empNumber}`)
        console.log(`Job title: ${REQUIRED_JOB_TITLE}`)
        console.log(`Leave period: ${fromDate} to ${toDate}`)
        console.log(`Leave type: ${REQUIRED_LEAVE_TYPE}`)
        console.log('Leave entitlement: verified')
        console.log('Provisioning completed successfully.')

    } finally {
        if (browser) {
            await browser.close()
        }
    }
}

main().catch(error => {
    console.error('CI test-data provisioning failed:')
    console.error(error)
    process.exitCode = 1
})