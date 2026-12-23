"use client";

import dynamic from "next/dynamic";
import { Loading } from "@/app/spinner";

// The draft lives in this tab's sessionStorage and the step in the URL hash, neither of which the server has.
export const Loader = dynamic(() => import("./wizard").then((m) => m.Wizard), { ssr: false, loading: () => <Loading text="Memuat..." className="m-auto" /> });
