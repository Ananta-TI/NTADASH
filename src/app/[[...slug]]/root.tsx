"use client";

import dynamic from "next/dynamic";

/** The app reads localStorage and the local clock on first render, so it only renders in the browser. */
const App = dynamic(() => import("@/kit/boot").then((m) => m.Boot), { ssr: false });
export function Root() {
  return <App />;
}
