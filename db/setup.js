import { readFile } from "node:fs/promises";
import { pool } from "./pool.js";

await pool.query(await readFile(new URL("./schema.sql", import.meta.url), "utf8"));
console.log("Database tables are ready.");
await pool.end();
