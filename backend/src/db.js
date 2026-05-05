import pg from "pg";

const { Pool } = pg;

export const pool = new Pool({
  host: process.env.POSTGRES_HOST || "db",
  port: Number(process.env.POSTGRES_PORT || 5432),
  database: process.env.POSTGRES_DB || "proyecto2_inventario",
  user: process.env.POSTGRES_USER || "proy2",
  password: process.env.POSTGRES_PASSWORD || "secret",
});

export async function query(text, params = []) {
  const result = await pool.query(text, params);
  return result.rows;
}
