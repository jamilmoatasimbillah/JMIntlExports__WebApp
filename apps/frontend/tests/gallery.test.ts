import assert from "node:assert/strict";
import { test } from "node:test";
import { productGalleryImages } from "@/shared/utils/product-gallery";
import { productSchema } from "@/shared/types/storefront";
import { validateImageSelection } from "@/shared/utils/product-image";

test("gallery keeps the main picture first, orders public images, and filters unsafe or duplicate media", () => {
  assert.deepEqual(
    productGalleryImages({
      thumbnail: "https://images.example/main.png",
      images: [
        { url: "https://images.example/third.png", order: 3, type: "image" },
        { url: "javascript:alert(1)", order: 0, type: "image" },
        {
          url: "https://user:password@images.example/private.png",
          order: 0,
          type: "image",
        },
        { url: "http://images.example/insecure.png", order: 0, type: "image" },
        { url: "https://images.example/video.mp4", order: 0, type: "video" },
        { url: "https://images.example/main.png", order: 1, type: "image" },
        { url: "https://images.example/second.png", order: 2, type: "image" },
        { url: "https://images.example/second.png", order: 2, type: "image" },
      ],
    }),
    [
      "https://images.example/main.png",
      "https://images.example/second.png",
      "https://images.example/third.png",
    ],
  );
  assert.deepEqual(productGalleryImages({ thumbnail: null, images: null }), []);
  assert.deepEqual(
    productGalleryImages({ thumbnail: "https://images.example/main.png" }),
    ["https://images.example/main.png"],
  );
});

test("public response parsing preserves gallery images and does not require them for legacy products", () => {
  const input = {
    id: "prod_test",
    title: "Product",
    subtitle: null,
    thumbnail: null,
    type: { value: "physical" },
    is_available: true,
    purchasable: true,
    custom_fields: [],
    images: [
      { url: "https://images.example/one.png", order: 0, type: "image" },
      { url: "https://images.example/two.png", order: 1, type: "image" },
    ],
  };
  assert.equal(productSchema.parse(input).images?.length, 2);
  const malformed = productSchema.parse({
    ...input,
    images: [null, { url: null }, input.images[1]],
  });
  assert.equal(malformed.purchasable, true);
  assert.deepEqual(productGalleryImages(malformed), [
    "https://images.example/two.png",
  ]);
  assert.deepEqual(
    productSchema.parse({ ...input, images: "invalid" }).images,
    [],
  );
  assert.equal(
    productSchema.parse({ ...input, images: undefined }).images,
    undefined,
  );
});

test("batch validation bounds each request selection and validates every file", () => {
  const file = new File(
    [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])],
    "picture.png",
    { type: "image/png" },
  );
  assert.doesNotThrow(() => validateImageSelection([file, file]));
  assert.throws(() => validateImageSelection([]), /1 and 10/);
  assert.throws(
    () => validateImageSelection(Array.from({ length: 11 }, () => file)),
    /1 and 10/,
  );
  assert.throws(
    () =>
      validateImageSelection([
        file,
        new File(["x"], "x.svg", { type: "image/svg+xml" }),
      ]),
    /JPEG/,
  );
});
