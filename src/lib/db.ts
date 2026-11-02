import { Pool } from "pg";

let pool: Pool | undefined;

export function getPool(): Pool {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL?.trim();
    if (!connectionString) {
      throw new Error("缺少 DATABASE_URL");
    }
    pool = new Pool({ connectionString, max: 1 });
  }
  return pool;
}
