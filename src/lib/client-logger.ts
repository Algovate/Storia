/**
 * Client-safe logger
 * Falls back to console in browser environment
 */

type LogLevel = 'info' | 'warn' | 'error' | 'debug';

interface LogMeta {
    [key: string]: unknown;
}

const formatMessage = (prefix: string, message: string, meta?: LogMeta): string => {
    const timestamp = new Date().toISOString();
    let formatted = `${timestamp} [${prefix}]: ${message}`;
    if (meta && Object.keys(meta).length > 0) {
        formatted += ` ${JSON.stringify(meta)}`;
    }
    return formatted;
};

export const logger = {
    info: (message: string, meta?: LogMeta) => {
        console.log(formatMessage('INFO', message, meta));
    },

    warn: (message: string, meta?: LogMeta) => {
        console.warn(formatMessage('WARN', message, meta));
    },

    error: (message: string, meta?: LogMeta) => {
        console.error(formatMessage('ERROR', message, meta));
    },

    debug: (message: string, meta?: LogMeta) => {
        if (process.env.NODE_ENV !== 'production') {
            console.debug(formatMessage('DEBUG', message, meta));
        }
    },
};

export default logger;
