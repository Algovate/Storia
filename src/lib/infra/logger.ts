import winston from 'winston';
import 'winston-daily-rotate-file';
import path from 'path';
import { getLoggingConfig } from "@/lib/config/server";

const config = getLoggingConfig();
const logDir = config.directory;

const { combine, timestamp, printf, colorize, errors } = winston.format;

// Custom log format
const logFormat = printf(({ level, message, timestamp, stack, ...meta }) => {
    let logMessage = `${timestamp} [${level}]: ${message}`;
    if (stack) {
        logMessage += `\n${stack}`;
    }
    if (Object.keys(meta).length > 0) {
        logMessage += `\n${JSON.stringify(meta, null, 2)}`;
    }
    return logMessage;
});

// Define log levels (using npm levels by default: error: 0, warn: 1, info: 2, http: 3, verbose: 4, debug: 5, silly: 6)
// We will stick to standard ones.

export const logger = winston.createLogger({
    level: config.level || 'info',
    format: combine(
        timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        errors({ stack: true }), // Print stack trace for errors
        logFormat
    ),
    transports: [
        //
        // - Write all logs with importance level of `error` or less to `error-%DATE%.log`
        // - Write all logs to `server-%DATE%.log`
        //
        new winston.transports.DailyRotateFile({
            filename: path.join(logDir, 'error-%DATE%.log'),
            datePattern: 'YYYY-MM-DD',
            zippedArchive: config.rotation.zipped_archive,
            maxSize: config.rotation.max_size,
            maxFiles: config.rotation.max_files,
            level: 'error',
        }),
        new winston.transports.DailyRotateFile({
            filename: path.join(logDir, 'server-%DATE%.log'),
            datePattern: 'YYYY-MM-DD',
            zippedArchive: config.rotation.zipped_archive,
            maxSize: config.rotation.max_size,
            maxFiles: config.rotation.max_files,
        }),
    ],
});

// If we're not in production then log to the `console` with the format:
// `${info.level}: ${info.message} JSON.stringify({ ...rest }) `
// Unless explicitly disabled via environment variable or disableConsoleTransport()
if (process.env.NODE_ENV !== 'production' && !process.env.DISABLE_CONSOLE_LOGGER) {
    logger.add(new winston.transports.Console({
        format: combine(
            colorize(),
            logFormat
        ),
    }));
}

/**
 * Disable console transport for Winston logger
 * Useful in CLI mode to prevent logger output from mixing with user-facing feedback
 */
export function disableConsoleTransport(): void {
    // Remove all console transports
    const consoleTransports = logger.transports.filter(
        (transport) => transport instanceof winston.transports.Console
    );
    consoleTransports.forEach((transport) => {
        logger.remove(transport);
    });
}

export default logger;
