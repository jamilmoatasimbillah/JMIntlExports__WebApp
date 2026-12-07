import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import { splitMigrationSql } from "@/shared/database/migrations";
import { migrationSql } from "@/shared/database/migration-dialect";

test("definer repair preserves every existing environment and immutable-history trigger", async () => {
  const sourceFiles = [
    "0005_independent_catalogue_inventory.sql",
    "0011_order_history_refund_followup.sql",
    "0013_application_environment.sql",
  ];
  const original = (
    await Promise.all(
      sourceFiles.map((name) =>
        readFile(new URL(`../migrations/${name}`, import.meta.url), "utf8"),
      ),
    )
  )
    .flatMap(splitMigrationSql)
    .filter((statement) => /^CREATE TRIGGER/.test(statement));
  const repair = await readFile(
    new URL(
      "../migrations/0015_rebind_integrity_trigger_definers.sql",
      import.meta.url,
    ),
    "utf8",
  );
  for (const engine of ["mysql", "mariadb"] as const) {
    const statements = splitMigrationSql(migrationSql(repair, engine));
    assert.equal(statements.length, original.length * 2);
    const normalized = statements
      .filter((statement) => /^CREATE/.test(statement))
      .map((statement) =>
        statement
          .replace("CREATE DEFINER=CURRENT_USER TRIGGER", "CREATE TRIGGER")
          .replace(/\s+/g, " "),
      )
      .sort();
    assert.deepEqual(
      normalized,
      original.map((statement) => statement.replace(/\s+/g, " ")).sort(),
    );
    assert.ok(
      statements.every(
        (statement) =>
          /^DROP TRIGGER IF EXISTS immutable_\w+$/.test(statement) ||
          /^CREATE DEFINER=CURRENT_USER TRIGGER/.test(statement),
      ),
    );
  }
});
