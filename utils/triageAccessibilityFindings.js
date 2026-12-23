const fs = require('fs')
const path = require('path')

const outputDir = 'reports/accessibility'
const inputFile = path.join(outputDir, 'accessibility-findings.json')
const jsonOutput = path.join(outputDir, 'accessibility-triage.json')
const markdownOutput = path.join(outputDir, 'accessibility-triage.md')

const impactRank = {
    critical: 0,
    serious: 1,
    moderate: 2,
    minor: 3,
    unknown: 4
}

const highPriorityImpacts = new Set([
    'critical',
    'serious',
    'unknown'
])

function readFindings() {
    if (!fs.existsSync(inputFile)) {
        throw new Error(`Accessibility findings file not found: ${inputFile}`)
    }

    const data = JSON.parse(fs.readFileSync(inputFile, 'utf8'))

    if (!Array.isArray(data.scans)) {
        throw new Error('Invalid findings file: scans must be an array')
    }

    return data
}

function normalizeImpact(impact) {
    const value = String(impact || 'unknown').toLowerCase()

    return Object.prototype.hasOwnProperty.call(impactRank, value)
        ? value
        : 'unknown'
}

function normalizeTarget(target) {
    const targets = Array.isArray(target) ? target : [target]

    return targets
        .map(value => String(value || '').replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .join(' >> ')
}

function escapeMarkdown(value) {
    return String(value ?? '')
        .replace(/\|/g, '\\|')
        .replace(/\r?\n/g, ' ')
}

function inlineCode(value) {
    const text = String(value ?? '')
    const safeText = text.replace(/`/g, '\\`')

    return `\`${safeText}\``
}

function listItems(values, formatter = value => value) {
    if (!values || values.length === 0) {
        return '- None recorded'
    }

    return values.map(value => `- ${formatter(value)}`).join('\n')
}

function buildGroups(scans) {
    const groups = new Map()

    for (const scan of scans) {
        for (const violation of scan.violations || []) {
            const impact = normalizeImpact(violation.impact)
            const ruleId = violation.id || 'unknown-rule'

            // Group matching rule/impact pairs across pages and browsers.
            const key = JSON.stringify([ruleId, impact])

            if (!groups.has(key)) {
                groups.set(key, {
                    ruleId,
                    impact,
                    description: violation.description || '',
                    help: violation.help || '',
                    helpUrl: violation.helpUrl || '',
                    occurrenceCount: 0,
                    scans: new Set(),
                    pages: new Set(),
                    browsers: new Set(),
                    reports: new Set(),
                    representativeTargets: new Set()
                })
            }

            const group = groups.get(key)
            const scanKey =
                `${scan.testCase || 'Unknown'} | ${scan.browser || 'Unknown'}`

            group.scans.add(scanKey)
            group.pages.add(scan.testCase || 'Unknown')
            group.browsers.add(scan.browser || 'Unknown')

            if (scan.reportName) {
                group.reports.add(scan.reportName)
            }

            const elements = violation.affectedElements || []

            // Preserve one occurrence when element details are unavailable.
            group.occurrenceCount += Math.max(elements.length, 1)

            for (const element of elements) {
                const target = normalizeTarget(element.target)

                if (target && group.representativeTargets.size < 3) {
                    group.representativeTargets.add(target)
                }
            }
        }
    }

    return [...groups.values()]
        .map(group => ({
            ...group,
            scanCount: group.scans.size,
            scans: [...group.scans].sort(),
            pages: [...group.pages].sort(),
            browsers: [...group.browsers].sort(),
            reports: [...group.reports].sort(),
            representativeTargets: [...group.representativeTargets]
        }))
        .sort((a, b) =>
            (impactRank[a.impact] ?? 4) - (impactRank[b.impact] ?? 4) ||
            b.occurrenceCount - a.occurrenceCount ||
            a.ruleId.localeCompare(b.ruleId)
        )
}

function formatFindingCard(group, index) {
    const sections = [
        `### ${index + 1}. ${inlineCode(group.ruleId)} — ${group.impact.toUpperCase()}`,
        '',
        `**Occurrences:** ${group.occurrenceCount}  `,
        `**Scans affected:** ${group.scanCount}`,
        '',
        '**Description**',
        '',
        group.description
            ? escapeMarkdown(group.description)
            : 'No description recorded.',
        '',
        '**Where it occurs**',
        '',
        `**Pages / test cases (${group.pages.length})**`,
        '',
        listItems(group.pages, escapeMarkdown),
        '',
        `**Browsers (${group.browsers.length})**`,
        '',
        listItems(group.browsers, escapeMarkdown),
        '',
        '**Representative elements**',
        '',
        group.representativeTargets.length
            ? listItems(group.representativeTargets, inlineCode)
            : '- No representative selectors recorded.',
        '',
        '**Recommended review**',
        '',
        group.help
            ? escapeMarkdown(group.help)
            : 'Review the rule description and affected elements to determine the appropriate remediation.',
        ''
    ]

    if (group.helpUrl) {
        sections.push(
            `**Rule documentation:** [Open guidance](${group.helpUrl})`,
            ''
        )
    }

    if (group.reports.length) {
        sections.push(
            '**Detailed HTML reports**',
            '',
            listItems(group.reports, inlineCode),
            ''
        )
    }

    sections.push('---', '')

    return sections.join('\n')
}

function formatFindingSection(title, description, groups) {
    const sections = [
        `## ${title}`,
        '',
        description,
        ''
    ]

    if (!groups.length) {
        sections.push('No findings in this section.', '')
        return sections.join('\n')
    }

    groups.forEach((group, index) => {
        sections.push(formatFindingCard(group, index))
    })

    return sections.join('\n')
}

function main() {
    fs.mkdirSync(outputDir, { recursive: true })

    const data = readFindings()
    const groups = buildGroups(data.scans)

    const highPriority = groups.filter(group =>
        highPriorityImpacts.has(group.impact)
    )

    const lowerPriority = groups.filter(group =>
        !highPriorityImpacts.has(group.impact)
    )

    const totalOccurrences = groups.reduce(
        (total, group) => total + group.occurrenceCount,
        0
    )

    const report = {
        generatedAt: new Date().toISOString(),
        scanCount: data.scans.length,
        groupCount: groups.length,
        totalGroupedOccurrences: totalOccurrences,
        highPriorityGroupCount: highPriority.length,
        lowerPriorityGroupCount: lowerPriority.length,
        groups
    }

    fs.writeFileSync(jsonOutput, JSON.stringify(report, null, 2))

    const markdown = [
        '# Accessibility Triage Report',
        '',
        `> Generated: ${report.generatedAt}`,
        '',
        '## Executive summary',
        '',
        '| Metric | Result |',
        '|---|---:|',
        `| Scans reviewed | ${report.scanCount} |`,
        `| Grouped rule/impact findings | ${report.groupCount} |`,
        `| Grouped scan/element occurrences | ${report.totalGroupedOccurrences} |`,
        `| Critical, serious or unclassified groups | ${highPriority.length} |`,
        `| Moderate or minor groups | ${lowerPriority.length} |`,
        '',
        '> **How to interpret these numbers:** A group represents a rule/impact combination across scans. Occurrences are aggregated scan/element counts, not confirmed root-cause defects. Grouping does not mean every occurrence has the same underlying cause.',
        '',
        formatFindingSection(
            'Priority 1 — Critical and serious findings',
            'Investigate critical and serious issues first. Confirm their user impact and identify the appropriate remediation.',
            highPriority.filter(group =>
                group.impact === 'critical' || group.impact === 'serious'
            )
        ),
        formatFindingSection(
            'Priority 2 — Unclassified findings',
            'These findings have no recognized impact classification. Review them manually before deciding their priority.',
            highPriority.filter(group => group.impact === 'unknown')
        ),
        formatFindingSection(
            'Priority 3 — Moderate and minor findings',
            'Keep these findings visible for planned remediation and regression follow-up.',
            lowerPriority
        ),
        '## Review checklist',
        '',
        '- [ ] Confirm the affected page and browser.',
        '- [ ] Inspect representative selectors in the relevant detailed HTML report.',
        '- [ ] Check whether the grouped occurrences share the same root cause.',
        '- [ ] Record confirmed defects and remediation owners in the team defect tracker.',
        '- [ ] Re-run the scans after remediation and review the baseline comparison.',
        '',
        '## Report notes',
        '',
        '- Detailed HTML reports remain the source for full scan evidence.',
        '- Representative selectors are examples, not a complete list of affected elements.',
        '- Incomplete axe checks require separate review; they are not included as confirmed violations in this triage grouping.',
        '- Baseline validation is a separate process from this report.',
        ''
    ].join('\n')

    fs.writeFileSync(markdownOutput, markdown)

    console.log(`Grouped findings: ${groups.length}`)
    console.log(`Grouped occurrences: ${totalOccurrences}`)
    console.log(`High-priority/unclassified groups: ${highPriority.length}`)
    console.log(`Lower-priority groups: ${lowerPriority.length}`)
    console.log(`Generated: ${jsonOutput}`)
    console.log(`Generated: ${markdownOutput}`)
}

try {
    main()
} catch (error) {
    console.error('Accessibility triage could not complete:', error.message)
    process.exitCode = 1
}