import "dotenv/config";
import { createPool } from "mysql2/promise";

const host = (process.env.DB_HOST ?? "localhost").trim();
const port = Number(process.env.DB_PORT ?? 3306);
const user = (process.env.DB_USER ?? "root").trim();
const isLocalHost = host === "localhost" || host === "127.0.0.1";
const useSsl =
  process.env.DB_SSL === "true" ||
  (process.env.DB_SSL !== "false" && (!isLocalHost || port === 4000));

export const database = createPool({
  host,
  port,
  user,
  password: process.env.DB_PASSWORD ?? "",
  database: (process.env.DB_NAME ?? "bemclass").trim(),
  waitForConnections: true,
  connectionLimit: 10,
  ...(useSsl
    ? { ssl: { minVersion: "TLSv1.2", rejectUnauthorized: true } }
    : {}),
});
