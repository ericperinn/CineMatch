// Wraps `prisma migrate dev` because Prisma cannot describe the pgvector HNSW
// index in schema.prisma: every generated migration would otherwise include a
// DROP INDEX for it. We generate with --create-only, strip that statement and
// only then apply.
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const MANAGED_INDEXES = ["movies_embedding_hnsw_idx"];
const MIGRATIONS_DIR = path.join(__dirname, "..", "prisma", "migrations");

const prisma = (...args) =>
  execFileSync("npx", ["prisma", ...args], { stdio: "inherit", shell: process.platform === "win32" });

const listMigrations = () =>
  fs
    .readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

function stripManagedIndexDrops(sql) {
  const dropsManaged = (line) =>
    MANAGED_INDEXES.some((name) => new RegExp(`^DROP INDEX (IF EXISTS )?"?${name}"?;`).test(line.trim()));
  const lines = sql.split(/\r?\n/);
  const kept = lines.filter((line, i) => {
    if (dropsManaged(line)) return false;
    // Prisma puts a "-- DropIndex" header above each drop.
    if (line.trim() === "-- DropIndex" && dropsManaged(lines[i + 1] ?? "")) return false;
    return true;
  });
  return kept.join("\n");
}

const nameIndex = process.argv.indexOf("--name");
const name = nameIndex > -1 ? process.argv[nameIndex + 1] : undefined;
if (!name) {
  console.error("Usage: npm run prisma:migrate:dev -- --name <migration_name>");
  process.exit(1);
}

const before = new Set(listMigrations());
prisma("migrate", "dev", "--create-only", "--name", name);
const created = listMigrations().filter((dir) => !before.has(dir));

for (const dir of created) {
  const file = path.join(MIGRATIONS_DIR, dir, "migration.sql");
  const original = fs.readFileSync(file, "utf8");
  const cleaned = stripManagedIndexDrops(original);
  if (cleaned === original) continue;

  const hasStatements = cleaned.split("\n").some((line) => line.trim() && !line.trim().startsWith("--"));
  if (hasStatements) {
    fs.writeFileSync(file, cleaned);
    console.log(`Removed the drop of a raw-SQL index from ${dir}`);
  } else {
    fs.rmSync(path.join(MIGRATIONS_DIR, dir), { recursive: true });
    console.log(`${dir} only dropped a raw-SQL index; deleted it`);
  }
}

prisma("migrate", "deploy");
prisma("generate");
