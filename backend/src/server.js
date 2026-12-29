require('dotenv').config();

const { createApp } = require('./app');
const { connectDB, disconnectDB } = require('./config/db');
const { MongoTaskRepository, MemoryTaskRepository } = require('./repositories/taskRepository');

const PORT = Number(process.env.PORT) || 5000;

async function bootstrap() {
  const requestedMode = (process.env.STORAGE_MODE || '').toLowerCase();
  const hasMongoUri = Boolean(process.env.MONGODB_URI);
  const storageMode =
    requestedMode === 'mongo' || requestedMode === 'memory'
      ? requestedMode
      : hasMongoUri
        ? 'mongo'
        : 'memory';

  let repo;
  if (storageMode === 'mongo') {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://mongodb:27017/taskflow_db';
    await connectDB(mongoUri);
    repo = new MongoTaskRepository();
  } else {
    console.log('Modo memoria local activo (3 tareas demo cargadas). Define MONGODB_URI para usar MongoDB.');
    repo = new MemoryTaskRepository({ seed: true });
  }

  const app = createApp({ repo, storageMode });
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`TaskFlow API escuchando en http://localhost:${PORT} (storage=${storageMode})`);
    console.log(`Health check: http://localhost:${PORT}/api/health`);
  });

  const shutdown = async (signal) => {
    console.log(`Recibido ${signal}, cerrando servidor...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('Error al iniciar TaskFlow API:', err.message);
  process.exit(1);
});
