import "dotenv/config";
import { createPool } from "mysql2/promise";

const user = process.env.DB_USER;

if (!user) {
  throw new Error("DB_USER must be set in the environment.");
}

const host = process.env.DB_HOST ?? "localhost";
const port = Number(process.env.DB_PORT ?? 3306);
const enableSsl =
  process.env.DB_SSL === "true" ||
  host.includes("tidbcloud.com") ||
  port === 4000;

export const database = createPool({
  host,
  port,
  user,
  password: process.env.DB_PASSWORD ?? "",
  database: process.env.DB_NAME ?? "BeMclass",
  waitForConnections: true,
  connectionLimit: 10,
  ...(enableSsl
    ? {
        ssl: {
          minVersion: "TLSv1.2",
          rejectUnauthorized: true,
        },
      }
    : {}),
});
