import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import pinoHttp from "pino-http";
import swaggerUi from "swagger-ui-express";
import { allowedOrigins, isProduction } from "./config/env";
import { logger } from "./lib/logger";
import { openApiSpec } from "./lib/openapi";
import { prisma } from "./lib/prisma";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { authRouter } from "./modules/auth/auth.router";
import { academicsRouter } from "./modules/academics/academics.router";
import { studentsRouter } from "./modules/students/students.router";
import { teachersRouter } from "./modules/teachers/teachers.router";
import { attendanceRouter } from "./modules/attendance/attendance.router";
import { examsRouter } from "./modules/exams/exams.router";
import { resultsRouter } from "./modules/results/results.router";
import { feesRouter } from "./modules/fees/fees.router";
import { timetableRouter } from "./modules/timetable/timetable.router";
import { announcementsRouter } from "./modules/announcements/announcements.router";
import { notificationsRouter } from "./modules/notifications/notifications.router";
import { dashboardRouter } from "./modules/dashboard/dashboard.router";
import { reportsRouter } from "./modules/reports/reports.router";
import { settingsRouter, auditLogsRouter, usersRouter } from "./modules/settings/settings.router";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "same-site" },
      contentSecurityPolicy: isProduction ? undefined : false,
    }),
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error("CORS origin not allowed"));
        }
      },
      credentials: true,
    }),
  );

  app.use(
    pinoHttp({
      logger,
      autoLogging: {
        ignore: (req) => req.url === "/api/v1/health",
      },
    }),
  );

  app.use(cookieParser());
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true, limit: "2mb" }));

  const generalLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: isProduction ? 300 : 1200,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use("/api/v1", generalLimiter);

  // Health check
  app.get("/api/v1/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({
        status: "ok",
        database: "connected",
        service: "dhasara-api",
        timestamp: new Date().toISOString(),
      });
    } catch {
      res.status(503).json({
        status: "degraded",
        database: "disconnected",
        service: "dhasara-api",
      });
    }
  });

  // Swagger / OpenAPI Documentation
  app.get("/api/v1/openapi.json", (_req, res) => res.json(openApiSpec));
  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openApiSpec, { customSiteTitle: "DHASARA API Docs" }));

  // Versioned REST API v1
  const v1 = express.Router();
  v1.use("/auth", authRouter);
  v1.use("/users", usersRouter);
  v1.use("/students", studentsRouter);
  v1.use("/teachers", teachersRouter);
  v1.use("/academics", academicsRouter);
  v1.use("/attendance", attendanceRouter);
  v1.use("/exams", examsRouter);
  v1.use("/results", resultsRouter);
  v1.use("/fees", feesRouter);
  v1.use("/invoices", (req, res, next) => {
    req.url = `/invoices${req.url === "/" ? "" : req.url}`;
    feesRouter(req, res, next);
  });
  v1.use("/payments", (req, res, next) => {
    req.url = `/payments${req.url === "/" ? "" : req.url}`;
    feesRouter(req, res, next);
  });
  v1.use("/timetable", timetableRouter);
  v1.use("/announcements", announcementsRouter);
  v1.use("/notifications", notificationsRouter);
  v1.use("/dashboard", dashboardRouter);
  v1.use("/reports", reportsRouter);
  v1.use("/settings", settingsRouter);
  v1.use("/audit-logs", auditLogsRouter);
  // Direct convenience aliases (/departments, /classes, /sections, /subjects, etc.)
  v1.use("/", academicsRouter);

  app.use("/api/v1", v1);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
