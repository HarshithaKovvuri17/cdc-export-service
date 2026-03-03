import { v4 as uuidv4 } from 'uuid';
import * as fs from 'fs';
import * as path from 'path';
import pool from '../database/config';
import logger from '../logger';
import { getWatermark, upsertWatermark } from './watermarkService';

const OUTPUT_DIR = path.resolve(process.cwd(), 'output');

// Ensure output directory exists
if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

export interface ExportJob {
    jobId: string;
    status: string;
    exportType: string;
    outputFilename: string;
}

/**
 * Write rows to a CSV file.
 */
function writeCsv(filePath: string, headers: string[], rows: Record<string, unknown>[]): void {
    const headerLine = headers.join(',');
    const lines = rows.map((row) =>
        headers.map((h) => {
            const val = row[h];
            if (val === null || val === undefined) return '';
            const str = String(val);
            // Escape CSV values that contain commas, quotes, or newlines
            if (str.includes(',') || str.includes('"') || str.includes('\n')) {
                return `"${str.replace(/"/g, '""')}"`;
            }
            return str;
        }).join(',')
    );

    const content = [headerLine, ...lines].join('\n') + '\n';
    fs.writeFileSync(filePath, content, 'utf-8');
}

/**
 * Trigger a full export of all non-deleted users.
 */
export function startFullExport(consumerId: string): ExportJob {
    const jobId = uuidv4();
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const outputFilename = `full_${consumerId}_${timestamp}.csv`;

    logger.info('Export job started', {
        jobId,
        consumerId,
        exportType: 'full',
    });

    // Run async - don't await
    runFullExport(jobId, consumerId, outputFilename).catch((err) => {
        logger.error('Export job failed', {
            jobId,
            error: err.message || String(err),
        });
    });

    return {
        jobId,
        status: 'started',
        exportType: 'full',
        outputFilename,
    };
}

async function runFullExport(jobId: string, consumerId: string, outputFilename: string): Promise<void> {
    const startTime = Date.now();
    const filePath = path.join(OUTPUT_DIR, outputFilename);

    const result = await pool.query(
        `SELECT id, name, email, created_at, updated_at, is_deleted
     FROM users
     WHERE is_deleted = FALSE
     ORDER BY updated_at ASC`
    );

    const headers = ['id', 'name', 'email', 'created_at', 'updated_at', 'is_deleted'];
    const rows = result.rows.map((row) => ({
        id: row.id,
        name: row.name,
        email: row.email,
        created_at: new Date(row.created_at).toISOString(),
        updated_at: new Date(row.updated_at).toISOString(),
        is_deleted: row.is_deleted,
    }));

    writeCsv(filePath, headers, rows);

    // Update watermark to the max updated_at from exported data
    if (rows.length > 0) {
        const maxUpdatedAt = rows.reduce((max, row) => {
            const d = new Date(row.updated_at);
            return d > max ? d : max;
        }, new Date(0));

        await upsertWatermark(consumerId, maxUpdatedAt);
    }

    const duration = Date.now() - startTime;
    logger.info('Export job completed', {
        jobId,
        rowsExported: rows.length,
        duration: `${duration}ms`,
    });
}

/**
 * Trigger an incremental export (changes since last watermark, excluding deleted).
 */
export function startIncrementalExport(consumerId: string): ExportJob {
    const jobId = uuidv4();
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const outputFilename = `incremental_${consumerId}_${timestamp}.csv`;

    logger.info('Export job started', {
        jobId,
        consumerId,
        exportType: 'incremental',
    });

    runIncrementalExport(jobId, consumerId, outputFilename).catch((err) => {
        logger.error('Export job failed', {
            jobId,
            error: err.message || String(err),
        });
    });

    return {
        jobId,
        status: 'started',
        exportType: 'incremental',
        outputFilename,
    };
}

