import { expect } from '@playwright/test'

export class LoginPage {

    constructor(page) {
        this.page = page

        this.usernameInput = page.getByRole('textbox', {
            name: 'Username'
        })

        this.passwordInput = page.getByRole('textbox', {
            name: 'Password'
        })

        this.loginButton = page.getByRole('button', {
            name: ' Login '
        })

        this.authenticatedUserMenu = page.locator(
            'i.oxd-userdropdown-icon'
        )

        this.invalidCredentialsError = page.getByText(
            'Invalid credentials',
            { exact: true }
        )
    }

    // Submit credentials and wait for either authentication
    // success or an invalid-credentials response.
    async login(username, password, expectedPath = '/dashboard/index') {

        await expect(this.usernameInput).toBeVisible()

        await this.usernameInput.fill(username)
        await this.passwordInput.fill(password)

        const loginOrigin = new URL(this.page.url()).origin

        // Submit credentials exactly once.
        await this.loginButton.click()

        // Wait for successful authentication or invalid credentials.
        await expect.poll(
            async () => {

                const invalidCredentials =
                    await this.invalidCredentialsError.isVisible()

                if (invalidCredentials) {
                    return 'invalid'
                }

                const currentUrl = new URL(this.page.url())

                const authenticatedUserMenuVisible =
                    await this.authenticatedUserMenu.isVisible()

                if (
                    currentUrl.origin === loginOrigin &&
                    currentUrl.pathname.endsWith(expectedPath) &&
                    authenticatedUserMenuVisible
                ) {
                    return 'authenticated'
                }

                return 'pending'
            },
            {
                timeout: 20000,
                intervals: [250, 500, 1000]
            }
        ).toBe('authenticated')
    }

    async loginWithInvalidCredentials(username, password) {

        await expect(this.usernameInput).toBeVisible()

        await this.usernameInput.fill(username)
        await this.passwordInput.fill(password)

        await this.loginButton.click()

        await expect(this.invalidCredentialsError).toBeVisible({
            timeout: 15000
        })

        await expect(this.authenticatedUserMenu).toBeHidden()
    }
}