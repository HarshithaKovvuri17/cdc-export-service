import logger from '../../src/logger';

describe('Logger', () => {
    let consoleSpy: {
        log: jest.SpyInstance;
        warn: jest.SpyInstance;
        error: jest.SpyInstance;
        debug: jest.SpyInstance;
    };

    beforeEach(() => {
        consoleSpy = {
            log: jest.spyOn(console, 'log').mockImplementation(),
            warn: jest.spyOn(console, 'warn').mockImplementation(),
            error: jest.spyOn(console, 'error').mockImplementation(),
            debug: jest.spyOn(console, 'debug').mockImplementation(),
        };
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('should log info messages as structured JSON', () => {
        logger.info('Test message', { key: 'value' });
        expect(consoleSpy.log).toHaveBeenCalledTimes(1);

        const logged = JSON.parse(consoleSpy.log.mock.calls[0][0]);
        expect(logged.level).toBe('info');
        expect(logged.message).toBe('Test message');
        expect(logged.key).toBe('value');
        expect(logged.timestamp).toBeDefined();
    });

    it('should log warn messages', () => {
        logger.warn('Warning message');
        expect(consoleSpy.warn).toHaveBeenCalledTimes(1);

        const logged = JSON.parse(consoleSpy.warn.mock.calls[0][0]);
        expect(logged.level).toBe('warn');
        expect(logged.message).toBe('Warning message');
    });

    it('should log error messages', () => {
        logger.error('Error message', { error: 'something broke' });
        expect(consoleSpy.error).toHaveBeenCalledTimes(1);

        const logged = JSON.parse(consoleSpy.error.mock.calls[0][0]);
        expect(logged.level).toBe('error');
        expect(logged.message).toBe('Error message');
        expect(logged.error).toBe('something broke');
    });

    it('should log debug messages', () => {
        logger.debug('Debug info');
        expect(consoleSpy.debug).toHaveBeenCalledTimes(1);

        const logged = JSON.parse(consoleSpy.debug.mock.calls[0][0]);
        expect(logged.level).toBe('debug');
        expect(logged.message).toBe('Debug info');
    });

    it('should include ISO 8601 timestamp', () => {
        logger.info('Time test');
        const logged = JSON.parse(consoleSpy.log.mock.calls[0][0]);
        // Verify timestamp is valid ISO 8601
        const date = new Date(logged.timestamp);
        expect(date.toISOString()).toBe(logged.timestamp);
    });

    it('should handle empty metadata', () => {
        logger.info('No meta');
        const logged = JSON.parse(consoleSpy.log.mock.calls[0][0]);
        expect(logged.level).toBe('info');
        expect(logged.message).toBe('No meta');
        expect(logged.timestamp).toBeDefined();
    });
});
