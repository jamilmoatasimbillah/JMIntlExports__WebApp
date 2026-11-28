"use client";

import { useState } from "react";
import type { KeyboardEvent } from "react";

export function useGalleryLogic(images: string[]) {
  const [selected, setSelected] = useState("");
  const [failed, setFailed] = useState<Set<string>>(new Set());
  const visible = images.filter((url) => !failed.has(url));
  const index = Math.max(0, visible.indexOf(selected));
  const current = visible[index];
  function move(direction: number) {
    if (visible.length)
      setSelected(
        visible[(index + direction + visible.length) % visible.length],
      );
  }
  function keyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      move(event.key === "ArrowLeft" ? -1 : 1);
    }
  }
  return {
    visible,
    index,
    current,
    choose: setSelected,
    move,
    keyDown,
    fail: (url: string) => setFailed((previous) => new Set([...previous, url])),
  };
}
