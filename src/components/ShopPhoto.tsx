"use client";

import Image from "next/image";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

export default function ShopPhoto({
  label,
  upload,
}: {
  label: string;
  upload: (body: FormData) => Promise<boolean>;
}) {
  const [status, setStatus] = useState("");
  const router = useRouter();
  const [draft, choose] = useState<{ file: File; url: string } | null>(null);
  const busy = status === "Uploading…";
  useEffect(() => {
    const url = draft?.url;
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [draft]);

  async function send(file: File) {
    setStatus("Uploading…");

    try {
      if (file.size > 12000000) {
        throw Error();
      }

      const image = await createImageBitmap(file);

      const canvas = document.createElement("canvas");

      const scale = Math.min(1, 1600 / Math.max(image.width, image.height));

      canvas.width = Math.max(1, Math.round(image.width * scale));

      canvas.height = Math.max(1, Math.round(image.height * scale));

      canvas
        .getContext("2d")!
        .drawImage(image, 0, 0, canvas.width, canvas.height);

      image.close();

      const blob = await new Promise<Blob | null>((done) =>
        canvas.toBlob(done, "image/webp", 0.82),
      );

      if (!blob || blob.size > 800000) {
        throw Error();
      }

      const body = new FormData();

      body.set("photo", blob, "photo.webp");

      if (!(await upload(body))) {
        setStatus("Upload failed. Check your connection and storage settings.");

        return;
      }

      router.refresh();

      choose(null);
      setStatus("Saved.");
    } catch {
      setStatus("Upload failed. Try a smaller JPEG or PNG.");
    }
  }

  return (
    <div className="d70Upload" aria-busy={busy}>
      <label className="block">
        {label}

        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={status === "Uploading…"}
          className="block w-full text-sm file:mr-2 file:rounded-full file:bg-stone-200 file:p-2"
          onChange={(e) => {
            const file = e.target.files?.[0];

            e.target.value = "";

            if (file) {
              choose(null);
              if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 12000000) {
                setStatus("Choose a JPEG, PNG or WebP up to 12 MB.");
                return;
              }
              setStatus("");
              choose({ file, url: URL.createObjectURL(file) });
            }
          }}
        />
      </label>

      {draft ? (
        <>
          <Image unoptimized width={400} height={180} src={draft.url} alt={label + " preview"} />
          <div>
            <button type="button" className="btn solid" disabled={busy}
              onClick={() => void send(draft.file)}>{busy ? "Saving…" : "Save photo"}</button>
            <button type="button" className="btn outline" disabled={busy}
              onClick={() => { choose(null); setStatus(""); }}>Discard</button>
          </div>
        </>
      ) : <small>JPEG, PNG or WebP · Up to 12 MB</small>}
      <span role="status">{status}</span>
    </div>
  );
}
