import express from 'express';
import dotenv from 'dotenv';
import healthRouter from './routes/health';
import exportsRouter from './routes/exports';
import logger from './logger';

dotenv.config();

const app = express();
const PORT = parseInt(process.env.PORT || '8080', 10);

// Middleware
app.use(express.json());

// Routes
app.use('/health', healthRouter);
app.use('/exports', exportsRouter);

// 404 handler
app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
});

// Error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    logger.error('Unhandled error', { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Internal server error' });
});

// Start server only when not in test mode
if (process.env.NODE_ENV !== 'test') {
    app.listen(PORT, () => {
        logger.info('Server started', { port: PORT });
    });
}

export default app;
