import { cpSync } from "node:fs";

// Standalone output does not include public assets or compiled styles by default.
cpSync("public", ".next/standalone/public", { recursive: true });
cpSync(".next/static", ".next/standalone/.next/static", { recursive: true });
