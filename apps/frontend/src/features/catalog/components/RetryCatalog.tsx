"use client";

import { Button } from "@/shared/ui/atoms/Button";

export function RetryCatalog() {
  return (
    <Button type="button" onClick={() => window.location.reload()} className="mt-5">
      Try again
    </Button>
  );
}
