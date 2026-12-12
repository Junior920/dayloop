"use client";

import { useState } from "react";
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

      setStatus("Saved.");
    } catch {
      setStatus("Upload failed. Try a smaller JPEG or PNG.");
    }
  }

  return (
    <div>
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
              void send(file);
            }
          }}
        />
      </label>

      <span role="status">{status}</span>
    </div>
  );
}
