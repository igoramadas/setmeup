// SetMeUp: infisical.ts

import {InfisicalOptions} from "./types"
import {normalizePrefix, parseEnvValue} from "./utils"

/** Infisical secret as returned by the API. */
export interface InfisicalSecret {
    secretKey: string
    secretValue: string
}

/** Resolved Infisical connection settings. */
export interface InfisicalConnection {
    clientId: string
    clientSecret: string
    projectId: string
    environment: string
    secretPath: string
    siteUrl: string
    /** Optional secret keys prefix, always ending with an underscore. */
    prefix: string
}

/** Timeout for each request to the Infisical API, in milliseconds. */
const requestTimeout = 10000

/**
 * Resolve the Infisical connection from the passed options, falling back to the SMU_INFISICAL_* environment variables.
 * @param options Infisical options.
 * @returns Connection settings, or null if no client ID was set.
 */
export function getInfisicalConnection(options?: InfisicalOptions): InfisicalConnection {
    const env = process.env
    const clientId = options?.clientId || env.SMU_INFISICAL_CLIENT_ID
    if (!clientId) return null

    const connection = {
        clientId: clientId,
        clientSecret: options?.clientSecret || env.SMU_INFISICAL_CLIENT_SECRET,
        projectId: options?.projectId || env.SMU_INFISICAL_PROJECT_ID,
        environment: options?.environment || env.SMU_INFISICAL_ENVIRONMENT || "prod",
        secretPath: options?.secretPath || env.SMU_INFISICAL_SECRET_PATH || "/",
        siteUrl: options?.siteUrl || env.SMU_INFISICAL_SITE_URL || "https://app.infisical.com",
        prefix: normalizePrefix(options?.prefix)
    }
    if (!connection.clientSecret || !connection.projectId) {
        throw new Error("Infisical clientSecret and projectId are required when the clientId is set")
    }

    // Credentials and settings must not be sent in cleartext, except to a local Infisical instance.
    const siteUrl = new URL(connection.siteUrl)
    if (siteUrl.protocol != "https:" && !["localhost", "127.0.0.1", "[::1]"].includes(siteUrl.hostname)) {
        throw new Error(`Infisical siteUrl must use HTTPS: ${connection.siteUrl}`)
    }

    return connection
}

/**
 * Log in to Infisical using Universal Auth.
 * @param connection Infisical connection settings.
 * @returns The access token.
 */
export async function infisicalLogin(connection: InfisicalConnection): Promise<string> {
    const login = await fetch(new URL("/api/v1/auth/universal-auth/login", connection.siteUrl), {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({clientId: connection.clientId, clientSecret: connection.clientSecret}),
        signal: AbortSignal.timeout(requestTimeout)
    })
    if (!login.ok) {
        throw new Error(`Infisical login failed: ${login.status} ${await login.text()}`)
    }

    return (await login.json()).accessToken
}

/**
 * Call the Infisical API.
 * @param connection Infisical connection settings.
 * @param accessToken Access token returned by [[infisicalLogin]].
 * @param method HTTP method.
 * @param urlPath API path, including the query string.
 * @param body Optional JSON body.
 * @returns The parsed JSON response.
 */
export async function infisicalRequest(connection: InfisicalConnection, accessToken: string, method: string, urlPath: string, body?: any): Promise<any> {
    const response = await fetch(new URL(urlPath, connection.siteUrl), {
        method: method,
        headers: {Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json"},
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(requestTimeout)
    })
    if (!response.ok) {
        throw new Error(`Infisical ${method} ${new URL(urlPath, connection.siteUrl).pathname} failed: ${response.status} ${await response.text()}`)
    }

    return response.json()
}

/**
 * Get the secrets of the connection path, including imported ones, with references expanded.
 * Secrets are mapped by their settings key, with the connection prefix removed, so "SMU_app_url" and "app_url" both map to "app_url".
 * Prefixed secrets win over unprefixed ones, then secrets defined in the path itself win over imported ones.
 * @param connection Infisical connection settings.
 * @param accessToken Access token returned by [[infisicalLogin]].
 * @returns Map of settings keys and their matching secrets.
 */
export async function getInfisicalSecrets(connection: InfisicalConnection, accessToken: string): Promise<Map<string, InfisicalSecret>> {
    const query = new URLSearchParams({
        projectId: connection.projectId,
        environment: connection.environment,
        secretPath: connection.secretPath,
        expandSecretReferences: "true",
        includeImports: "true"
    })
    const response = await infisicalRequest(connection, accessToken, "GET", `/api/v4/secrets?${query}`)
    const imported: InfisicalSecret[] = (response.imports || []).flatMap((item) => item.secrets || [])
    const secrets: InfisicalSecret[] = [...imported, ...(response.secrets || [])]
    const isPrefixed = (secret: InfisicalSecret) => secret.secretKey.startsWith(connection.prefix)

    // Later entries win, so the prefixed secrets go last.
    // Delete before setting so updated keys move to the end and keep their precedence when lowercased.
    const sorted = [...secrets.filter((secret) => !isPrefixed(secret)), ...secrets.filter(isPrefixed)]
    const result = new Map<string, InfisicalSecret>()
    for (let secret of sorted) {
        const key = isPrefixed(secret) ? secret.secretKey.substring(connection.prefix.length) : secret.secretKey
        result.delete(key)
        result.set(key, secret)
    }

    return result
}

/**
 * Parse an Infisical secret value like an environment variable, but also parsing JSON arrays.
 * @param value The secret value.
 */
export const parseInfisicalValue = (value: string): any => {
    if (value.startsWith("[") && value.endsWith("]")) {
        try {
            return JSON.parse(value)
        } catch (ex) {
            // Not a JSON array, so handle it as a regular value.
        }
    }

    return parseEnvValue(value)
}
