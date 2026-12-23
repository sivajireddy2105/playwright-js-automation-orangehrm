<?php

declare(strict_types=1);

require '/var/www/html/src/vendor/autoload.php';

use Symfony\Component\Yaml\Yaml;

$requiredVariables = [
    'CI_DB_ROOT_PASSWORD',
    'CI_DB_APP_PASSWORD',
    'ORANGEHRM_ADMIN_USERNAME',
    'ORANGEHRM_ADMIN_PASSWORD',
    'ORANGEHRM_BASE_URL',
];

$environment = [];

foreach ($requiredVariables as $name) {
    $value = getenv($name);

    if ($value === false || trim($value) === '') {
        fwrite(STDERR, "Missing required environment variable: {$name}\n");
        exit(1);
    }

    $environment[$name] = $value;
}

$configPath = '/var/www/html/installer/cli_install_config.yaml';

$config = [
    'database' => [
        'hostName' => 'db',
        'hostPort' => 3306,
        'databaseName' => 'orangehrm',
        'privilegedDatabaseUser' => 'root',
        'privilegedDatabasePassword' => $environment['CI_DB_ROOT_PASSWORD'],
        'useSameDbUserForOrangeHRM' => 'n',
        'orangehrmDatabaseUser' => 'orangehrm_app',
        'orangehrmDatabasePassword' => $environment['CI_DB_APP_PASSWORD'],
        'isExistingDatabase' => 'n',
        'enableDataEncryption' => 'y',
    ],
    'organization' => [
        'name' => 'OrangeHRM CI',
        'country' => 'IN',
    ],
    'instance' => [
        'baseUrl' => $environment['ORANGEHRM_BASE_URL'],
    ],
    'admin' => [
        'adminUserName' => $environment['ORANGEHRM_ADMIN_USERNAME'],
        'adminPassword' => $environment['ORANGEHRM_ADMIN_PASSWORD'],
        'adminEmployeeFirstName' => 'QA',
        'adminEmployeeLastName' => 'Automation',
        'workEmail' => 'ci@example.invalid',
        'contactNumber' => null,
        'registrationConsent' => false,
    ],
    'license' => [
        'agree' => 'y',
    ],
];

$exitCode = 0;

try {
    $yaml = Yaml::dump($config, 6, 2);

    if (file_put_contents($configPath, $yaml, LOCK_EX) === false) {
        throw new RuntimeException('Could not create installer configuration.');
    }

    chmod($configPath, 0600);

    echo "CI installer configuration generated.\n";

    passthru(
        'php /var/www/html/installer/cli_install.php',
        $installerExitCode
    );

    if ($installerExitCode !== 0) {
        throw new RuntimeException(
            "OrangeHRM installer exited with status {$installerExitCode}."
        );
    }

    echo "OrangeHRM installer process completed.\n";
} catch (Throwable $exception) {
    fwrite(STDERR, $exception->getMessage() . "\n");
    $exitCode = 1;
} finally {
    if (file_exists($configPath)) {
        if (!unlink($configPath)) {
            fwrite(STDERR, "WARNING: Could not remove installer configuration.\n");
            $exitCode = 1;
        } else {
            echo "Installer configuration cleanup completed.\n";
        }
    }
}

exit($exitCode);