async function runIncrementalExport(jobId: string, consumerId: string, outputFilename: string): Promise<void> {
    const startTime = Date.now();
    const filePath = path.join(OUTPUT_DIR, outputFilename);

    // Get the last watermark for this consumer
    const watermark = await getWatermark(consumerId);
    const sinceDate = watermark ? new Date(watermark.lastExportedAt) : new Date(0);

    const result = await pool.query(
        `SELECT id, name, email, created_at, updated_at, is_deleted
     FROM users
     WHERE updated_at > $1 AND is_deleted = FALSE
     ORDER BY updated_at ASC`,
        [sinceDate.toISOString()]
    );

    const headers = ['id', 'name', 'email', 'created_at', 'updated_at', 'is_deleted'];
    const rows = result.rows.map((row) => ({
        id: row.id,
        name: row.name,
        email: row.email,
        created_at: new Date(row.created_at).toISOString(),
        updated_at: new Date(row.updated_at).toISOString(),
        is_deleted: row.is_deleted,
    }));

    writeCsv(filePath, headers, rows);

    // Update watermark only on success
    if (rows.length > 0) {
        const maxUpdatedAt = rows.reduce((max, row) => {
            const d = new Date(row.updated_at);
            return d > max ? d : max;
        }, new Date(0));

        await upsertWatermark(consumerId, maxUpdatedAt);
    }

    const duration = Date.now() - startTime;
    logger.info('Export job completed', {
        jobId,
        rowsExported: rows.length,
        duration: `${duration}ms`,
    });
}

/**
 * Trigger a delta export (changes since last watermark, with operation column).
 */
export function startDeltaExport(consumerId: string): ExportJob {
    const jobId = uuidv4();
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const outputFilename = `delta_${consumerId}_${timestamp}.csv`;

    logger.info('Export job started', {
        jobId,
        consumerId,
        exportType: 'delta',
    });

    runDeltaExport(jobId, consumerId, outputFilename).catch((err) => {
        logger.error('Export job failed', {
            jobId,
            error: err.message || String(err),
        });
    });

    return {
        jobId,
        status: 'started',
        exportType: 'delta',
        outputFilename,
    };
}

async function runDeltaExport(jobId: string, consumerId: string, outputFilename: string): Promise<void> {
    const startTime = Date.now();
    const filePath = path.join(OUTPUT_DIR, outputFilename);

    const watermark = await getWatermark(consumerId);
    const sinceDate = watermark ? new Date(watermark.lastExportedAt) : new Date(0);

    // Delta includes is_deleted = TRUE (to capture DELETE operations)
    const result = await pool.query(
        `SELECT id, name, email, created_at, updated_at, is_deleted
     FROM users
     WHERE updated_at > $1
     ORDER BY updated_at ASC`,
        [sinceDate.toISOString()]
    );

    const headers = ['operation', 'id', 'name', 'email', 'created_at', 'updated_at', 'is_deleted'];
    const rows = result.rows.map((row) => {
        let operation: string;
        if (row.is_deleted) {
            operation = 'DELETE';
        } else if (
            new Date(row.created_at).getTime() === new Date(row.updated_at).getTime()
        ) {
            operation = 'INSERT';
        } else {
            operation = 'UPDATE';
        }

        return {
            operation,
            id: row.id,
            name: row.name,
            email: row.email,
            created_at: new Date(row.created_at).toISOString(),
            updated_at: new Date(row.updated_at).toISOString(),
            is_deleted: row.is_deleted,
        };
    });

    writeCsv(filePath, headers, rows);

    // Update watermark only on success
    if (rows.length > 0) {
        const maxUpdatedAt = rows.reduce((max, row) => {
            const d = new Date(row.updated_at);
            return d > max ? d : max;
        }, new Date(0));

        await upsertWatermark(consumerId, maxUpdatedAt);
    }

    const duration = Date.now() - startTime;
    logger.info('Export job completed', {
        jobId,
        rowsExported: rows.length,
        duration: `${duration}ms`,
    });
}

// Exported for testing
export { writeCsv, runFullExport, runIncrementalExport, runDeltaExport };
