import { Router, Request, Response } from 'express';
import { startFullExport, startIncrementalExport, startDeltaExport } from '../services/exportService';
import { getWatermark } from '../services/watermarkService';
import logger from '../logger';

const router = Router();

/**
 * Middleware to validate X-Consumer-ID header.
 */
function requireConsumerId(req: Request, res: Response, next: Function): void {
    const consumerId = req.headers['x-consumer-id'] as string | undefined;
    if (!consumerId || consumerId.trim() === '') {
        res.status(400).json({
            error: 'Missing required header: X-Consumer-ID',
        });
        return;
    }
    next();
}

/**
 * POST /exports/full
 * Trigger a full export of all non-deleted user data.
 */
router.post('/full', requireConsumerId, (req: Request, res: Response) => {
    const consumerId = req.headers['x-consumer-id'] as string;

    try {
        const job = startFullExport(consumerId);
        res.status(202).json(job);
    } catch (err: any) {
        logger.error('Failed to start full export', {
            consumerId,
            error: err.message || String(err),
        });
        res.status(500).json({ error: 'Failed to start export' });
    }
});

/**
 * POST /exports/incremental
 * Trigger an incremental export of recently changed data.
 */
router.post('/incremental', requireConsumerId, (req: Request, res: Response) => {
    const consumerId = req.headers['x-consumer-id'] as string;

    try {
        const job = startIncrementalExport(consumerId);
        res.status(202).json(job);
    } catch (err: any) {
        logger.error('Failed to start incremental export', {
            consumerId,
            error: err.message || String(err),
        });
        res.status(500).json({ error: 'Failed to start export' });
    }
});

/**
 * POST /exports/delta
 * Trigger a delta export with operation type column.
 */
router.post('/delta', requireConsumerId, (req: Request, res: Response) => {
    const consumerId = req.headers['x-consumer-id'] as string;

    try {
        const job = startDeltaExport(consumerId);
        res.status(202).json(job);
    } catch (err: any) {
        logger.error('Failed to start delta export', {
            consumerId,
            error: err.message || String(err),
        });
        res.status(500).json({ error: 'Failed to start export' });
    }
});

/**
 * GET /exports/watermark
 * Retrieve the current watermark for a consumer.
 */
router.get('/watermark', requireConsumerId, async (req: Request, res: Response) => {
    const consumerId = req.headers['x-consumer-id'] as string;

    try {
        const watermark = await getWatermark(consumerId);

        if (!watermark) {
            res.status(404).json({
                error: 'No watermark found for this consumer',
            });
            return;
        }

        res.status(200).json({
            consumerId: watermark.consumerId,
            lastExportedAt: watermark.lastExportedAt,
        });
    } catch (err: any) {
        logger.error('Failed to get watermark', {
            consumerId,
            error: err.message || String(err),
        });
        res.status(500).json({ error: 'Failed to retrieve watermark' });
    }
});

export default router;
