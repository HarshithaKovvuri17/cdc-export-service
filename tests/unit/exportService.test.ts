import * as fs from 'fs';
import * as path from 'path';

// Mock the pg module
jest.mock('../../src/database/config', () => {
    const mockQuery = jest.fn();
    return {
        __esModule: true,
        default: { query: mockQuery },
    };
});

// Mock the logger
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
import { writeCsv, runFullExport, runIncrementalExport, runDeltaExport } from '../../src/services/exportService';

const mockQuery = pool.query as jest.Mock;

// Use a temp directory for test CSV output
const TEST_OUTPUT_DIR = path.join(__dirname, '..', '..', 'output');

describe('ExportService', () => {
    beforeAll(() => {
        if (!fs.existsSync(TEST_OUTPUT_DIR)) {
            fs.mkdirSync(TEST_OUTPUT_DIR, { recursive: true });
        }
    });

    beforeEach(() => {
        jest.clearAllMocks();
    });

    afterAll(() => {
        // Clean up test CSV files
        const files = fs.readdirSync(TEST_OUTPUT_DIR).filter(f => f.startsWith('test_'));
        files.forEach(f => fs.unlinkSync(path.join(TEST_OUTPUT_DIR, f)));
    });

    describe('writeCsv', () => {
        it('should write headers and rows to a CSV file', () => {
            const filePath = path.join(TEST_OUTPUT_DIR, 'test_write.csv');
            const headers = ['id', 'name', 'email'];
            const rows = [
                { id: 1, name: 'Alice', email: 'alice@test.com' },
                { id: 2, name: 'Bob', email: 'bob@test.com' },
            ];

            writeCsv(filePath, headers, rows);

            const content = fs.readFileSync(filePath, 'utf-8');
            const lines = content.trim().split('\n');
            expect(lines[0]).toBe('id,name,email');
            expect(lines[1]).toBe('1,Alice,alice@test.com');
            expect(lines[2]).toBe('2,Bob,bob@test.com');

            fs.unlinkSync(filePath);
        });

        it('should escape values containing commas', () => {
            const filePath = path.join(TEST_OUTPUT_DIR, 'test_escape.csv');
            const headers = ['id', 'name'];
            const rows = [{ id: 1, name: 'Last, First' }];

            writeCsv(filePath, headers, rows);

            const content = fs.readFileSync(filePath, 'utf-8');
            const lines = content.trim().split('\n');
            expect(lines[1]).toBe('1,"Last, First"');

            fs.unlinkSync(filePath);
        });

        it('should handle empty rows', () => {
            const filePath = path.join(TEST_OUTPUT_DIR, 'test_empty.csv');
            const headers = ['id', 'name'];
            const rows: Record<string, unknown>[] = [];

            writeCsv(filePath, headers, rows);

            const content = fs.readFileSync(filePath, 'utf-8');
            const lines = content.trim().split('\n');
            expect(lines.length).toBe(1); // Just headers
            expect(lines[0]).toBe('id,name');

            fs.unlinkSync(filePath);
        });

        it('should handle null and undefined values', () => {
            const filePath = path.join(TEST_OUTPUT_DIR, 'test_null.csv');
            const headers = ['id', 'name'];
            const rows = [{ id: 1, name: null }];

            writeCsv(filePath, headers, rows);

            const content = fs.readFileSync(filePath, 'utf-8');
            const lines = content.trim().split('\n');
            expect(lines[1]).toBe('1,');

            fs.unlinkSync(filePath);
        });
    });

    describe('runFullExport', () => {
        it('should export all non-deleted users and update watermark', async () => {
            const now = new Date('2025-06-15T10:00:00Z');
            const rows = [
                { id: 1, name: 'Alice', email: 'a@test.com', created_at: now, updated_at: now, is_deleted: false },
                { id: 2, name: 'Bob', email: 'b@test.com', created_at: now, updated_at: now, is_deleted: false },
            ];

            // First call: SELECT users
            mockQuery.mockResolvedValueOnce({ rows });
            // Second call: INSERT watermark (upsert)
            mockQuery.mockResolvedValueOnce({ rows: [] });

            const filename = 'test_full_export.csv';
            await runFullExport('job-1', 'consumer-1', filename);

            // Verify CSV was created
            const filePath = path.join(TEST_OUTPUT_DIR, filename);
            expect(fs.existsSync(filePath)).toBe(true);

            const content = fs.readFileSync(filePath, 'utf-8');
            const lines = content.trim().split('\n');
            expect(lines[0]).toBe('id,name,email,created_at,updated_at,is_deleted');
            expect(lines.length).toBe(3); // header + 2 rows

            // Verify watermark was updated
            expect(mockQuery).toHaveBeenCalledTimes(2);

            fs.unlinkSync(filePath);
        });

        it('should not update watermark when no rows exported', async () => {
            mockQuery.mockResolvedValueOnce({ rows: [] });

            const filename = 'test_full_empty.csv';
            await runFullExport('job-2', 'consumer-1', filename);

            const filePath = path.join(TEST_OUTPUT_DIR, filename);
            expect(fs.existsSync(filePath)).toBe(true);

            // Only one query (SELECT), no watermark update
            expect(mockQuery).toHaveBeenCalledTimes(1);

            fs.unlinkSync(filePath);
        });
    });

    describe('runIncrementalExport', () => {
        it('should export only records newer than watermark', async () => {
            const baseDate = new Date('2025-06-10T10:00:00Z');
            const newDate = new Date('2025-06-15T10:00:00Z');

            // First call: get watermark
            mockQuery.mockResolvedValueOnce({
                rows: [{
                    consumer_id: 'consumer-2',
                    last_exported_at: baseDate,
                    updated_at: baseDate,
                }],
            });

            // Second call: SELECT users since watermark
            mockQuery.mockResolvedValueOnce({
                rows: [
                    { id: 3, name: 'Charlie', email: 'c@test.com', created_at: newDate, updated_at: newDate, is_deleted: false },
                ],
            });

            // Third call: upsert watermark
            mockQuery.mockResolvedValueOnce({ rows: [] });

            const filename = 'test_incremental.csv';
            await runIncrementalExport('job-3', 'consumer-2', filename);

            const filePath = path.join(TEST_OUTPUT_DIR, filename);
            expect(fs.existsSync(filePath)).toBe(true);

            const content = fs.readFileSync(filePath, 'utf-8');
            const lines = content.trim().split('\n');
            expect(lines.length).toBe(2); // header + 1 row

            expect(mockQuery).toHaveBeenCalledTimes(3);
            fs.unlinkSync(filePath);
        });

        it('should use epoch 0 when no watermark exists', async () => {
            // First call: get watermark -> empty
            mockQuery.mockResolvedValueOnce({ rows: [] });

            // Second call: SELECT users
            mockQuery.mockResolvedValueOnce({ rows: [] });

            const filename = 'test_incremental_no_wm.csv';
            await runIncrementalExport('job-4', 'new-consumer', filename);

            const filePath = path.join(TEST_OUTPUT_DIR, filename);
            expect(fs.existsSync(filePath)).toBe(true);

            // Verify the query used epoch 0 as since date
            const selectCall = mockQuery.mock.calls[1];
            expect(selectCall[1][0]).toBe(new Date(0).toISOString());

            fs.unlinkSync(filePath);
        });
    });

    describe('runDeltaExport', () => {
        it('should include operation column with INSERT, UPDATE, DELETE', async () => {
            const baseDate = new Date('2025-06-10T10:00:00Z');
            const insertDate = new Date('2025-06-15T10:00:00Z');
            const updateCreatedDate = new Date('2025-06-01T10:00:00Z');
            const updateDate = new Date('2025-06-15T12:00:00Z');
            const deleteDate = new Date('2025-06-15T14:00:00Z');

            // First call: get watermark
            mockQuery.mockResolvedValueOnce({
                rows: [{
                    consumer_id: 'consumer-3',
                    last_exported_at: baseDate,
                    updated_at: baseDate,
                }],
            });

            // Second call: SELECT users
            mockQuery.mockResolvedValueOnce({
                rows: [
                    // INSERT: created_at == updated_at
                    { id: 10, name: 'New User', email: 'new@test.com', created_at: insertDate, updated_at: insertDate, is_deleted: false },
                    // UPDATE: created_at != updated_at, not deleted
                    { id: 11, name: 'Updated User', email: 'upd@test.com', created_at: updateCreatedDate, updated_at: updateDate, is_deleted: false },
                    // DELETE: is_deleted = true
                    { id: 12, name: 'Deleted User', email: 'del@test.com', created_at: updateCreatedDate, updated_at: deleteDate, is_deleted: true },
                ],
            });

            // Third call: upsert watermark
            mockQuery.mockResolvedValueOnce({ rows: [] });

            const filename = 'test_delta.csv';
            await runDeltaExport('job-5', 'consumer-3', filename);

            const filePath = path.join(TEST_OUTPUT_DIR, filename);
            expect(fs.existsSync(filePath)).toBe(true);

            const content = fs.readFileSync(filePath, 'utf-8');
            const lines = content.trim().split('\n');
            expect(lines[0]).toBe('operation,id,name,email,created_at,updated_at,is_deleted');
            expect(lines.length).toBe(4); // header + 3 rows

            // Verify operation values
            expect(lines[1]).toContain('INSERT');
            expect(lines[2]).toContain('UPDATE');
            expect(lines[3]).toContain('DELETE');

            fs.unlinkSync(filePath);
        });

        it('should handle no watermark (first delta export)', async () => {
            // No watermark
            mockQuery.mockResolvedValueOnce({ rows: [] });
            // No users to export
            mockQuery.mockResolvedValueOnce({ rows: [] });

            const filename = 'test_delta_empty.csv';
            await runDeltaExport('job-6', 'new-consumer', filename);

            const filePath = path.join(TEST_OUTPUT_DIR, filename);
            expect(fs.existsSync(filePath)).toBe(true);

            fs.unlinkSync(filePath);
        });
    });
});
