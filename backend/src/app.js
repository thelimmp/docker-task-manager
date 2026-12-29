const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { createTaskController } = require('./controllers/taskController');
const { createTaskRouter } = require('./routes/taskRoutes');

function createApp({ repo, storageMode = 'memory' }) {
  const app = express();
  const startedAt = Date.now();

  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const dbConnected = repo.isHealthy();
    const statusCode = dbConnected ? 200 : 503;
    res.status(statusCode).json({
      success: dbConnected,
      status: dbConnected ? 'healthy' : 'degraded',
      storage: storageMode,
      dbConnected,
      uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
      timestamp: new Date().toISOString(),
    });
  });

  const controller = createTaskController(repo);
  app.use('/api', createTaskRouter(controller));

  app.use((req, res) => {
    res.status(404).json({
      success: false,
      message: `Ruta no encontrada: ${req.method} ${req.path}`,
    });
  });

  app.use((err, _req, res, _next) => {
    const status = err.status || (err.name === 'ValidationError' ? 400 : 500);
    if (status >= 500) {
      console.error('Error interno:', err);
    }
    res.status(status).json({
      success: false,
      message: status >= 500 ? 'Error interno del servidor' : err.message,
    });
  });

  return app;
}

module.exports = { createApp };
