import fs from "node:fs";
import path from "node:path";

const databaseUrl = process.env.DATABASE_URL ?? "file:./dev.db";

if (!databaseUrl.startsWith("file:")) {
  process.exit(0);
}

const rawPath = databaseUrl.slice("file:".length);

if (!rawPath || rawPath === ":memory:") {
  process.exit(0);
}

const resolvedPath = path.isAbsolute(rawPath)
  ? rawPath
  : path.resolve(process.cwd(), rawPath);

fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });

if (!fs.existsSync(resolvedPath)) {
  fs.closeSync(fs.openSync(resolvedPath, "w"));
  console.log(`Created SQLite database file at ${resolvedPath}`);
} else {
  console.log(`SQLite database file already exists at ${resolvedPath}`);
}
