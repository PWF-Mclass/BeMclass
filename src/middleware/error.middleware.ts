import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/errors";
import { logger } from "../utils/logger";

export function notFoundHandler(
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  res.status(404).json({
    success: false,
    code: "NOT_FOUND",
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`,
    requestId: req.id,
  });
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (res.headersSent) {
    next(err);
    return;
  }

  const reqLog = req.log ?? logger;

  if (err instanceof AppError) {
    reqLog.warn(
      {
        requestId: req.id,
        code: err.code,
        statusCode: err.statusCode,
        userId: req.auth?.user.id,
      },
      err.message
    );

    const responseBody: Record<string, unknown> = {
      success: false,
      message: err.message,
      requestId: req.id,
    };

    if (err.code) {
      responseBody.code = err.code;
    }
    if (err.errors) {
      responseBody.errors = err.errors;
    }
    if (err.details) {
      responseBody.details = err.details;
    }

    res.status(err.statusCode).json(responseBody);
    return;
  }

  if (typeof err === "object" && err !== null) {
    const requestError = err as { type?: unknown };
    if (requestError.type === "entity.parse.failed") {
      res.status(400).json({
        success: false,
        message: "Format JSON pada permintaan tidak valid.",
        code: "INVALID_JSON",
        requestId: req.id,
      });
      return;
    }
    if (requestError.type === "entity.too.large") {
      res.status(413).json({
        success: false,
        message: "Ukuran data permintaan melebihi batas.",
        code: "PAYLOAD_TOO_LARGE",
        requestId: req.id,
      });
      return;
    }
  }

  reqLog.error({ err, requestId: req.id, userId: req.auth?.user.id }, "Unhandled server error");
  res.status(500).json({
    success: false,
    code: "INTERNAL",
    message: "Terjadi kesalahan pada server.",
    requestId: req.id,
  });
}
