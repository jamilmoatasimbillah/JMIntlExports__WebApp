import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import axios, { AxiosError, AxiosHeaders } from "axios";

import { validateImage, maxImageBytes } from "@/shared/utils/product-image";
import { AdminCatalogueApi } from "@/shared/api/admin-catalogue.api";
import { imageUploadGrantSchema } from "@/shared/api/image-upload.api";
import { ImageAttachUncertainError } from "@/shared/utils/admin-error";

const originalAdapter = axios.defaults.adapter;
afterEach(() => {
  axios.defaults.adapter = originalAdapter;
});
const grant = {
  upload_url: "https://storage.googleapis.com/ecommerce-quarantine-euw2/",
  fields: { key: "test-object", policy: "signed-policy" },
  object_name: "test-object",
  max_bytes: 30 * 1024 * 1024,
};
function ownership(config: { method?: string; url?: string }) {
  if (config.method !== "get") return undefined;
  return { data: config.url?.endsWith("/variants") ? [] : [{ id: "prod_test", title: "Product", type: "physical", status: "draft" }], meta: { current_page: 1, per_page: 25, total: config.url?.endsWith("/variants") ? 0 : 1 } };
}
const png = new File(
  [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])],
  "photo.png",
  { type: "image/png" },
);

test("pictures require supported MIME, matching bytes, and bounded nonempty content", async () => {
  assert.equal((await validateImage(png)).type, "image/png");
  await assert.rejects(
    validateImage(new File(["<svg/>"], "fake.png", { type: "image/png" })),
    /contents/,
  );
  await assert.rejects(
    validateImage(new File(["<svg/>"], "x.svg", { type: "image/svg+xml" })),
    /JPEG/,
  );
  await assert.rejects(
    validateImage(new File([], "empty.png", { type: "image/png" })),
    /15 MiB/,
  );
  await assert.rejects(
    validateImage(
      new File([new Uint8Array(maxImageBytes + 1)], "huge.png", {
        type: "image/png",
      }),
    ),
    /15 MiB/,
  );
});

test("signed upload destinations are restricted to the verified HTTPS bucket", () => {
  for (const url of [
    "http://storage.googleapis.com/ecommerce-quarantine-euw2/",
    "https://evil.example/ecommerce-quarantine-euw2/",
    "https://storage.googleapis.com/other/",
    "https://user@storage.googleapis.com/ecommerce-quarantine-euw2/",
  ]) {
    assert.equal(
      imageUploadGrantSchema.safeParse({ ...grant, upload_url: url }).success,
      false,
    );
  }
});

test("image upload sends multipart fields/file without credentials, then attaches with main-picture choice", async () => {
  const calls: string[] = [];
  axios.defaults.adapter = async (config) => {
    if (ownership(config)) return { data: ownership(config), config, status: 200, statusText: "OK", headers: new AxiosHeaders() };
    calls.push(config.url ?? "");
    let data: unknown = {};
    if (config.url?.endsWith("/upload-url")) {
      assert.equal(config.headers.Authorization, "Bearer private-token");
      data = grant;
    } else if (config.url?.startsWith("https://storage.googleapis.com/")) {
      assert.equal(config.headers.Authorization, undefined);
      assert.ok(config.data instanceof FormData);
      assert.equal(config.data.get("policy"), "signed-policy");
      assert.ok(config.data.get("file") instanceof File);
      assert.equal([...config.data.keys()].at(-1), "file");
      assert.equal(config.maxRedirects, 0);
    } else {
      assert.deepEqual(JSON.parse(config.data), {
        object_name: "test-object",
        is_thumbnail: false,
      });
    }
    return {
      data,
      config,
      status: 200,
      statusText: "OK",
      headers: new AxiosHeaders(),
    };
  };
  await new AdminCatalogueApi("private-token", "store_test").uploadImage(
    "prod_test",
    png,
    false,
  );
  assert.equal(calls.length, 3);
  assert.match(calls[2], /\/products\/prod_test\/images$/);
});

test("failed storage upload never attaches; an ambiguous attach returns a sanitized review error", async () => {
  let attach = 0;
  axios.defaults.adapter = async (config) => {
    if (ownership(config)) return { data: ownership(config), config, status: 200, statusText: "OK", headers: new AxiosHeaders() };
    if (config.url?.endsWith("/upload-url"))
      return {
        data: grant,
        config,
        status: 200,
        statusText: "OK",
        headers: new AxiosHeaders(),
      };
    if (config.url?.startsWith("https://storage.googleapis.com/"))
      throw new AxiosError("signed-policy-secret", "ERR_NETWORK", config);
    attach++;
    throw new Error("Unexpected attach");
  };
  await assert.rejects(
    new AdminCatalogueApi("private-token", "store_test").uploadImage(
      "prod_test",
      png,
      true,
    ),
    (error) => {
      assert.equal(String(error).includes("signed-policy"), false);
      return true;
    },
  );
  assert.equal(attach, 0);
  axios.defaults.adapter = async (config) => {
    if (ownership(config)) return { data: ownership(config), config, status: 200, statusText: "OK", headers: new AxiosHeaders() };
    if (config.url?.endsWith("/upload-url"))
      return {
        data: grant,
        config,
        status: 200,
        statusText: "OK",
        headers: new AxiosHeaders(),
      };
    if (config.url?.endsWith("/images"))
      throw new AxiosError("private-token", "ERR_NETWORK", config);
    return {
      data: {},
      config,
      status: 204,
      statusText: "OK",
      headers: new AxiosHeaders(),
    };
  };
  await assert.rejects(
    new AdminCatalogueApi("private-token", "store_test").uploadImage(
      "prod_test",
      png,
      true,
    ),
    (error) => {
      assert.ok(error instanceof ImageAttachUncertainError);
      assert.equal(String(error).includes("private-token"), false);
      return true;
    },
  );
});
