import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import axios, { AxiosError, AxiosHeaders } from "axios";

import { ApiConnectionError } from "@/shared/api/_base.api";
import { getHostingerApi } from "@/shared/api/hostinger.api";

const originalAdapter = axios.defaults.adapter;
const originalToken = process.env.HOSTINGER_API_TOKEN;
const originalStoreId = process.env.HOSTINGER_STORE_ID;

afterEach(() => {
  axios.defaults.adapter = originalAdapter;

  for (const [key, value] of [
    ["HOSTINGER_API_TOKEN", originalToken],
    ["HOSTINGER_STORE_ID", originalStoreId],
  ] as const) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
});

test("selects the explicit store across account pagination", async () => {
  process.env.HOSTINGER_API_TOKEN = "test-token";
  process.env.HOSTINGER_STORE_ID = "target-store";
  const requestedPages: number[] = [];

  axios.defaults.adapter = async (config) => {
    const page = Number(config.params.page);
    requestedPages.push(page);

    return {
      config,
      status: 200,
      statusText: "OK",
      headers: new AxiosHeaders(),
      data: {
        data: [{ id: page === 1 ? "other-store" : "target-store", name: "Test store" }],
        meta: { current_page: page, per_page: 1, total: 2 },
      },
    };
  };

  assert.equal((await getHostingerApi().getConfiguredStore()).id, "target-store");
  assert.deepEqual(requestedPages, [1, 2]);
});

test("discards secret-bearing Axios errors while retaining HTTP status", async () => {
  process.env.HOSTINGER_API_TOKEN = "private-test-token";
  process.env.HOSTINGER_STORE_ID = "target-store";

  axios.defaults.adapter = async (config) => {
    throw new AxiosError("private-test-token", "ERR_BAD_REQUEST", config, undefined, {
      config,
      status: 401,
      statusText: "Unauthorized",
      headers: new AxiosHeaders(),
      data: { message: "private-test-token" },
    });
  };

  await assert.rejects(getHostingerApi().getConfiguredStore(), (error: unknown) => {
    assert.ok(error instanceof ApiConnectionError);
    assert.equal(error.status, 401);
    assert.equal("config" in error, false);
    assert.equal("response" in error, false);
    assert.equal("cause" in error, false);
    assert.equal(JSON.stringify(error).includes("private-test-token"), false);
    assert.equal(String(error).includes("private-test-token"), false);

    return true;
  });
});

test("requires explicit credentials and store selection before making a request", async () => {
  delete process.env.HOSTINGER_API_TOKEN;
  assert.throws(() => getHostingerApi(), /HOSTINGER_API_TOKEN is required/);

  process.env.HOSTINGER_API_TOKEN = "test-token";
  delete process.env.HOSTINGER_STORE_ID;
  let requested = false;

  axios.defaults.adapter = async () => {
    requested = true;
    throw new Error("Unexpected request");
  };

  await assert.rejects(getHostingerApi().getConfiguredStore(), /HOSTINGER_STORE_ID is required/);
  assert.equal(requested, false);
});

test("retains only allowlisted network codes without exposing provider request data", async () => {
  process.env.HOSTINGER_API_TOKEN = "private-network-token";
  process.env.HOSTINGER_STORE_ID = "target-store";
  for (const [code, expected] of [["ECONNABORTED", "ECONNABORTED"], ["private-network-token", undefined]] as const) {
    axios.defaults.adapter = async (config) => { throw new AxiosError("private-network-token", code, config); };
    await assert.rejects(getHostingerApi().getConfiguredStore(), (error: unknown) => {
      assert.ok(error instanceof ApiConnectionError);
      assert.equal(error.code, expected);
      assert.equal(JSON.stringify(error).includes("private-network-token"), false);
      assert.equal(String(error).includes("private-network-token"), false);
      return true;
    });
  }
});
