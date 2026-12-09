"use client";

import { motion } from "framer-motion";
import { pageVariants } from "@/lib/motion";

/** Used from app/template.tsx so every route change fades and slides in. */
export function PageTransition({ children }: { children: React.ReactNode }) {
  return (
    <motion.div variants={pageVariants} initial="initial" animate="enter">
      {children}
    </motion.div>
  );
}
