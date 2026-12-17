"use client";
import { useState, useRef } from "react";
import { ImagePlus, ArrowUpRight, X, EyeOff } from "lucide-react";
import Brand from "../Brand";

function Slot({
  index,
  onBusy,
}: {
  index: number;
  onBusy: (busy: boolean) => void;
}) {
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const side = index ? "B" : "A";
  function clear() {
    setPreview("");
    setError("");
    if (input.current) input.current.value = "";
  }
  async function load(file: File) {
    setBusy(true);
    onBusy(true);
    setError("");
    try {
      if (
        !["image/png", "image/webp"].includes(file.type) ||
        file.size > 4 * 1024 * 1024
      )
        throw Error("Choose a PNG or WebP up to 4 MB.");
      const image = await createImageBitmap(file);
      try {
        if (
          Math.max(image.width, image.height) > 4096 ||
          image.width * image.height > 6000000
        )
          throw Error("Maximum 6 megapixels and 4096 px per side.");
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        canvas
          .getContext("2d")!
          .drawImage(image, 0, 0, canvas.width, canvas.height);
        setPreview(canvas.toDataURL("image/webp", 0.9));
      } finally {
        image.close();
      }
    } catch (e) {
      clear();
      setError(
        e instanceof Error ? e.message : "Unable to preview this image."
      );
    } finally {
      setBusy(false);
      onBusy(false);
    }
  }
  return (
    <article className="slot">
      <h2>
        Design {side}
        {preview && (
          <button type="button" onClick={clear} aria-label={"Remove " + side}>
            <X size={17} />
            Remove
          </button>
        )}
      </h2>
      <label className="upload">
        <input
          ref={input}
          aria-label={"Screenshot " + side}
          type="file"
          name={"image" + index}
          accept="image/png,image/webp"
          required
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void load(file);
          }}
        />
        {preview ? (
          <img src={preview} alt={"Preview " + side} />
        ) : (
          <>
            <ImagePlus size={30} />
            {busy ? "Preparing preview…" : "Choose screenshot"}
            <small>PNG or WebP · 4 MB max</small>
          </>
        )}
      </label>
      {error && <p role="alert">{error}</p>}
      <label>
        Reveal label
        <input
          name={"label" + index}
          required
          maxLength={60}
          placeholder={index ? "With design skill" : "Default model"}
        />
      </label>
      <label>
        Prompt <small>optional</small>
        <textarea
          name={"prompt" + index}
          maxLength={1500}
          placeholder="What instructions did you use?"
          rows={3}
        />
      </label>
    </article>
  );
}
export default function Creator() {
  const [busy, setBusy] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending || busy) return;
    const form = new FormData(e.currentTarget);
    setPending(true);
    setError("");
    try {
      const res = await fetch("/api/polls", {
        method: "POST",
        body: form,
        headers: { "X-BlindUI": "1" },
      });
      const result = await res.json();
      if (!res.ok) throw Error(result.error);
      location.assign("/p/" + result.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed. Please retry.");
      setPending(false);
    }
  }
  return (
    <main>
      <header>
        <Brand />
        <a href="/" className="line-link">
          Back to demo
        </a>
      </header>
      <div className="intro">
        <span className="mono">
          <i /> NEW POLL
        </span>
        <h1>
          Let people <em>decide.</em>
        </h1>
        <p>
          We shuffle the two designs. Labels and prompts appear after voting.
        </p>
      </div>
      <form onSubmit={create} className="creator">
        <label className="question">
          Your question
          <input
            required
            maxLength={160}
            name="question"
            defaultValue="Which one would you ship?"
          />
        </label>
        <section>
          {[0, 1].map((index) => (
            <Slot
              key={index}
              index={index}
              onBusy={(v) => setBusy((n) => n + (v ? 1 : -1))}
            />
          ))}
        </section>
        <div className="publish">
          <p>
            <EyeOff size={17} /> Remove personal information from images and
            prompts. Anyone with the link can participate for seven days.
          </p>
          <button className="action" disabled={!!busy || pending}>
            {pending ? "Creating…" : "Create poll"}
            <ArrowUpRight size={18} />
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
      </form>
    </main>
  );
}
