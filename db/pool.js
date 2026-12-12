import pg from "pg";

const { DATABASE_URL, DB_USER, DB_PASSWORD, DB_NAME, DB_SOCKET_DIR, DB_PORT, DB_POOL_MAX } = process.env;

// Small pool: on Vercel every function instance has its own, and Neon limits connections.
const limits = { max: Number(DB_POOL_MAX) || 5, idleTimeoutMillis: 10_000 };

// DATABASE_URL (Neon, hosting) wins; otherwise use the local Termux socket.
export const pool = new pg.Pool(
  DATABASE_URL
    ? { connectionString: DATABASE_URL, ...limits }
    : { user: DB_USER, password: DB_PASSWORD, database: DB_NAME, host: DB_SOCKET_DIR, port: Number(DB_PORT) || 5432, ...limits }
);
