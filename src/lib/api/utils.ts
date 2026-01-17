/**
 * Shared API utilities for consistent error handling and responses
 */

import { NextResponse } from "next/server";
import { z } from "zod";

// ============================================================================
// Response Helpers
// ============================================================================

/**
 * Create a standardized JSON error response
 */
export function errorResponse(message: string, status: number = 500) {
    return NextResponse.json({ error: message }, { status });
}

/**
 * Create a standardized JSON success response
 */
export function successResponse<T extends object>(data: T, status: number = 200) {
    return NextResponse.json(data, { status });
}

/**
 * Create a standardized JSON unauthorized response
 */
export function unauthorizedResponse() {
    return errorResponse("Unauthorized", 401);
}

/**
 * Create an empty success response (204 No Content)
 */
export function noContentResponse() {
    return new NextResponse(null, { status: 204 });
}

// ============================================================================
// Error Handling
// ============================================================================

/**
 * Handle API errors consistently
 * @param error - The caught error
 * @param context - Context string for logging (e.g., "fetch episode")
 * @returns NextResponse with appropriate error message and status
 */
export function handleApiError(error: unknown, context: string): NextResponse {
    // Handle Zod validation errors
    if (error instanceof z.ZodError) {
        console.error("Validation failed:", JSON.stringify(error.errors, null, 2));
        return NextResponse.json(
            { error: "Validation failed", details: error.errors },
            { status: 400 }
        );
    }

    // Log the error
    console.error(`Failed to ${context}:`, error);

    // Extract error message
    const message = error instanceof Error ? error.message : "Unknown error";

    return errorResponse(`Failed to ${context}: ${message}`);
}

// ============================================================================
// Parameter Extraction
// ============================================================================

/**
 * Extract episode ID from route params
 */
export async function getEpisodeId(params: Promise<{ id: string }>): Promise<string> {
    const { id } = await params;
    return id;
}

/**
 * Extract multiple route params
 */
export async function getRouteParams<T extends Record<string, string>>(
    params: Promise<T>
): Promise<T> {
    return await params;
}

// ============================================================================
// Common Validations
// ============================================================================

/**
 * Create a "not found" response for a specific resource type
 */
export function notFoundResponse(resourceType: string) {
    return errorResponse(`${resourceType} not found`, 404);
}


/**
 * Create a "bad request" response
 */
export function badRequestResponse(message: string) {
    return errorResponse(message, 400);
}

/**
 * Higher-order function to wrap API route handlers with consistent error handling
 */
export async function apiHandler(handler: () => Promise<NextResponse>) {
    try {
        return await handler();
    } catch (error) {
        return handleApiError(error, "process request");
    }
}
