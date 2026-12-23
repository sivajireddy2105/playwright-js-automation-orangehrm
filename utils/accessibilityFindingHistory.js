const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const outputDir = path.join('reports', 'accessibility')

const inputFile =
    process.env.ACCESSIBILITY_FINDINGS_FILE ||
    path.join(outputDir, 'accessibility-findings.json')

const historyFile =
    process.env.ACCESSIBILITY_HISTORY_FILE ||
    path.join(outputDir, 'accessibility-finding-history.json')

const validStatuses = new Set([
    'NEW',
    'UNCHANGED',
    'CHANGED',
    'RESOLVED',
    'UNKNOWN',
    'NOT_CAPTURED'
])

function today() {
    return new Date().toISOString()
}

function scanKey(testCase, browser) {
    return JSON.stringify([testCase, browser])
}

function normalizeTarget(target) {
    const targets = Array.isArray(target) ? target : [target]

    return targets
        .map(value => String(value || '')
            .replace(/\[data-v-[^\]]+\]/g, '')
            .replace(/\s+/g, ' ')
            .trim()
        )
        .filter(Boolean)
        .join(' >> ')
}

function normalizeEvidence(value) {
    return String(value || '')
        .replace(/\sdata-v-[\w-]+(?:="[^"]*")?/g, '')
        .replace(/\s+/g, ' ')
        .trim()
}

function evidenceSignature(evidence) {
    const html = normalizeEvidence(evidence.html)
    const failureSummary = normalizeEvidence(evidence.failureSummary)

    if (!html || !failureSummary) {
        return null
    }

    return JSON.stringify([html, failureSummary])
}

function findingIdentity(finding) {
    return JSON.stringify([
        finding.testCase,
        finding.browser,
        finding.ruleId,
        finding.impact,
        finding.normalizedTarget
    ])
}

function candidateBucket(finding) {
    return JSON.stringify([
        finding.testCase,
        finding.browser,
        finding.ruleId,
        finding.impact
    ])
}


function readCurrentFindings() {
    if (!fs.existsSync(inputFile)) {
        throw new Error(`Input file not found: ${inputFile}`)
    }

    let data

    try {
        data = JSON.parse(fs.readFileSync(inputFile, 'utf8'))
    } catch (error) {
        throw new Error(`Invalid findings JSON: ${error.message}`)
    }

    if (!data || !Array.isArray(data.scans) || data.scans.length === 0) {
        throw new Error('Invalid findings file: scans must be a non-empty array')
    }

    const scans = new Map()
    const findings = []
    const occurrenceCounts = new Map()

    for (const scan of data.scans) {
        if (
            !scan ||
            typeof scan.testCase !== 'string' ||
            !scan.testCase.trim() ||
            typeof scan.browser !== 'string' ||
            !scan.browser.trim() ||
            typeof scan.reportName !== 'string' ||
            !Array.isArray(scan.violations)
        ) {
            throw new Error('Invalid or incomplete accessibility scan')
        }

        const key = scanKey(scan.testCase, scan.browser)

        if (scans.has(key)) {
            throw new Error(`Duplicate scan detected: ${key}`)
        }

        scans.set(key, {
            testCase: scan.testCase,
            browser: scan.browser,
            reportName: scan.reportName
        })

        for (const violation of scan.violations) {
            if (
                !violation ||
                typeof violation.id !== 'string' ||
                !violation.id.trim() ||
                !Array.isArray(violation.affectedElements) ||
                (violation.description !== undefined &&
                    typeof violation.description !== 'string') ||
                (violation.helpUrl !== undefined &&
                    typeof violation.helpUrl !== 'string') ||
                (violation.impact !== undefined &&
                    typeof violation.impact !== 'string')
            ) {
                throw new Error(`Invalid violation in scan: ${key}`)
            }

            const ruleId = violation.id
            const impact = String(violation.impact || 'unknown').toLowerCase()
            const elements = violation.affectedElements

            // An empty array is valid and represents a rule-level finding.
            const records = elements.length > 0 ? elements : [null]

            for (const element of records) {
                if (
                    element !== null &&
                    (
                        typeof element !== 'object' ||
                        Array.isArray(element) ||
                        !Array.isArray(element.target) ||
                        element.target.length === 0 ||
                        !element.target.every(
                            target => typeof target === 'string' && target.trim()
                        ) ||
                        typeof element.html !== 'string' ||
                        typeof element.failureSummary !== 'string'
                    )
                ) {
                    throw new Error(
                        `Invalid affected-element evidence in scan: ${key}, rule: ${ruleId}`
                    )
                }

                const target = element?.target ?? ['<rule-level>']
                const normalized = normalizeTarget(target) || '<rule-level>'

                const finding = {
                    ruleId,
                    impact,
                    testCase: scan.testCase,
                    browser: scan.browser,
                    reportName: scan.reportName,
                    target,
                    normalizedTarget: normalized,
                    description: violation.description || '',
                    helpUrl: violation.helpUrl || '',
                    evidence: {
                        html: element?.html || '',
                        failureSummary: element?.failureSummary || ''
                    }
                }

                const identity = findingIdentity(finding)
                const occurrenceIndex = occurrenceCounts.get(identity) || 0

                occurrenceCounts.set(identity, occurrenceIndex + 1)

                findings.push({
                    ...finding,
                    occurrenceIndex
                })
            }
        }
    }

    return { scans, findings }
}



function readPreviousHistory() {
    if (!fs.existsSync(historyFile)) {
        return {
            schemaVersion: 1,
            scans: [],
            findings: []
        }
    }

    let history

    try {
        history = JSON.parse(fs.readFileSync(historyFile, 'utf8'))
    } catch (error) {
        throw new Error(`Invalid history JSON: ${error.message}`)
    }

    if (
        !history ||
        history.schemaVersion !== 1 ||
        !Array.isArray(history.scans) ||
        !Array.isArray(history.findings)
    ) {
        throw new Error(
            'Invalid finding-history file. Existing history was not changed.'
        )
    }

    const recordIds = new Set()

    for (const finding of history.findings) {
        if (
            !finding ||
            typeof finding.id !== 'string' ||
            !finding.id.trim() ||
            recordIds.has(finding.id) ||
            !validStatuses.has(finding.status) ||
            typeof finding.testCase !== 'string' ||
            typeof finding.browser !== 'string' ||
            typeof finding.ruleId !== 'string' ||
            typeof finding.impact !== 'string' ||
            typeof finding.normalizedTarget !== 'string' ||
            !Number.isInteger(finding.occurrenceIndex) ||
            !finding.evidence ||
            typeof finding.evidence !== 'object' ||
            Array.isArray(finding.evidence) ||
            !Array.isArray(finding.statusHistory) ||
            !Array.isArray(finding.evidenceChanges) ||
            !Array.isArray(finding.relatedFindingIds)
        ) {
            throw new Error(
                'Invalid finding record in history. Existing history was not changed.'
            )
        }

        recordIds.add(finding.id)
    }

    return history
}


function createRecord(finding, status, timestamp, relatedFindingIds = []) {
    return {
        id: crypto.randomUUID(),
        ...finding,
        firstSeen: timestamp,
        lastSeen: timestamp,
        status,
        relatedFindingIds,
        statusHistory: [{
            status,
            date: timestamp
        }],
        evidenceChanges: []
    }
}

function updateStatus(record, status, timestamp) {
    if (record.status !== status) {
        record.statusHistory ||= []
        record.statusHistory.push({
            status,
            date: timestamp
        })
    }

    record.status = status
    record.lastSeen = timestamp
}

function updateEvidence(record, current, timestamp) {
    const previousSignature = evidenceSignature(record.evidence)
    const currentSignature = evidenceSignature(current.evidence)

    const targetChanged =
        JSON.stringify(record.target) !== JSON.stringify(current.target)

    const evidenceChanged =
        previousSignature !== currentSignature

    if (targetChanged || evidenceChanged) {
        record.evidenceChanges ||= []

        record.evidenceChanges.push({
            date: timestamp,
            previous: {
                target: record.target,
                normalizedTarget: record.normalizedTarget,
                evidence: record.evidence
            },
            current: {
                target: current.target,
                normalizedTarget: current.normalizedTarget,
                evidence: current.evidence
            }
        })
    }

    record.evidence = current.evidence
    record.target = current.target
    record.normalizedTarget = current.normalizedTarget
    record.description = current.description
    record.helpUrl = current.helpUrl
    record.reportName = current.reportName
}

function main() {
    fs.mkdirSync(path.dirname(historyFile), { recursive: true })

    // Validate all current input before changing the history file.
    const current = readCurrentFindings()
    const previous = readPreviousHistory()
    const timestamp = today()

    const previousRecords = previous.findings.map(record => ({
        ...record,
        evidence: record.evidence || {},
        statusHistory: record.statusHistory || [],
        evidenceChanges: record.evidenceChanges || [],
        relatedFindingIds: record.relatedFindingIds || []
    }))

    const matchedPreviousIds = new Set()
    const currentRecords = []
    const unmatchedCurrent = []

    // First pass: exact identity and occurrence matching.
    for (const finding of current.findings) {
        const identity = findingIdentity(finding)

        const previousRecord = previousRecords.find(record =>
            !matchedPreviousIds.has(record.id) &&
            record.status !== 'RESOLVED' &&
            findingIdentity(record) === identity &&
            record.occurrenceIndex === finding.occurrenceIndex
        )

        if (previousRecord) {
            matchedPreviousIds.add(previousRecord.id)

            const oldSignature = evidenceSignature(previousRecord.evidence)
            const newSignature = evidenceSignature(finding.evidence)

            const status = oldSignature !== newSignature
                ? 'CHANGED'
                : 'UNCHANGED'

            updateEvidence(previousRecord, finding, timestamp)
            updateStatus(previousRecord, status, timestamp)

            currentRecords.push(previousRecord)
        } else {
            unmatchedCurrent.push(finding)
        }
    }

    // Group unmatched records by scan, rule and impact.
    const currentBuckets = new Map()
    const previousBuckets = new Map()

    for (const finding of unmatchedCurrent) {
        const bucket = candidateBucket(finding)

        if (!currentBuckets.has(bucket)) {
            currentBuckets.set(bucket, [])
        }

        currentBuckets.get(bucket).push(finding)
    }

    for (const record of previousRecords) {
        if (
            record.status === 'RESOLVED' ||
            matchedPreviousIds.has(record.id)
        ) {
            continue
        }

        const bucket = candidateBucket(record)

        if (!previousBuckets.has(bucket)) {
            previousBuckets.set(bucket, [])
        }

        previousBuckets.get(bucket).push(record)
    }

    // Second pass: conservative selector-change analysis.
    for (const [bucket, currentGroup] of currentBuckets) {
        const previousGroup = previousBuckets.get(bucket) || []

        if (previousGroup.length === 0) {
            for (const finding of currentGroup) {
                currentRecords.push(
                    createRecord(finding, 'NEW', timestamp)
                )
            }

            continue
        }

        // Automatic CHANGED classification requires one-to-one matching
        // and identical HTML + failure-summary evidence.
        if (currentGroup.length === 1 && previousGroup.length === 1) {
            const currentFinding = currentGroup[0]
            const previousFinding = previousGroup[0]

            const oldSignature = evidenceSignature(previousFinding.evidence)
            const newSignature = evidenceSignature(currentFinding.evidence)

            if (oldSignature && oldSignature === newSignature) {
                updateEvidence(previousFinding, currentFinding, timestamp)
                updateStatus(previousFinding, 'CHANGED', timestamp)

                currentRecords.push(previousFinding)
                matchedPreviousIds.add(previousFinding.id)
                continue
            }
        }

        // Ambiguous or insufficient evidence: never assume a match.
        const candidateIds = previousGroup.map(record => record.id)

        for (const finding of currentGroup) {
            currentRecords.push(
                createRecord(finding, 'UNKNOWN', timestamp, candidateIds)
            )
        }

        for (const record of previousGroup) {
            updateStatus(record, 'UNKNOWN', timestamp)
            matchedPreviousIds.add(record.id)
        }
    }

    // Unmatched previous findings are resolved only when their scan
    // was actually captured in this run.
    for (const record of previousRecords) {
        if (
            record.status === 'RESOLVED' ||
            matchedPreviousIds.has(record.id)
        ) {
            continue
        }

        const key = scanKey(record.testCase, record.browser)

        const status = current.scans.has(key)
            ? 'RESOLVED'
            : 'NOT_CAPTURED'

        updateStatus(record, status, timestamp)
    }

    const allRecords = [
        ...previousRecords,
        ...currentRecords.filter(record =>
            !previousRecords.some(previousRecord =>
                previousRecord.id === record.id
            )
        )
    ]

    const counts = Object.fromEntries(
        [...validStatuses].map(status => [
            status,
            allRecords.filter(record => record.status === status).length
        ])
    )

    const output = {
        schemaVersion: 1,
        generatedAt: timestamp,
        sourceFile: inputFile,
        scanCount: current.scans.size,
        scans: [...current.scans.values()],
        summary: counts,
        findings: allRecords
    }


    const temporaryFile =
        `${historyFile}.${process.pid}.${crypto.randomUUID()}.tmp`

    try {
        fs.writeFileSync(
            temporaryFile,
            JSON.stringify(output, null, 2),
            'utf8'
        )

        fs.renameSync(temporaryFile, historyFile)
    } catch (error) {
        if (fs.existsSync(temporaryFile)) {
            try {
                fs.unlinkSync(temporaryFile)
            } catch (cleanupError) {
                console.error(
                    'Warning: Could not remove temporary history file:',
                    cleanupError.message
                )
            }
        }

        throw error
    }


    console.log('\n========================================')
    console.log('Accessibility Finding History')
    console.log('========================================')
    console.log(`Scans captured : ${output.scanCount}`)

    for (const [status, count] of Object.entries(counts)) {
        console.log(`${status.padEnd(14)}: ${count}`)
    }

    console.log(`\nHistory saved : ${historyFile}`)
}

try {
    main()
} catch (error) {
    console.error('\nACCESSIBILITY HISTORY ERROR:')
    console.error(error.message)
    process.exitCode = 1
}