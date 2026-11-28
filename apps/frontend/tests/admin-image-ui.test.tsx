import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import type { ReactNode } from "react";

import { ImageSelection } from "@/features/admin/components/ImageSelection";
import { SavedImageGallery } from "@/features/admin/components/SavedImageGallery";
import { EditorSection } from "@/features/admin/components/AdminEditorLayout";

const { renderToStaticMarkup: render } = createRequire(import.meta.url)(
  "react-dom/server",
) as { renderToStaticMarkup: (element: ReactNode) => string };
const registration = {
  name: "picture",
  onChange: async () => {},
  onBlur: async () => {},
  ref: () => {},
};

test("image selection separates queued files from saved gallery and exposes capacity/errors accessibly", () => {
  const html = render(
    <ImageSelection
      registration={registration}
      previews={[{ name: "front.png", url: "blob:fixture" }]}
      clear={() => {}}
      capacity={2}
      error="Choose 2 or fewer images."
    />,
  );
  assert.match(html, /type="file"/);
  assert.match(html, /multiple=""/);
  assert.match(html, /2 of 10 draft image slots available/);
  assert.match(html, /Review selection/);
  assert.match(html, /Clear selection/);
  assert.match(html, /front\.png/);
  assert.match(html, /aria-invalid="true"/);
  assert.match(html, /aria-describedby="[^"]+-help [^"]+-error"/);
  assert.match(html, /role="alert"/);
  const full = render(
    <ImageSelection
      registration={registration}
      previews={[]}
      clear={() => {}}
      capacity={0}
    />,
  );
  assert.match(full, /disabled=""/);
  assert.match(full, /All 10 image slots are filled/);
  assert.doesNotMatch(full, /Clear selection/);
});

test("saved gallery distinguishes main image, draft controls and publication states", () => {
  const images = [
    {
      id: "other",
      url: "/other.png",
      primary: false,
      state: "Saved privately",
    },
    { id: "main", url: "/main.png", primary: true, state: "Saved privately" },
  ];
  const draft = render(
    <SavedImageGallery images={images} makeMain={() => {}} remove={() => {}} />,
  );
  assert.ok(
    draft.indexOf('src="/main.png"') < draft.indexOf('src="/other.png"'),
  );
  assert.match(draft, /Main image/);
  assert.match(draft, /Make image 2 main/);
  assert.match(draft, /Remove saved image 1/);
  assert.match(draft, /Saved privately/);
  const live = render(
    <SavedImageGallery
      images={[
        { id: "attached", primary: true, state: "Attached" },
        { id: "uncertain", primary: false, state: "Needs review" },
      ]}
    />,
  );
  assert.match(live, /Attached/);
  assert.match(live, /Needs review/);
  assert.match(live, /Uploaded to product/);
  assert.doesNotMatch(live, /<button/);
});

test("empty image gallery has a purposeful next step and section saves remain scoped", () => {
  const empty = render(<SavedImageGallery images={[]} />);
  assert.match(empty, /Your product gallery starts here/);
  assert.match(empty, /Add clear product images below/);
  const section = render(
    <EditorSection
      title="Draft details"
      description="Saved separately from images."
      footer={<button>Save details</button>}
    >
      <label>
        Name
        <input />
      </label>
    </EditorSection>,
  );
  assert.match(section, /<h2[^>]*>Draft details<\/h2>/);
  assert.match(section, /Saved separately from images/);
  assert.match(section, /<button>Save details<\/button>/);
});
