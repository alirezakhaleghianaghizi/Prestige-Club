'use strict';

require('dotenv').config();

const fastify = require('fastify')({
  logger: {
    level: process.env.LOG_LEVEL || 'info',
    transport:
      process.env.NODE_ENV !== 'production'
        ? { target: 'pino-pretty', options: { colorize: true } }
        : undefined,
  },
});

// Global error handler – converts unhandled errors to clean JSON responses
fastify.setErrorHandler(function (error, req, reply) {
  const statusCode = error.statusCode || 500;

  if (statusCode >= 500) {
    req.log.error({ err: error }, 'Unhandled error');
  }

  reply.status(statusCode).send({
    error:   error.name || 'Error',
    message: error.message,
    ...(process.env.NODE_ENV !== 'production' && { stack: error.stack }),
  });
});

// Not-found handler
fastify.setNotFoundHandler(function (req, reply) {
  reply.status(404).send({ error: 'Not Found', message: `Route ${req.method} ${req.url} not found` });
});

// Routes
fastify.register(require('./routes/users'));

// Health check
fastify.get('/health', async () => ({ status: 'ok' }));

async function start() {
  const port = parseInt(process.env.PORT || '3000', 10);
  const host = process.env.HOST || '0.0.0.0';

  try {
    await fastify.listen({ port, host });
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

start();
