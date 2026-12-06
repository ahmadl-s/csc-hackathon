"use client";

import { Button } from "@/components/ui/button";

export default function DemoError({ reset }: { reset: () => void }) {
  return (
    <main className="page-width missing-page">
      <h1>The recorded demo scan is unavailable</h1>
      <p>The saved result could not be loaded. Try again in a moment.</p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
