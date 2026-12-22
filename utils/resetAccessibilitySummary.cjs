'use strict'

const fs = require('node:fs')
const path = require('node:path')
require('dotenv/config')

function resetAccessibilitySummary() {
    if (!process.env.ORANGEHRM_BASE_URL?.trim()) {
        throw new Error(
            'Missing required OrangeHRM base URL. Set ORANGEHRM_BASE_URL in the environment or .env file before running Playwright tests.'
        )
    }

    const summaryDirectory = path.join(
        process.cwd(),
        'reports',
        'accessibility'
    )

    fs.mkdirSync(summaryDirectory, { recursive: true })

    for (const fileName of [
        'accessibility-summary.json',
        'accessibility-findings.json'
    ]) {
        const filePath = path.join(summaryDirectory, fileName)

        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath)
        }
    }
}

if (require.main === module) {
    resetAccessibilitySummary()
}

module.exports = resetAccessibilitySummary
