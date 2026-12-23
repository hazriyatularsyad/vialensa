// Spinner and Skeleton from shadcn/ui, copied so the project needs no shadcn setup.
// The text beside them is what screen readers hear; globals.css stops the motion for reduced-motion.
import { LoaderIcon } from "lucide-react";

export const Spinner = ({ className = "size-4" }: { className?: string }) => <LoaderIcon aria-hidden className={`shrink-0 animate-spin ${className}`} />;

export const Skeleton = ({ className = "" }: { className?: string }) => <div aria-hidden className={`animate-pulse rounded-[9px] bg-current/10 ${className}`} />;

export const Loading = ({ text, className = "" }: { text: string; className?: string }) => (
  <p role="status" className={`grid justify-items-center gap-3 text-center ${className}`}><Spinner className="size-8" />{text}</p>
);
