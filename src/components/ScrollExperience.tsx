"use client";

import { useState } from "react";
import { ArrowUp } from "lucide-react";
import {
  motion,
  AnimatePresence,
  useScroll,
  useSpring,
  useMotionValueEvent,
  useReducedMotion,
} from "motion/react";

export default function ScrollExperience() {
  const [visible, setVisible] = useState(false);
  const reducedMotion = useReducedMotion();

  const { scrollY, scrollYProgress } = useScroll();

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 35,
    restDelta: 0.001,
  });

  useMotionValueEvent(scrollY, "change", (latest) => {
    setVisible(latest > 400);
  });

  function backToTop() {
    window.scrollTo({
      top: 0,
      behavior: reducedMotion ? "instant" : "smooth",
    });
  }

  return (
    <>
      <motion.div
        className="dl-scroll-progress"
        style={{
          scaleX: reducedMotion
            ? scrollYProgress
            : smoothProgress,
        }}
        aria-hidden="true"
      />

      <AnimatePresence>
        {visible && (
          <motion.button
            type="button"
            className="dl-back-to-top"
            aria-label="Back to top"
            title="Back to top"
            initial={
              reducedMotion
                ? false
                : { opacity: 0, y: 18, scale: 0.85 }
            }
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
            }}
            exit={{
              opacity: 0,
              y: reducedMotion ? 0 : 18,
              scale: reducedMotion ? 1 : 0.85,
            }}
            transition={{
              duration: reducedMotion ? 0 : 0.3,
              ease: "easeOut",
            }}
            whileHover={
              reducedMotion ? undefined : { scale: 1.08 }
            }
            whileTap={
              reducedMotion ? undefined : { scale: 0.94 }
            }
            onClick={backToTop}
          >
            <ArrowUp aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}