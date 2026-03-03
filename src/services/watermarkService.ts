import pool from '../database/config';
import logger from '../logger';

export interface Watermark {
    consumerId: string;
    lastExportedAt: string;
    updatedAt: string;
}

/**
 * Retrieve the current watermark for a consumer.
 */
export async function getWatermark(consumerId: string): Promise<Watermark | null> {
    const result = await pool.query(
        'SELECT consumer_id, last_exported_at, updated_at FROM watermarks WHERE consumer_id = $1',
        [consumerId]
    );

    if (result.rows.length === 0) {
        return null;
    }

    const row = result.rows[0];
    return {
        consumerId: row.consumer_id,
        lastExportedAt: new Date(row.last_exported_at).toISOString(),
        updatedAt: new Date(row.updated_at).toISOString(),
    };
}

/**
 * Upsert the watermark for a consumer after a successful export.
 * Uses INSERT ... ON CONFLICT for atomicity.
 */
export async function upsertWatermark(consumerId: string, lastExportedAt: Date): Promise<void> {
    await pool.query(
        `INSERT INTO watermarks (consumer_id, last_exported_at, updated_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (consumer_id)
     DO UPDATE SET last_exported_at = $2, updated_at = NOW()`,
        [consumerId, lastExportedAt.toISOString()]
    );

    logger.info('Watermark updated', {
        consumerId,
        lastExportedAt: lastExportedAt.toISOString(),
    });
}
