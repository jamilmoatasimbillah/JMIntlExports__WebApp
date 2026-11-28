import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import {
  getDraft,
  saveDraft,
  saveDraftImage,
  setDraftPrimary,
  removeDraftPicture,
} from "@/shared/database/drafts";
import { publishDraft } from "@/shared/database/publish-draft";
import { serveDraftImage } from "@/features/admin/draft-image";
import { ImageAttachUncertainError } from "@/shared/utils/admin-error";
import nextHeaders from "next/headers";
import axios, { AxiosHeaders } from "axios";

import { getPostgresPool, closePostgresPool } from "@/shared/database/postgres";
import { hashPassword, hashToken } from "@/shared/auth/password";
import {
  login,
  logout,
  currentAdmin,
  requireAdmin,
  assertSameOrigin,
} from "@/shared/auth/session";
import {
  listCategories,
  saveCategory,
  assignCategories,
  deleteCategory,
} from "@/shared/database/categories";
import {
  productAction,
  createProductAction,
  updateProductAction,
  updateVariantAction,
  assignCategoriesAction,
  publishDraftAction,
  uploadDraftImageAction,
  uploadProductImageAction,
} from "@/features/admin/actions";

// Only run against an explicitly opted-in disposable database.
test(
  "isolated database: session lifecycle, authorization, throttling, category integrity, and safe writes",
  { skip: process.env.ADMIN_TEST_DATABASE !== "1" },
  async (t) => {
    assert.equal(process.env.PGDATABASE, "issu5_test");
    const pool = getPostgresPool();
    const jar = new Map<string, string>();
    let origin = "http://localhost:3055";
    let cookieOptions: Record<string, unknown> = {};
    process.env.ADMIN_ORIGIN = origin;
    const cookieJar = {
      get: (name: string) =>
        jar.has(name) ? { name, value: jar.get(name)! } : undefined,
      set: (name: string, value: string, options: Record<string, unknown>) => {
        jar.set(name, value);
        cookieOptions = options;
      },
    };
    t.mock.method(nextHeaders, "cookies", async () => cookieJar);
    t.mock.method(nextHeaders, "headers", async () => new Headers({ origin }));
    const accountId = randomUUID();
    const email = `admin-${randomUUID()}@example.test`;
    const password = "test-password-long-enough";
    const originalAdapter = axios.defaults.adapter;
    process.env.HOSTINGER_API_TOKEN = "fixture-only";
    process.env.HOSTINGER_STORE_ID = "store_test";
    process.env.HOSTINGER_SALES_CHANNEL_ID = "scha_test";

    try {
      await pool.query(
        "TRUNCATE product_drafts, admin_product_creations, admin_login_attempts, admin_sessions, admin_accounts, product_category_links, product_categories CASCADE",
      );
      await pool.query(
        "INSERT INTO admin_accounts(id,email,password_hash) VALUES($1,$2,$3)",
        [accountId, email, await hashPassword(password)],
      );
      await assert.rejects(requireAdmin(), /session has expired/);
      assert.equal(
        (await uploadProductImageAction("prod_test", new FormData())).ok,
        false,
      );
      assert.equal(
        (
          await serveDraftImage(new Request("http://localhost:3055"), {
            params: Promise.resolve({ id: randomUUID() }),
          })
        ).status,
        401,
      );
      assert.equal((await productAction("prod_test")).ok, false);
      assert.equal(
        (
          await updateProductAction(
            "prod_test",
            "invalid",
            { name: "No", description: "", status: "draft" },
            false,
          )
        ).ok,
        false,
      );
      origin = "https://attacker.example";
      await assert.rejects(assertSameOrigin(), /could not be verified/);
      origin = process.env.ADMIN_ORIGIN;
      await assert.rejects(
        login({ email, password: "wrong" }),
        /Invalid email or password/,
      );
      await login({ email, password });
      assert.equal(cookieOptions.httpOnly, true);
      assert.equal(cookieOptions.sameSite, "lax");
      assert.equal(cookieOptions.maxAge, 8 * 60 * 60);
      const cookie = jar.get("jm_admin")!;
      const stored = await pool.query(
        "SELECT token_hash, expires_at FROM admin_sessions WHERE account_id=$1",
        [accountId],
      );
      assert.equal(stored.rows[0].token_hash, hashToken(cookie));
      assert.notEqual(stored.rows[0].token_hash, cookie);
      assert.equal((await currentAdmin())?.id, accountId);
      await pool.query(
        "UPDATE admin_sessions SET expires_at=now()-interval '1 second'",
      );
      assert.equal(await currentAdmin(), null);
      await login({ email, password });
      assert.notEqual(jar.get("jm_admin"), cookie);

      await saveCategory(undefined, { name: "Nuts", slug: "nuts" });
      await assert.rejects(
        saveCategory(undefined, { name: "Duplicate", slug: "nuts" }),
        /already in use/,
      );
      const category = (await listCategories())[0];
      await assignCategories("prod_test", [category.id]);
      assert.deepEqual((await listCategories())[0].product_ids, ["prod_test"]);
      await assert.rejects(
        assignCategories("prod_test", [randomUUID()]),
        /could not be saved/,
      );
      assert.deepEqual(
        (await listCategories())[0].product_ids,
        ["prod_test"],
        "failed replacement rolls back",
      );
      await saveCategory(category.id, {
        name: "Premium nuts",
        slug: "premium-nuts",
      });
      assert.equal((await listCategories())[0].id, category.id);

      let creates = 0;
      let writes = 0;
      let stock = 10;
      const product = () => ({
        id: "prod_test",
        title: "Fixture",
        type: "physical",
        status: "published",
        variants: [
          {
            id: "variant_test",
            title: "Default",
            sku: null,
            inventory_quantity: stock,
            manage_inventory: true,
            prices: [{ amount: 100, sale_amount: null, currency_code: "inr" }],
          },
        ],
      });
      axios.defaults.adapter = async (config) => {
        let data: unknown;
        if (config.method === "patch") {
          writes++;
          data = {};
        } else if (config.url?.endsWith("/physical")) {
          creates++;
          data = { product: { id: "prod_test" } };
        } else if (config.url?.endsWith("/metadata"))
          data = {
            store: {
              default_currency_code: "inr",
              has_payment_methods: true,
              is_test_payment_enabled: false,
            },
          };
        else if (config.url?.startsWith("/channels/"))
          data = { data: [], count: 0, offset: 0, limit: 12 };
        else if (config.url?.endsWith("/variants"))
          data = {
            data: product().variants,
            meta: { current_page: 1, per_page: 50, total: 1 },
          };
        else
          data = {
            data: [product()],
            meta: { current_page: 1, per_page: 50, total: 1 },
          };
        return {
          data,
          config,
          status: 200,
          statusText: "OK",
          headers: new AxiosHeaders(),
        };
      };
      const loaded = await productAction("prod_test");
      assert.ok(loaded.ok);
      stock = 9;
      const stale = await updateProductAction(
        "prod_test",
        loaded.data.revision,
        { name: "New", description: "", status: "draft" },
        false,
      );
      assert.equal(stale.ok, false);
      assert.equal(writes, 0);
      const staleVariant = await updateVariantAction(
        "prod_test",
        loaded.data.revision,
        {
          id: "variant_test",
          inventoryQuantity: "10",
          manageInventory: true,
          prices: [{ currency: "INR", amount: "1", sale: "" }],
        },
      );
      assert.equal(staleVariant.ok, false);
      assert.equal(writes, 0);
      const requestId = randomUUID();
      const creation = {
        requestId,
        name: "Fixture",
        description: "",
        price: "1",
      };
      const created = await createProductAction(creation);
      assert.ok(created.ok);
      assert.ok((await createProductAction(creation)).ok);
      assert.equal(
        creates,
        0,
        "saving a draft never creates or publishes a remote product",
      );
      assert.equal((await getDraft(requestId)).product_id, null);
      const published = await publishDraftAction(
        requestId,
        created.data.revision,
      );
      assert.ok(published.ok);
      assert.ok(
        (await publishDraftAction(requestId, created.data.revision)).ok,
      );
      assert.equal(creates, 1, "explicit publication creates exactly once");
      const partial = await assignCategoriesAction("prod_test", [randomUUID()]);
      assert.equal(partial.ok, false);
      assert.equal(creates, 1);
      const uncertainId = randomUUID();
      const uncertainDraft = await createProductAction({
        ...creation,
        requestId: uncertainId,
      });
      assert.ok(uncertainDraft.ok);
      await pool.query(
        "INSERT INTO admin_product_creations(request_id,account_id,state) VALUES($1,$2,'pending')",
        [uncertainId, accountId],
      );
      assert.equal(
        (await publishDraftAction(uncertainId, uncertainDraft.data.revision))
          .ok,
        false,
      );
      assert.equal(creates, 1);

      // Saved pictures stay private and are not sent to Hostinger while editing a draft.
      const pictureId = randomUUID();
      let photoDraft = await saveDraft(pictureId, null, {
        name: "Picture draft",
        description: "",
        price: "1",
        currency: "inr",
      });
      const file = new File(
        [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])],
        "fixture.png",
        { type: "image/png" },
      );
      const data = new FormData();
      data.set("picture", file);
      const photo = await uploadDraftImageAction(
        pictureId,
        photoDraft.revision,
        data,
      );
      assert.ok(photo.ok);
      photoDraft = photo.data;
      const response = await serveDraftImage(
        new Request("http://localhost:3055"),
        { params: Promise.resolve({ id: pictureId }) },
      );
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("Cache-Control"), "private, no-store");
      assert.equal(response.headers.get("Content-Type"), "image/png");
      assert.equal(creates, 1);
      let draftCreates = 0;
      let imageAttempts = 0;
      const api = {
        create: async () => {
          draftCreates++;
          return "prod_picture";
        },
        uploadImage: async () => {
          imageAttempts++;
          if (imageAttempts === 1) throw new Error("storage failed");
        },
      };
      const first = await publishDraft(
        pool,
        api,
        pictureId,
        photoDraft.revision,
        accountId,
      );
      assert.equal(first.productId, "prod_picture");
      assert.ok(first.imageError);
      assert.equal((await getDraft(pictureId)).product_id, "prod_picture");
      const retried = await publishDraft(
        pool,
        api,
        pictureId,
        photoDraft.revision,
        accountId,
      );
      assert.equal(retried.imageError, undefined);
      assert.equal(draftCreates, 1);
      assert.equal(imageAttempts, 2);
      assert.equal(
        (await getDraft(pictureId)).has_image,
        false,
        "uploaded draft bytes are released after confirmed attachment",
      );
      await assert.rejects(
        saveDraft(pictureId, photoDraft.revision, {
          name: "No",
          description: "",
          price: "1",
          currency: "inr",
        }),
        /Publication has started/,
      );

      const ambiguousId = randomUUID();
      let ambiguous = await saveDraft(ambiguousId, null, {
        name: "Ambiguous picture",
        description: "",
        price: "1",
        currency: "inr",
      });
      ambiguous = await saveDraftImage(
        ambiguousId,
        ambiguous.revision,
        new Uint8Array(await file.arrayBuffer()),
        file.type,
      );
      let attachAttempts = 0;
      const ambiguousApi = {
        create: async () => "prod_ambiguous",
        uploadImage: async () => {
          attachAttempts++;
          throw new ImageAttachUncertainError(
            "Check uploaded pictures before retrying.",
          );
        },
      };
      assert.ok(
        (
          await publishDraft(
            pool,
            ambiguousApi,
            ambiguousId,
            ambiguous.revision,
            accountId,
          )
        ).imageError,
      );
      assert.ok(
        (
          await publishDraft(
            pool,
            ambiguousApi,
            ambiguousId,
            ambiguous.revision,
            accountId,
          )
        ).imageError,
      );
      assert.equal(
        attachAttempts,
        1,
        "uncertain attachments are not blindly repeated",
      );

      let gallery = await saveDraft(randomUUID(), null, {
        name: "Multiple pictures",
        description: "",
        price: "2",
        currency: "inr",
      });
      for (let n = 0; n < 3; n++)
        gallery = await saveDraftImage(
          gallery.id,
          gallery.revision,
          new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, n]),
          "image/png",
        );
      assert.equal(gallery.images.length, 3);
      assert.equal(
        gallery.images.filter((image) => image.is_primary).length,
        1,
      );
      const oldRevision = gallery.revision;
      gallery = await setDraftPrimary(
        gallery.id,
        gallery.revision,
        gallery.images[1].id,
      );
      assert.equal(gallery.images[1].is_primary, true);
      await assert.rejects(
        removeDraftPicture(gallery.id, oldRevision, gallery.images[0].id),
        /Draft changed/,
      );
      const deletedId = gallery.images[2].id;
      gallery = await removeDraftPicture(
        gallery.id,
        gallery.revision,
        deletedId,
      );
      assert.equal(gallery.images.length, 2);
      gallery = await saveDraftImage(
        gallery.id,
        gallery.revision,
        new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 3]),
        "image/png",
      );
      const forbiddenPreview = await serveDraftImage(
        new Request(
          `http://localhost:3055/admin/drafts/${gallery.id}/image?image=${photoDraft.images[0].id}`,
        ),
        { params: Promise.resolve({ id: gallery.id }) },
      );
      assert.equal(
        forbiddenPreview.status,
        404,
        "a picture id cannot cross draft boundaries",
      );
      const uploadedMain: boolean[] = [];
      let galleryCreates = 0;
      let failSecond = true;
      const galleryApi = {
        create: async () => {
          galleryCreates++;
          return "prod_gallery";
        },
        uploadImage: async (_id: string, _file: File, primary: boolean) => {
          uploadedMain.push(primary);
          if (!primary && failSecond) {
            failSecond = false;
            throw new Error("storage interrupted");
          }
        },
      };
      const mainResult = await publishDraft(
        pool,
        galleryApi,
        gallery.id,
        gallery.revision,
        accountId,
      );
      assert.equal(
        mainResult.remainingPictures,
        2,
        "one confirmed picture is attached per request",
      );
      assert.equal(
        (await getDraft(gallery.id)).images.filter(
          (image) => image.state === "attached",
        ).length,
        1,
      );
      assert.ok(
        (
          await publishDraft(
            pool,
            galleryApi,
            gallery.id,
            gallery.revision,
            accountId,
          )
        ).imageError,
      );
      assert.equal(
        (
          await publishDraft(
            pool,
            galleryApi,
            gallery.id,
            gallery.revision,
            accountId,
          )
        ).remainingPictures,
        1,
      );
      assert.equal(
        (
          await publishDraft(
            pool,
            galleryApi,
            gallery.id,
            gallery.revision,
            accountId,
          )
        ).remainingPictures,
        0,
      );
      assert.deepEqual(
        uploadedMain,
        [true, false, false, false],
        "retries skip the confirmed main picture",
      );
      assert.equal(galleryCreates, 1);
      assert.equal((await getDraft(gallery.id)).has_image, false);
      await assert.rejects(
        removeDraftPicture(gallery.id, gallery.revision, gallery.images[0].id),
        /Publication has started/,
      );
      let limited = await saveDraft(randomUUID(), null, {
        name: "Bounded gallery",
        description: "",
        price: "1",
        currency: "inr",
      });
      for (let n = 0; n < 10; n++)
        limited = await saveDraftImage(
          limited.id,
          limited.revision,
          new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
          "image/png",
        );
      await assert.rejects(
        saveDraftImage(
          limited.id,
          limited.revision,
          new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
          "image/png",
        ),
        /10 pictures/,
      );
      const previousPrimary = limited.images.find((image) => image.is_primary)!;
      limited = await removeDraftPicture(
        limited.id,
        limited.revision,
        previousPrimary.id,
      );
      assert.equal(limited.images.length, 9);
      assert.equal(
        limited.images.filter((image) => image.is_primary).length,
        1,
      );
      const raced = await saveDraft(randomUUID(), null, {
        name: "Concurrent draft",
        description: "",
        price: "1",
        currency: "inr",
      });
      let signalStart!: () => void;
      let finishCreate!: () => void;
      const started = new Promise<void>((resolve) => {
        signalStart = resolve;
      });
      const gate = new Promise<void>((resolve) => {
        finishCreate = resolve;
      });
      let racedCreates = 0;
      const racingApi = {
        create: async () => {
          racedCreates++;
          signalStart();
          await gate;
          return "prod_raced";
        },
        uploadImage: async () => {},
      };
      const firstPublish = publishDraft(
        pool,
        racingApi,
        raced.id,
        raced.revision,
        accountId,
      );
      await started;
      await assert.rejects(
        publishDraft(pool, racingApi, raced.id, raced.revision, accountId),
        /being saved or published/,
      );
      finishCreate();
      await firstPublish;
      assert.equal(racedCreates, 1);
      const lost = await saveDraft(randomUUID(), null, {
        name: "Lost publication response",
        description: "",
        price: "1",
        currency: "inr",
      });
      let lostCreates = 0;
      const lostApi = {
        create: async () => {
          lostCreates++;
          throw new Error("response lost");
        },
        uploadImage: async () => {},
      };
      await assert.rejects(
        publishDraft(pool, lostApi, lost.id, lost.revision, accountId),
        /could not be confirmed/,
      );
      await assert.rejects(
        publishDraft(pool, lostApi, lost.id, lost.revision, accountId),
        /may already have reached/,
      );
      assert.equal(
        lostCreates,
        1,
        "an ambiguous creation response cannot cause a second remote create",
      );

      await deleteCategory(category.id);
      assert.equal((await listCategories()).length, 0);
      assert.equal(
        (await pool.query("SELECT 1 FROM product_category_links")).rowCount,
        0,
      );
      const revokedCookie = jar.get("jm_admin")!;
      await logout();
      jar.set("jm_admin", revokedCookie);
      assert.equal(
        await currentAdmin(),
        null,
        "a revoked token cannot be replayed",
      );
      await login({ email, password });
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query(
          "UPDATE admin_accounts SET password_hash=$1 WHERE id=$2",
          [await hashPassword("changed-test-password"), accountId],
        );
        await client.query("DELETE FROM admin_sessions WHERE account_id=$1", [
          accountId,
        ]);
        await client.query("COMMIT");
      } finally {
        client.release();
      }
      assert.equal(
        await currentAdmin(),
        null,
        "password reset invalidates old sessions",
      );
      await pool.query("DELETE FROM admin_login_attempts");
      for (let i = 0; i < 5; i++)
        await assert.rejects(login({ email, password: "wrong" }), /Invalid/);
      await assert.rejects(login({ email, password }), /Too many/);
    } finally {
      axios.defaults.adapter = originalAdapter;
      await closePostgresPool();
    }
  },
);
