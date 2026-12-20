import { Suspense } from "react";
import { Dashboard } from "@/_pages/dashboard";

export default function Page() {
  return (
    <Suspense fallback={<main>Загрузка…</main>}>
      <Dashboard />
    </Suspense>
  );
}
