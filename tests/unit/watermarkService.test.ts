// Mock the pg module before importing anything
jest.mock('../../src/database/config', () => {
    const mockQuery = jest.fn();
    return {
        __esModule: true,
        default: { query: mockQuery },
    };
});

// Mock the logger to suppress output during tests
jest.mock('../../src/logger', () => ({
    __esModule: true,
    default: {
        info: jest.fn(),
        warn: jest.fn(),
        error: jest.fn(),
        debug: jest.fn(),
    },
    logger: {
        info: jest.fn(),
        warn: jest.fn(),
        error: jest.fn(),
        debug: jest.fn(),
    },
}));

import pool from '../../src/database/config';
import { getWatermark, upsertWatermark } from '../../src/services/watermarkService';

const mockQuery = pool.query as jest.Mock;

describe('WatermarkService', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('getWatermark', () => {
        it('should return null when no watermark exists', async () => {
            mockQuery.mockResolvedValueOnce({ rows: [] });

            const result = await getWatermark('consumer-1');
            expect(result).toBeNull();
            expect(mockQuery).toHaveBeenCalledWith(
                expect.stringContaining('SELECT'),
                ['consumer-1']
            );
        });

        it('should return watermark data when it exists', async () => {
            const now = new Date('2025-01-15T10:00:00Z');
            mockQuery.mockResolvedValueOnce({
                rows: [{
                    consumer_id: 'consumer-1',
                    last_exported_at: now,
                    updated_at: now,
                }],
            });

            const result = await getWatermark('consumer-1');
            expect(result).not.toBeNull();
            expect(result!.consumerId).toBe('consumer-1');
            expect(result!.lastExportedAt).toBe(now.toISOString());
        });

        it('should propagate database errors', async () => {
            mockQuery.mockRejectedValueOnce(new Error('DB connection failed'));

            await expect(getWatermark('consumer-1')).rejects.toThrow('DB connection failed');
        });
    });

    describe('upsertWatermark', () => {
        it('should insert or update watermark for a consumer', async () => {
            mockQuery.mockResolvedValueOnce({ rows: [] });
            const date = new Date('2025-01-15T12:00:00Z');

            await upsertWatermark('consumer-1', date);

            expect(mockQuery).toHaveBeenCalledWith(
                expect.stringContaining('INSERT INTO watermarks'),
                ['consumer-1', date.toISOString()]
            );
        });

        it('should propagate errors on failure', async () => {
            mockQuery.mockRejectedValueOnce(new Error('Insert failed'));
            const date = new Date();

            await expect(upsertWatermark('consumer-1', date)).rejects.toThrow('Insert failed');
        });
    });
});
