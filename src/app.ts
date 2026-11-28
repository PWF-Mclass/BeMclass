import cors, { CorsOptions } from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware";
import announcementRouter from "./routes/announcement.routes";
import attendanceRouter from "./routes/attendance.routes";
import auditRouter from "./routes/audit.routes";
import authRouter from "./routes/auth.routes";
import { calendarRouter, meAttendanceRouter } from "./routes/calendar.routes";
import { dashboardRouter, recapRouter } from "./routes/dashboard-recap.routes";
import deviceRouter from "./routes/device.routes";
import { faceRouter, studentsAdminRouter } from "./routes/face.routes";
import faceScanRouter from "./routes/face-scan.routes";
import fileRouter from "./routes/file.routes";
import jobRouter from "./routes/job.routes";
import leaveRouter from "./routes/leave.routes";
import notificationRouter from "./routes/notification.routes";
import profileRouter from "./routes/profile.routes";
import { meReportsRouter, reportsRouter } from "./routes/report.routes";
import rosterRouter from "./routes/roster.routes";
import schoolRouter from "./routes/school.routes";
import { getSystemHealth } from "./services/health.service";
import { httpLogger } from "./utils/logger";

const app = express();

// 1. Trust proxy (wajib di belakang reverse proxy seperti Vercel / Nginx agar IP asli terbaca)
app.set("trust proxy", 1);

// 2. Structured HTTP logger + x-request-id
app.use(httpLogger);

// 3. Security headers (HSTS, nosniff, hapus X-Powered-By, dll.)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

// 4. CORS origin allowlist (hindari wildcard '*' di produksi)
function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, "").toLowerCase();
}

function buildCorsOptions(): CorsOptions {
  const rawOrigins = (process.env.CORS_ORIGINS ?? "")
    .split(",")
    .map(normalizeOrigin)
    .filter(Boolean);

  if (rawOrigins.length > 0) {
    return {
      origin: (origin, callback) => {
        if (!origin || rawOrigins.includes(normalizeOrigin(origin))) {
          callback(null, true);
        } else {
          callback(new Error("Origin tidak diizinkan oleh kebijakan CORS."));
        }
      },
      credentials: true,
    };
  }

  // Mode pengembangan lokal: izinkan localhost / 127.0.0.1
  if (process.env.NODE_ENV !== "production") {
    return {
      origin: (origin, callback) => {
        if (
          !origin ||
          /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
        ) {
          callback(null, true);
        } else {
          callback(new Error("Origin tidak diizinkan oleh kebijakan CORS."));
        }
      },
      credentials: true,
    };
  }

  return { origin: false };
}

app.use(cors(buildCorsOptions()));

// 5. Rate limiter umum & khusus endpoint autentikasi
const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.RATE_LIMIT_MAX ?? 300),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    code: "TOO_MANY_REQUESTS",
    message: "Terlalu banyak permintaan. Silakan coba beberapa saat lagi.",
  },
});

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT_MAX ?? 30),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    code: "TOO_MANY_AUTH_REQUESTS",
    message: "Terlalu banyak percobaan autentikasi. Tunggu beberapa menit.",
  },
});

app.use("/api", apiRateLimiter);
app.use("/api/auth", authRateLimiter);

app.use(express.json({ limit: "6mb" }));
app.use(express.urlencoded({ extended: true, limit: "6mb" }));

// FSD §1.4, §5.11 & TRD §9.5: Serve files (signed URL / avatars) via /api/files/:category/:filename
app.use("/api/files", fileRouter);

app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    status: "ok",
    message: "M-Class Backend API is running.",
    healthCheck: "/api/health",
  });
});

app.get("/api/health", async (_req, res) => {
  const health = await getSystemHealth();
  res.status(200).json(health);
});

app.use("/api/auth", authRouter);
app.use("/api/school", schoolRouter);
app.use("/api/roster", rosterRouter);
app.use("/api/face", faceRouter);
app.use("/api/face-scans", faceScanRouter);
app.use("/api/students", studentsAdminRouter);
app.use("/api/attendance", attendanceRouter);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/recap", recapRouter);
app.use("/api/reports", reportsRouter);
app.use("/api/announcements", announcementRouter);
app.use("/api/calendar", calendarRouter);
app.use("/api/me", meAttendanceRouter);
app.use("/api/me", profileRouter);
app.use("/api/me", meReportsRouter);
app.use("/api/leave-requests", leaveRouter);
app.use("/api/notifications", notificationRouter);
app.use("/api/devices", deviceRouter);
app.use("/api/audit-logs", auditRouter);
app.use("/api/jobs", jobRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
