import assert from "node:assert/strict";
import { test } from "node:test";

import { logConnectionChecks } from "@/shared/startup/diagnostics";

test("startup probes run independently and redact thrown errors", async () => {
  const messages: string[] = [];
  const started: string[] = [];
  let release!: () => void;
  const waiting = new Promise<void>((resolve) => { release = resolve; });
  const run = logConnectionChecks([
    {
      service: "Database",
      guidance: "Check database settings.",
      check: async () => {
        started.push("database");
        await waiting;
      },
    },
    {
      service: "Management",
      guidance: "Check management settings.",
      check: () => {
        started.push("management");
        throw new Error("password=secret token=private https://user:password@host");
      },
    },
    {
      service: "Storefront",
      guidance: "Check channel settings.",
      check: async () => { started.push("storefront"); },
    },
  ], {
    info: (message) => messages.push(message),
    error: (message) => messages.push(message),
  });

  assert.deepEqual(started, ["database", "management", "storefront"]);
  release();
  await run;
  assert.equal(messages.length, 3);
  assert.ok(messages.includes("[startup] Database: connected."));
  assert.ok(messages.includes("[startup] Storefront: connected."));
  assert.ok(messages.includes("[startup] Management: connection check failed. Check management settings."));
  assert.doesNotMatch(messages.join("\n"), /secret|private|user:password/);
});

test("all unavailable services report failures without aborting startup", async () => {
  const failures: string[] = [];
  await logConnectionChecks(["Database", "Storefront", "Management"].map((service) => ({
    service,
    guidance: "Check configuration.",
    check: async () => { throw { credentials: "never log this" }; },
  })), {
    info: () => assert.fail("Unavailable service must not log success."),
    error: (message) => failures.push(message),
  });
  assert.equal(failures.length, 3);
  assert.ok(failures.every((message) => message.endsWith("Check configuration.")));
});
