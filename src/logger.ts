export interface LogEntry {
    timestamp: string;
    level: string;
    message: string;
    [key: string]: unknown;
}

class Logger {
    private formatEntry(level: string, message: string, meta: Record<string, unknown> = {}): LogEntry {
        return {
            timestamp: new Date().toISOString(),
            level,
            message,
            ...meta,
        };
    }

    info(message: string, meta: Record<string, unknown> = {}): void {
        const entry = this.formatEntry('info', message, meta);
        console.log(JSON.stringify(entry));
    }

    warn(message: string, meta: Record<string, unknown> = {}): void {
        const entry = this.formatEntry('warn', message, meta);
        console.warn(JSON.stringify(entry));
    }

    error(message: string, meta: Record<string, unknown> = {}): void {
        const entry = this.formatEntry('error', message, meta);
        console.error(JSON.stringify(entry));
    }

    debug(message: string, meta: Record<string, unknown> = {}): void {
        const entry = this.formatEntry('debug', message, meta);
        console.debug(JSON.stringify(entry));
    }
}

export const logger = new Logger();
export default logger;
