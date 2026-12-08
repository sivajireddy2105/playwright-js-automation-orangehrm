import { expect } from "@playwright/test"

export class LoginPage {

    // This page object represents the OrangeHRM login screen and centralizes all auth-related selectors.
    constructor(page) {
        this.page = page

        // Login form selectors used for the sign-in flow.
        this.usernameInput = page.getByRole('textbox', { name: 'Username' })
        this.passwordInput = page.getByRole('textbox', { name: 'Password' })
        this.loginButton = page.getByRole('button', { name: ' Login ' })
        this.invalidCredentialsError = page.getByText('Invalid credentials', { exact: true })
    }

    // Fill the username and password and submit the form to authenticate the user.
    async login(username, password) {

        await expect(this.usernameInput).toBeVisible()

        await this.usernameInput.fill(username)
        await this.passwordInput.fill(password)

        await this.loginButton.click()

        try {
            await expect(this.page).toHaveURL(
                /dashboard\/index/,
                { timeout: 15000 }
            )
        } catch (error) {
            const currentUrl = this.page.isClosed()
                ? 'Page closed'
                : this.page.url()

            const loginError = this.page.isClosed()
                ? 'Page closed'
                : await this.invalidCredentialsError
                    .allTextContents()
                    .catch(() => [])

            console.error('\n========== LOGIN FAILURE ==========')
            console.error('Username:', username)
            console.error('Current URL:', currentUrl)
            console.error('Login error:', loginError)
            console.error('====================================\n')

            throw error
        }
    }
}