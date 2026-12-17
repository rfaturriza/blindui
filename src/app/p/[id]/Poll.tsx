"use client";
import { useState, useEffect, useRef } from "react";
import {
  Expand,
  ArrowUpRight,
  Trash2,
  X,
  Copy,
  Download,
  RefreshCw,
  Check,
} from "lucide-react";
import Brand from "../../Brand";
import { type Data, exportCard, percentages } from "./results";

export default function Poll({ id }: { id: string }) {
  const [data, setData] = useState<Data>();
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [credit, setCredit] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [zoom, setZoom] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const locked = useRef(false);
  async function request(method = "GET", side?: number) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const res = await fetch("/api/polls/" + encodeURIComponent(id), {
        method,
        cache: "no-store",
        headers: {
          "X-BlindUI": "1",
          ...(side === undefined ? {} : { "X-Choice": String(side) }),
        },
      });
      const body = await res.json();
      if (!res.ok) {
        if (res.status === 404) setData(undefined);
        throw Error(body.error);
      }
      if (body.deleted) {
        setData(undefined);
        setDeleted(true);
      } else setData(body);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load poll.");
    } finally {
      setBusy(false);
      locked.current = false;
    }
  }
  useEffect(() => {
    void request();
  }, [id]);
  const revealed = data && (data.owner || data.picked !== null);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (
        !data ||
        revealed ||
        zoom !== null ||
        e.repeat ||
        e.metaKey ||
        e.altKey ||
        e.ctrlKey
      )
        return;
      if (["a", "b"].includes(e.key.toLowerCase()))
        void request("POST", e.key.toLowerCase() === "a" ? 0 : 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [data, revealed, zoom]);
  async function copy(value: string, what: string) {
    try {
      await navigator.clipboard.writeText(value);
      setStatus(what + " copied.");
    } catch {
      window.prompt("Copy " + what, value);
    }
  }
  const { total, values } = data
    ? percentages(data)
    : { total: 0, values: [0, 0] };
  return (
    <main className="live">
      <header>
        <Brand />
        <a href="/create" className="action">
          Create poll <ArrowUpRight size={17} />
        </a>
      </header>
      {error && (
        <div className="note" role="alert">
          {error}
          <button disabled={busy} onClick={() => request()}>
            Retry
          </button>
        </div>
      )}
      {!data && !error && (
        <div className="intro" role="status">
          {deleted ? "Poll deleted." : "Loading poll…"}
        </div>
      )}
      {data && (
        <>
          <div className="intro" aria-live="polite">
            <span className="mono">
              <i />{" "}
              {data.owner ? "YOUR POLL" : revealed ? "RESULTS" : "BLIND VOTE"}
            </span>
            <h1>{data.question}</h1>
            <p>
              {revealed
                ? total +
                  " " +
                  (total === 1 ? "vote" : "votes") +
                  " · Closes " +
                  new Date(data.expires).toLocaleDateString()
                : "Choose a design to see the prompts and results."}
            </p>
            {data.owner && (
              <p className="owner">
                Share this page with voters. Keep this browser’s cookies to
                manage or delete your poll.
              </p>
            )}
          </div>
          <div className="actions">
            <button
              className="action"
              onClick={() => copy(location.origin + "/p/" + id, "Poll link")}
            >
              <Copy size={16} />
              Copy poll link
            </button>
            {revealed && (
              <button disabled={busy} onClick={() => request()}>
                <RefreshCw size={15} />
                Refresh results
              </button>
            )}
          </div>
          <div className="feedback" role="status">
            {status}
          </div>
          <section>
            {data.options.map((item, i) => {
              const letter = i ? "B" : "A";
              return (
                <article key={i} className={data.picked === i ? "chosen" : ""}>
                  <div className="visual">
                    <img src={item.image} alt={"Design " + letter} />
                  </div>
                  <button className="zoom"
                      onClick={() => {
                        setZoom(i);
                        dialog.current?.showModal();
                      }}
                      aria-label={"Enlarge design " + letter}
                    >
                      <Expand size={17} />
                    </button>
                  {revealed ? (
                    <div className="reveal">
                      <h2>
                        {data.picked === i && (
                          <Check size={20} aria-label="Your vote" />
                        )}
                        {item.label}
                        <span>{values[i]}%</span>
                      </h2>
                      <div className="bar">
                        <div style={{ width: values[i] + "%" }} />
                      </div>
                      <p>{item.prompt || "No prompt provided."}</p>
                      <footer>
                        {item.count} {item.count === 1 ? "vote" : "votes"}
                        {item.prompt && (
                          <button onClick={() => copy(item.prompt!, "Prompt")}>
                            <Copy size={15} />
                            Copy prompt
                          </button>
                        )}
                      </footer>
                    </div>
                  ) : (
                    <button
                      className="vote"
                      disabled={busy}
                      onClick={() => request("POST", i)}
                    >
                      <kbd>{letter}</kbd>Vote for {letter}
                      <ArrowUpRight size={21} />
                    </button>
                  )}
                </article>
              );
            })}
          </section>
          {revealed ? (
            <div className="actions bottom">
              <input
                aria-label="Optional export credit"
                maxLength={64}
                value={credit}
                placeholder="Optional credit, e.g. @name"
                onChange={(e) => setCredit(e.target.value)}
              />
              <button
                className="action"
                onClick={() =>
                  exportCard(data, credit).catch(() =>
                    setError("Could not export the image.")
                  )
                }
              >
                <Download size={16} />
                Export PNG
              </button>
              {data.owner && (
                <button
                  className="danger"
                  disabled={busy}
                  onClick={() => {
                    if (
                      window.confirm(
                        "Permanently delete this poll and all votes?"
                      )
                    )
                      void request("DELETE");
                  }}
                >
                  <Trash2 size={16} />
                  Delete poll
                </button>
              )}
            </div>
          ) : (
            <p className="note">
              Press A or B, or tap a choice. One vote per browser.
            </p>
          )}
          <dialog ref={dialog} onClose={() => setZoom(null)}>
            <button aria-label="Close" onClick={() => dialog.current?.close()}>
              <X />
            </button>
            {zoom !== null && (
              <img src={data.options[zoom].image} alt="Enlarged design" />
            )}
          </dialog>
        </>
      )}
    </main>
  );
}
