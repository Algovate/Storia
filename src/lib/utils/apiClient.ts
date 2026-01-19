/**
 * API Client Utilities
 * Shared utilities for making API calls with consistent error handling
 */

/**
 * Result of an API call
 */
export interface ApiResult<T = unknown> {
    success: boolean;
    data?: T;
    error?: string;
    status: number; // Always present - HTTP status code from response
}

/**
 * Options for API calls
 */
export interface ApiCallOptions {
    method?: "GET" | "POST" | "PATCH" | "DELETE" | "PUT";
    headers?: Record<string, string>;
    body?: unknown;
    signal?: AbortSignal;
}

/**
 * Make an API call with consistent error handling
 * 
 * @param url - API endpoint URL
 * @param options - Request options
 * @returns Result object with success status, data, and error information
 */
export async function apiCall<T = unknown>(
    url: string,
    options: ApiCallOptions = {}
): Promise<ApiResult<T>> {
    const {
        method = "GET",
        headers = {},
        body,
        signal,
    } = options;

    try {
        const response = await fetch(url, {
            method,
            headers: {
                "Content-Type": "application/json",
                ...headers,
            },
            body: body ? JSON.stringify(body) : undefined,
            signal,
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            return {
                success: false,
                error: data.error || `HTTP ${response.status}: ${response.statusText}`,
                status: response.status,
            };
        }

        return {
            success: true,
            data: data as T,
            status: response.status,
        };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        
        // Handle abort signal
        if (error instanceof Error && error.name === "AbortError") {
            return {
                success: false,
                error: "Request cancelled",
                status: 0, // No HTTP status for aborted requests
            };
        }

        return {
            success: false,
            error: errorMessage,
            status: 0, // No HTTP status for network errors
        };
    }
}

/**
 * Make a PATCH request to update a resource
 */
export async function apiPatch<T = unknown>(
    url: string,
    body: unknown
): Promise<ApiResult<T>> {
    return apiCall<T>(url, {
        method: "PATCH",
        body,
    });
}

/**
 * Make a POST request
 */
export async function apiPost<T = unknown>(
    url: string,
    body: unknown,
    options?: Omit<ApiCallOptions, "method" | "body">
): Promise<ApiResult<T>> {
    return apiCall<T>(url, {
        method: "POST",
        body,
        ...options,
    });
}

/**
 * Make a PUT request to update a resource
 */
export async function apiPut<T = unknown>(
    url: string,
    body: unknown,
    options?: Omit<ApiCallOptions, "method" | "body">
): Promise<ApiResult<T>> {
    return apiCall<T>(url, {
        method: "PUT",
        body,
        ...options,
    });
}

/**
 * Make a DELETE request
 */
export async function apiDelete<T = unknown>(
    url: string
): Promise<ApiResult<T>> {
    return apiCall<T>(url, {
        method: "DELETE",
    });
}

/**
 * Make a GET request
 */
export async function apiGet<T = unknown>(
    url: string,
    options?: Omit<ApiCallOptions, "method" | "body">
): Promise<ApiResult<T>> {
    return apiCall<T>(url, {
        method: "GET",
        ...options,
    });
}
