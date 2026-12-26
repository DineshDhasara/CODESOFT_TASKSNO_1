import { env } from "./config/env";
import { logger } from "./lib/logger";
import { prisma } from "./lib/prisma";
import { createApp } from "./app";

const app = createApp();

if (!process.env.VERCEL) {
  const server = app.listen(env.API_PORT, () => {
    logger.info(`DHASARA API listening on http://localhost:${env.API_PORT}/api/v1`);
    logger.info(`OpenAPI docs available at http://localhost:${env.API_PORT}/api/docs`);
  });

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

export default app;

