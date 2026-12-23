import { expect } from '@playwright/test'

export class RecruitmentPage {

    constructor(page) {

        this.page = page

        // Recruitment page
        this.topBarHeader = page.locator(
            'span.oxd-topbar-header-breadcrumb'
        )

        this.vacanciesLink = page.getByRole('link', {
            name: /Vacancies/i,
            exact: true
        })

        // Vacancies page
        this.addVacancyButton = page.getByRole('button', {
            name: /Add/i
        })

        this.vacancyRows = page.locator(
            '.oxd-table-body .oxd-table-card'
        )

        // Add / Edit vacancy page
        this.vacancyHeading = page.getByRole('heading', {
            name: /Add Vacancy|Edit Vacancy/i,
            exact: true
        })

        this.vacancyNameInput = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Vacancy Name' })
            .locator('input')

        this.jobTitleDropdown = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Job Title' })
            .locator('.oxd-select-text')

        this.descriptionInput = page.getByPlaceholder(
            'Type description here'
        )

        this.hiringManagerInput = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Hiring Manager' })
            .locator('input')

        this.numberOfPositionsInput = page
            .locator('.oxd-input-group')
            .filter({ hasText: 'Number of Positions' })
            .locator('input')

        this.saveButton = page.getByRole('button', {
            name: /Save/i,
            exact: true
        })

        this.confirmDeleteButton = page.getByRole('button', {
            name: 'Yes, Delete'
        })
    }


    async verifyRecruitmentPage() {

        await expect(this.topBarHeader).toHaveText('Recruitment')
    }


    async navigateToVacncies() {

        await this.vacanciesLink.click()

        await expect(this.page).toHaveURL(
            /recruitment\/viewJobVacancy/
        )

        await expect(this.addVacancyButton).toBeVisible()
    }


    async openAddVacancyPage() {

        await this.addVacancyButton.click()

        await expect(this.vacancyHeading).toHaveText(
            'Add Vacancy'
        )
    }


    async addVacancy({
        vacancyName,
        jobTitle,
        description,
        hiringManager,
        numberOfPositions
    }) {

        await this.vacancyNameInput.fill(vacancyName)

        await this.jobTitleDropdown.click()

        await this.page.getByRole('option', {
            name: jobTitle,
            exact: true
        }).click()

        await this.descriptionInput.fill(description)

        await this.hiringManagerInput.fill(hiringManager)

        const hiringManagerSuggestion = this.page.getByRole('option', {
            name: hiringManager,
            exact: true
        })

        await expect(hiringManagerSuggestion).toBeVisible()

        await hiringManagerSuggestion.click()

        await this.numberOfPositionsInput.fill(
            numberOfPositions.toString()
        )

        await this.saveButton.click()

        // Confirm that Save completed the transition.
        await expect(this.page).toHaveURL(
            /recruitment\/addJobVacancy\/\d+/,
            { timeout: 30000 }
        )

        await expect(this.vacancyHeading).toHaveText(
            'Edit Vacancy',
            { timeout: 15000 }
        )

        await expect(this.vacancyNameInput).toHaveValue(
            vacancyName
        )
    }


    async verifyVacancyDetails({
        vacancyName,
        jobTitle,
        description,
        hiringManager,
        numberOfPositions
    }) {

        await expect(this.vacancyNameInput).toHaveValue(
            vacancyName
        )

        await expect(this.jobTitleDropdown).toHaveText(
            jobTitle
        )

        await expect(this.descriptionInput).toHaveValue(
            description
        )

        await expect(this.hiringManagerInput).toHaveValue(
            hiringManager
        )

        await expect(this.numberOfPositionsInput).toHaveValue(
            numberOfPositions.toString()
        )
    }


    async navigateBackToVacancies() {

        await this.vacanciesLink.click()

        await expect(this.page).toHaveURL(
            /recruitment\/viewJobVacancy/
        )
    }


    async verifyVacancyInList(vacancyName, hiringManager) {

        const vacancyRow = this.vacancyRows.filter({
            hasText: vacancyName
        })

        await expect(vacancyRow).toHaveCount(1)

        await expect(vacancyRow).toBeVisible()

        await expect(vacancyRow).toContainText(vacancyName)

        await expect(vacancyRow).toContainText(hiringManager)

        return vacancyRow
    }


    // Delete a vacancy by its unique name, if it exists.
    async deleteVacancyIfExists(vacancyName) {

        await this.navigateToVacncies()

        const vacancyRow = this.vacancyRows.filter({
            hasText: vacancyName
        })

        // Wait for the search/list results to render before
        // deciding that the vacancy does not exist.
        try {
            await expect(vacancyRow).toHaveCount(1, {
                timeout: 10000
            })
        } catch (error) {

            const rowCount = await vacancyRow.count()

            if (rowCount === 0) {
                console.log(
                    `TC05 cleanup: vacancy "${vacancyName}" was not found`
                )

                return false
            }

            throw error
        }

        const deleteButton = vacancyRow.locator(
            'button:has(i.bi-trash)'
        )

        await expect(deleteButton).toBeVisible()

        await deleteButton.click()

        await expect(this.confirmDeleteButton).toBeVisible({
            timeout: 30000
        })

        await this.confirmDeleteButton.click()

        await expect(vacancyRow).toHaveCount(0, {
            timeout: 30000
        })

        console.log(
            `TC05 cleanup: vacancy "${vacancyName}" deleted`
        )

        return true
    }
}