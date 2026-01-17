/**
 * Unified logging utility for CLI commands
 * Supports verbose/debug modes and structured output
 */

let verboseMode = false;
let debugMode = false;

export function setVerboseMode(enabled: boolean) {
    verboseMode = enabled;
}

export function setDebugMode(enabled: boolean) {
    debugMode = enabled;
    if (debugMode) verboseMode = true; // Debug implies verbose
}

export function isVerbose(): boolean {
    return verboseMode;
}

export function isDebug(): boolean {
    return debugMode;
}

/**
 * Standard info log (always shown)
 */
export function info(message: string, ...args: unknown[]) {
    console.log(message, ...args);
}

/**
 * Success message (always shown)
 */
export function success(message: string, ...args: unknown[]) {
    console.log(`\x1b[32m✓\x1b[0m ${message}`, ...args);
}

/**
 * Warning message (always shown)
 */
export function warn(message: string, ...args: unknown[]) {
    console.warn(`\x1b[33m⚠\x1b[0m ${message}`, ...args);
}

/**
 * Error message (always shown)
 */
export function error(message: string, ...args: unknown[]) {
    console.error(`\x1b[31m✗\x1b[0m ${message}`, ...args);
}

/**
 * Verbose log (only shown in verbose mode)
 */
export function verbose(message: string, ...args: unknown[]) {
    if (verboseMode || debugMode) {
        console.log(`\x1b[2m[VERBOSE]\x1b[0m ${message}`, ...args);
    }
}

/**
 * Debug log (only shown in debug mode)
 */
export function debug(message: string, ...args: unknown[]) {
    if (debugMode) {
        console.log(`\x1b[36m[DEBUG]\x1b[0m ${message}`, ...args);
    }
}

/**
 * Progress indicator for multi-item operations
 */
export function progress(current: number, total: number, item: string, extra?: string) {
    const percentage = Math.round((current / total) * 100);
    const barLength = 20;
    const filled = Math.round((current / total) * barLength);
    const bar = '█'.repeat(filled) + '░'.repeat(barLength - filled);
    const extraStr = extra ? ` | ${extra}` : '';
    process.stdout.write(`\r[${bar}] ${percentage}% (${current}/${total}) ${item}${extraStr}`);
    if (current === total) {
        process.stdout.write('\n');
    }
}

/**
 * Section header
 */
export function section(title: string) {
    console.log(`\n\x1b[1m${title}\x1b[0m`);
}

/**
 * Subsection (lighter header)
 */
export function subsection(title: string) {
    console.log(`\x1b[2m  ${title}\x1b[0m`);
}
