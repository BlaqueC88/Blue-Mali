import pg from "pg";

const { DATABASE_URL, DB_USER, DB_PASSWORD, DB_NAME, DB_SOCKET_DIR, DB_PORT } = process.env;

// DATABASE_URL (Neon, hosting) wins; otherwise use the local Termux socket.
export const pool = new pg.Pool(
  DATABASE_URL
    ? { connectionString: DATABASE_URL }
    : { user: DB_USER, password: DB_PASSWORD, database: DB_NAME, host: DB_SOCKET_DIR, port: Number(DB_PORT) || 5432 }
);
