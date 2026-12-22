const getRequiredCredential = (name) => {
    const value = process.env[name]
    if (!value || !value.trim()) {
        throw new Error(
            `Missing required OrangeHRM administrator credential. Set ${name} in the environment or .env file before running tests that require administrator access.`
        )
    }

    return value
}

export const adminCredentials = {
    get username() {
        return getRequiredCredential('ORANGEHRM_ADMIN_USERNAME')
    },
    get password() {
        return getRequiredCredential('ORANGEHRM_ADMIN_PASSWORD')
    }
}
