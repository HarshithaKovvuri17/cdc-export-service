import request from 'supertest';
import app from '../../src/index';

// Mock the pg module and everything else needed to avoid real DB connections
jest.mock('../../src/database/config', () => ({
    __esModule: true,
    default: {
        query: jest.fn().mockResolvedValue({ rows: [] }),
        on: jest.fn(),
    },
}));

jest.mock('../../src/logger', () => ({
    __esModule: true,
    default: {
        info: jest.fn(),
        error: jest.fn(),
        warn: jest.fn(),
        debug: jest.fn(),
    },
}));

describe('API Integration Tests', () => {
    const consumerId = 'test-consumer-123';

    describe('GET /health', () => {
        it('should return 200 OK', async () => {
            const response = await request(app).get('/health');
            expect(response.status).toBe(200);
            expect(response.body).toEqual({ status: 'UP' });
        });
    });

    describe('Export Endpoints', () => {
        it('should return 400 if X-Consumer-ID is missing', async () => {
            const endpoints = ['/exports/full', '/exports/incremental', '/exports/delta'];

            for (const endpoint of endpoints) {
                const response = await request(app).post(endpoint);
                expect(response.status).toBe(400);
                expect(response.body.error).toContain('Missing required header');
            }
        });

        it('should start full export and return 202', async () => {
            const response = await request(app)
                .post('/exports/full')
                .set('X-Consumer-ID', consumerId);

            expect(response.status).toBe(202);
            expect(response.body).toHaveProperty('jobId');
            expect(response.body.status).toBe('started');
            expect(response.body.exportType).toBe('full');
        });

        it('should start incremental export and return 202', async () => {
            const response = await request(app)
                .post('/exports/incremental')
                .set('X-Consumer-ID', consumerId);

            expect(response.status).toBe(202);
            expect(response.body).toHaveProperty('jobId');
            expect(response.body.status).toBe('started');
            expect(response.body.exportType).toBe('incremental');
        });

        it('should start delta export and return 202', async () => {
            const response = await request(app)
                .post('/exports/delta')
                .set('X-Consumer-ID', consumerId);

            expect(response.status).toBe(202);
            expect(response.body).toHaveProperty('jobId');
            expect(response.body.status).toBe('started');
            expect(response.body.exportType).toBe('delta');
        });

        it('should get watermark and return 200', async () => {
            const pool = require('../../src/database/config').default;
            pool.query.mockResolvedValueOnce({
                rows: [{ consumer_id: consumerId, last_exported_at: new Date().toISOString() }]
            });

            const response = await request(app)
                .get('/exports/watermark')
                .set('X-Consumer-ID', consumerId);

            expect(response.status).toBe(200);
            expect(response.body.consumerId).toBe(consumerId);
            expect(response.body).toHaveProperty('lastExportedAt');
        });

        it('should return 404 if watermark not found', async () => {
            const pool = require('../../src/database/config').default;
            pool.query.mockResolvedValueOnce({ rows: [] });

            const response = await request(app)
                .get('/exports/watermark')
                .set('X-Consumer-ID', 'non-existent-consumer');

            expect(response.status).toBe(404);
            expect(response.body.error).toBe('No watermark found for this consumer');
        });
    });

    describe('Error Handling', () => {
        it('should return 404 for unknown routes', async () => {
            const response = await request(app).get('/unknown-route');
            expect(response.status).toBe(404);
            expect(response.body.error).toBe('Not found');
        });
    });
});
