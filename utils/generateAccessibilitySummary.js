const fs = require('fs')
const path = require('path')

const reportDirectory = path.join('reports', 'accessibility')
const expectedScans = Number(process.env.ACCESSIBILITY_SUMMARY_EXPECTED_SCANS || 15)

function readJson(fileName) {
    const filePath = path.join(reportDirectory, fileName)
    if (!fs.existsSync(filePath)) return null
    try { return JSON.parse(fs.readFileSync(filePath, 'utf8')) }
    catch (error) { throw new Error(`Unable to read ${fileName}: ${error.message}`) }
}

function valueOrNA(value) { return Number.isFinite(value) ? value : 'N/A' }

function main() {
    const scanSummary = readJson('accessibility-summary.json')
    const validation = readJson('accessibility-validation.json')
    const history = readJson('ci-accessibility-finding-history.json')
    const triage = readJson('accessibility-triage.json')
    const capturedScans = Number(scanSummary?.totalScans ?? history?.scanCount ?? 0)
    const scanCoverageOk = capturedScans === expectedScans
    const counts = history?.summary || {}
    const warnings = []
    if (!scanSummary) warnings.push('Accessibility scan summary is missing.')
    if (!validation) warnings.push('Baseline validation JSON is missing.')
    if (!history) warnings.push('Finding history JSON is missing.')
    if (!scanCoverageOk) warnings.push(`Expected ${expectedScans} scans but captured ${capturedScans}.`)
    for (const status of ['NEW', 'CHANGED', 'UNKNOWN', 'NOT_CAPTURED']) {
        if (Number(counts[status] || 0) > 0) warnings.push(`${counts[status]} ${status} historical findings.`)
    }
    if (validation?.regressionDetected) warnings.push('Baseline comparison detected differences; this is informational.')

    const lines = [
        '## Accessibility execution summary',
        '',
        `**Scan coverage:** ${capturedScans} / ${expectedScans} ${scanCoverageOk ? '— complete' : '— incomplete'}`,
        '',
        '| Metric | Result |',
        '|---|---:|',
        `| Violations detected in scans | ${valueOrNA(scanSummary?.totalViolations)} |`,
        `| Axe passes | ${valueOrNA(scanSummary?.totalPasses)} |`,
        `| Incomplete axe checks | ${valueOrNA(scanSummary?.totalIncomplete)} |`,
        `| Baseline unchanged occurrences | ${valueOrNA(validation?.unchangedOccurrences)} |`,
        `| Baseline new occurrences | ${valueOrNA(validation?.newOccurrences)} |`,
        `| Baseline resolved occurrences | ${valueOrNA(validation?.resolvedOccurrences)} |`,
        `| History NEW | ${valueOrNA(counts.NEW)} |`,
        `| History UNCHANGED | ${valueOrNA(counts.UNCHANGED)} |`,
        `| History CHANGED | ${valueOrNA(counts.CHANGED)} |`,
        `| History UNKNOWN | ${valueOrNA(counts.UNKNOWN)} |`,
        `| History RESOLVED | ${valueOrNA(counts.RESOLVED)} |`,
        `| History NOT_CAPTURED | ${valueOrNA(counts.NOT_CAPTURED)} |`,
        `| Triage rule groups | ${valueOrNA(triage?.ruleGroupCount)} |`,
        '',
        '**Interpretation:** Baseline differences and accessibility finding statuses are informational. They do not fail CI. Functional Playwright failures remain blocking.',
        ''
    ]
    if (warnings.length) {
        lines.push('### Items requiring attention', '')
        for (const warning of warnings) lines.push(`- ${warning}`)
    } else {
        lines.push('**No accessibility reporting or coverage warnings detected.**')
    }
    lines.push('', 'Detailed JSON and HTML reports remain available in the `accessibility-reports` workflow artifact.')
    const markdown = lines.join('\n') + '\n'
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown)
    else console.log(markdown)
    fs.mkdirSync(reportDirectory, { recursive: true })
    fs.writeFileSync(path.join(reportDirectory, 'accessibility-execution-summary.md'), markdown)
    console.log('Accessibility execution summary generated.')
}

try { main() }
catch (error) { console.error(`Accessibility summary generation failed: ${error.message}`); process.exitCode = 1 }
