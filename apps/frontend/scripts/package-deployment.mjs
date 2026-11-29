import { execFileSync } from "node:child_process";
import { cpSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const appDirectory = fileURLToPath(new URL("..", import.meta.url));
const { version } = JSON.parse(readFileSync(path.join(appDirectory, "package.json"), "utf8"));

if (typeof version !== "string" || !/^[0-9][0-9A-Za-z.+-]*$/.test(version)) {
  throw new Error("package.json must contain a filename-safe version.");
}

const outputDirectory = path.join(appDirectory, "output");
const archive = path.join(outputDirectory, `jmintl-frontend-v${version}.zip`);
const temporaryDirectory = mkdtempSync(path.join(tmpdir(), "jmintl-package-"));
const stage = path.join(temporaryDirectory, "source");

// Keep the archive independent of local environments, builds, and infrastructure.
const entries = [
  "package.json",
  "package-lock.json",
  ".npmrc",
  "next.config.mjs",
  "tsconfig.json",
  "postcss.config.mjs",
  "eslint.config.mjs",
  "server.cjs",
  "deployment.env.example",
  "src",
  "public",
  "scripts",
  "migrations",
  "legacy-postgres",
  "wiki",
];

try {
  mkdirSync(stage);

  for (const entry of entries) {
    cpSync(path.join(appDirectory, entry), path.join(stage, entry), {
      recursive: true,
      filter(source) {
        const name = path.basename(source);

        if (name.startsWith(".env") || [".DS_Store", ".git", "node_modules", ".next", "output"].includes(name)) {
          return false;
        }

        if (lstatSync(source).isSymbolicLink()) {
          throw new Error(`Cannot package symbolic link: ${source}`);
        }

        return true;
      },
    });
  }

  writeFileSync(
    path.join(stage, "README.md"),
    readFileSync(path.join(appDirectory, "wiki/deployment/README.md"), "utf8")
      .replace("../admin/README.md", "wiki/admin/README.md")
      .replace("../migrations/README.md", "wiki/migrations/README.md"),
  );
  execFileSync("zip", ["-qr", path.join(temporaryDirectory, "upload.zip"), "."], {
    cwd: stage,
    stdio: "inherit",
    env: { ...process.env, COPYFILE_DISABLE: "1" },
  });
  mkdirSync(outputDirectory, { recursive: true });
  cpSync(path.join(temporaryDirectory, "upload.zip"), `${archive}.tmp`);
  renameSync(`${archive}.tmp`, archive);
  process.stdout.write(`Upload package: ${archive}\n`);
} finally {
  rmSync(temporaryDirectory, { recursive: true, force: true });
}
