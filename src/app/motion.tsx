"use client";

import { motion, MotionConfig, useScroll, useTransform } from "motion/react";
import { useRef, type ReactNode } from "react";

/** Honors the visitor's "reduce motion" setting: fades stay, movement goes. */
export const Motion = ({ children }: { children: ReactNode }) => <MotionConfig reducedMotion="user">{children}</MotionConfig>;

/** Fades and lifts into place the first time it scrolls into view. */
export function Reveal({ as = "div", delay = 0, className, children }: { as?: "div" | "li"; delay?: number; className?: string; children: ReactNode }) {
  const Tag = motion[as];
  return (
    <Tag data-reveal className={className} initial={{ opacity: 0, y: 32 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </Tag>
  );
}

/** Drifts from `from` to `to` while its place in the page crosses the screen. */
export function Parallax({ from, to, className = "", inner = "", children }: { from: number | string; to: number | string; className?: string; inner?: string; children: ReactNode }) {
  // The outer box never moves, so it is what gets measured.
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [from, to]);
  return (
    <div ref={ref} className={className}>
      <motion.div style={{ y }} className={`motion-reduce:transform-none! ${inner}`}>{children}</motion.div>
    </div>
  );
}
