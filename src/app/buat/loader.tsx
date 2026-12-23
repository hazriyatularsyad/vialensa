"use client";

import dynamic from "next/dynamic";

// The draft lives in this tab's sessionStorage and the step in the URL hash, neither of which the server has.
export const Loader = dynamic(() => import("./wizard").then((m) => m.Wizard), { ssr: false, loading: () => <p role="status" className="m-auto">Memuat...</p> });
