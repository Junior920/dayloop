"use client";

import Image from "next/image";
import { useState } from "react";

export default function Cover({
  url,
  first,
}: {
  url: string;
  first: boolean;
}) {
  const [ready, setReady] = useState(false);

  return (
    <Image
      fill
      unoptimized
      src={url}
      alt=""
      loading={first ? "eager" : "lazy"}
      style={{
        objectFit: "cover",
        opacity: ready ? 1 : 0,
      }}
      onLoad={() => setReady(true)}
      onError={() => setReady(false)}
    />
  );
}
