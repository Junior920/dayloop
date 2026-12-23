"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  motion,
  useScroll,
  useTransform,
  useReducedMotion,
} from "motion/react";

export default function CinematicClosing() {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });

  const imageY = useTransform(
    scrollYProgress,
    [0, 1],
    ["-7%", "7%"]
  );

  const imageScale = useTransform(
    scrollYProgress,
    [0, 0.5, 1],
    [1.12, 1.04, 1.12]
  );

  const contentY = useTransform(
    scrollYProgress,
    [0, 0.5, 1],
    [24, 0, -24]
  );

  return (
    <section
      ref={ref}
      className="dl-cinematic-closing"
      aria-labelledby="closing-heading"
    >
      <motion.div
        className="dl-cinematic-image"
        style={{
          y: reduced ? 0 : imageY,
          scale: reduced ? 1 : imageScale,
        }}
      >
        <Image
          src="/images/brand/background-accra.webp"
          alt=""
          fill
          sizes="100vw"
          className="dl-cinematic-photo"
        />
      </motion.div>

      <div className="dl-cinematic-overlay" />

      <div
        className="dl-cinematic-glow"
        aria-hidden="true"
      />

      <motion.div
        className="wrap dl-cinematic-content"
        style={{ y: reduced ? 0 : contentY }}
      >
        <motion.h2
          id="closing-heading"
          initial={
            reduced ? false : { opacity: 0, y: 35 }
          }
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{
            duration: reduced ? 0 : 0.9,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          Your day<br />
          <em>belongs to you.</em>
        </motion.h2>

        <motion.p
          initial={
            reduced ? false : { opacity: 0, y: 20 }
          }
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{
            duration: reduced ? 0 : 0.7,
            delay: reduced ? 0 : 0.15,
          }}
        >
          Spend less time waiting and more time living.
          Discover a better way to plan your next visit.
        </motion.p>

        <motion.div
          initial={
            reduced ? false : { opacity: 0, y: 18 }
          }
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{
            duration: reduced ? 0 : 0.7,
            delay: reduced ? 0 : 0.3,
          }}
        >
          <div className="dl-v3-closing-actions">
  <Link href="/discover" className="btn accent">
    Find a business
  </Link>

  <Link href="/sign-in" className="btn dl-v3-closing-business">
    List your business
  </Link>
</div>
        </motion.div>
      </motion.div>
    </section>
  );
}