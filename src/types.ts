// SetMeUp: types.ts

/**
 * Encryption options used by encrypt() and decrypt().
 */
export interface CryptoOptions {
    /** Cipher used by legacy "enc-" values, default is "aes256". New "enc2-" values always use AES-256-GCM. */
    cipher?: string
    /** Encryption key, default is derived from the current machine ID. */
    key?: string
    /** IV used by legacy "enc-" values, default is "8407198407191984". New "enc2-" values use a random IV per value. */
    iv?: string
}

/**
 * Represents loading from JSON options, used on load().
 */
export interface LoadOptions {
    /** Overwrite current settings with loaded ones? */
    overwrite?: boolean
    /** Root key of settings to be loaded. */
    rootKey?: string
    /** Decryption options in case file is encrypted. */
    crypto?: CryptoOptions | boolean
    /** Delete file after load, useful when running on shared / unsecure environments. */
    destroy?: boolean
}

/**
 * Represents loading from environment options, used on loadFromEnv().
 */
export interface LoadEnvOptions {
    /** Overwrite current settings with loaded ones? */
    overwrite?: boolean
    /** Force environment variables to settings in lowercase? */
    lowercase?: boolean
}

/**
 * Represents a loaded file, used on files.
 */
export interface LoadedFile {
    /** Full path of the loaded settings file. */
    filename: string
    /** True if file is being watched for updates (see watch()). */
    watching: boolean
    /** Options used to load the file, reused when reloading it via watch(). */
    options?: LoadOptions
}

/**
 * Infisical connection and load options, used on loadFromInfisical() and saveToInfisical().
 * Connection values default to their matching SMU_INFISICAL_* environment variables.
 */
export interface InfisicalOptions {
    /** Universal Auth machine identity client ID, default is $SMU_INFISICAL_CLIENT_ID. */
    clientId?: string
    /** Universal Auth machine identity client secret, default is $SMU_INFISICAL_CLIENT_SECRET. */
    clientSecret?: string
    /** Infisical project ID, default is $SMU_INFISICAL_PROJECT_ID. */
    projectId?: string
    /** Environment slug, default is $SMU_INFISICAL_ENVIRONMENT or "prod". */
    environment?: string
    /** Secret path (folder), default is $SMU_INFISICAL_SECRET_PATH or "/". */
    secretPath?: string
    /** Infisical URL, default is $SMU_INFISICAL_SITE_URL or "https://app.infisical.com". */
    siteUrl?: string
    /** Optional secret keys prefix, same as on loadFromEnv(), default is "SMU_". So "SMU_app_url" and "app_url" both map to settings.app.url. */
    prefix?: string
    /** Overwrite current settings with loaded ones? Used on load only. */
    overwrite?: boolean
    /** Force secret keys to settings in lowercase? Used on load only. */
    lowercase?: boolean
}
