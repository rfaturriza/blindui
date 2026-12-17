"use client";
import Brand from "./Brand";
import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowUpRight,
  Expand,
  RotateCcw,
  X,
  Check,
  EyeOff,
  Info,
  Copy,
} from "lucide-react";
import { castVote, tally, type Vote } from "../core/vote";

const designs = [
  {
    label: "Editorial grid",
    prompt:
      "Design a web meetup page with a bold typographic grid, a vermilion poster and a black geometric flower.",
  },
  {
    label: "Immersive type",
    prompt:
      "Design a midnight meetup page. Place a sculptural wireframe orbit beside soft serif type in lavender.",
  },
];
const sample: Vote[] = Array.from({ length: 99 }, (_, i) => ({
  pollId: "demo",
  voterId: String(i),
  option: i < 55 ? "a" : "b",
}));
function Meetup({ second }: { second: boolean }) {
  const halo = useId();
  const ink = second ? "#e6dfff" : "#1e201b";
  return (
    <svg
      viewBox="0 0 680 428"
      width="100%"
      role="img"
      aria-label={
        second
          ? "Dark meetup page with a lavender orbital sculpture"
          : "Cream meetup page with a vermilion geometric poster"
      }
      style={{ display: "block" }}
      fontFamily="Helvetica Neue, Helvetica, sans-serif"
      fill={ink}
    >
      <rect width="680" height="428" fill={second ? "#15112b" : "#f4f0e4"} />
      {second ? (
        <>
          <defs>
            <radialGradient id={halo}>
              <stop stopColor="#9475f3" />
              <stop offset="1" stopColor="#413580" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="536" cy="200" r="259" fill={"url(#" + halo + ")"} />
          <g transform="translate(518 212) rotate(-25)">
            {Array.from({ length: 52 }, (_, i) => (
              <ellipse
                key={i}
                rx="153"
                ry="68"
                fill="none"
                stroke={i % 4 === 0 ? "#fafaff" : "#c2afff"}
                strokeWidth="1.3"
                transform={"rotate(" + i * 3.46 + ") translate(14 4)"}
              />
            ))}
          </g>
          <path d="M35 18L39 29L50 33L39 37L35 48L31 37L20 33L31 29Z" />
          <text x="55" y="40" fontSize="22" fontFamily="Georgia,serif">
            Forma
          </text>
          <text x="32" y="122" fontSize="12" letterSpacing="3">
            DESIGN MEETUP / 26
          </text>
          <g fontFamily="Georgia,serif" fontSize="68" letterSpacing="-3">
            <text x="28" y="202">
              Creative
            </text>
            <text x="28" y="270" fontStyle="italic">
              Assembly
            </text>
          </g>
          <rect x="32" y="305" width="158" height="43" rx="22" fill="#d6c6ff" />
        </>
      ) : (
        <>
          <path d="M30 20H53L42 31H19ZM30 33H48L30 51Z" />
          <text x="60" y="41" fontSize="25" fontWeight="800" letterSpacing="-1">
            Forma
          </text>
          <rect x="365" y="74" width="290" height="289" fill="#fb552d" />
          <g transform="translate(510 218)">
            {Array.from({ length: 14 }, (_, i) => (
              <ellipse
                key={i}
                cx="0"
                cy="-72"
                rx="21"
                ry="65"
                transform={"rotate(" + (360 * i) / 14 + ")"}
              />
            ))}
            <circle r="27" fill="#fb552d" />
          </g>
          <text x="26" y="104" fontSize="13" fontWeight="600" letterSpacing="2">
            DESIGN MEETUP / 26
          </text>
          <g fontSize="65" fontWeight="750" letterSpacing="-4.5">
            <text x="23" y="186">
              Creative
            </text>
            <text x="23" y="250">
              Assembly
            </text>
          </g>
          <rect x="26" y="302" width="164" height="46" />
        </>
      )}
      <text
        x="49"
        y="331"
        fontSize="14"
        fontWeight="600"
        fill={second ? "#18142b" : "#fff"}
      >
        Get tickets
      </text>
      <path
        d="M142 331l10 -10m-10 0h10v10"
        fill="none"
        stroke={second ? "#18142b" : "#fff"}
        strokeWidth="1.8"
      />
      <path d="M26 62H654M26 380H654" stroke={ink} opacity=".35" />
      <g fontSize="13" fontWeight="500">
        <text x="420" y="38">
          Program
        </text>
        <text x="505" y="38">
          Speakers
        </text>
        <text x="596" y="38">
          Venue
        </text>
        <text x="26" y="408">
          Sat, 24 Oct / 10:00 AM
        </text>
        <text x="654" y="408" textAnchor="end">
          Jakarta, ID
        </text>
      </g>
    </svg>
  );
}
export default function Demo({ live = false }: { live?: boolean }) {
  const [pick, setPick] = useState<number | null>(null);
  const [modal, setModal] = useState<number | null>(null);
  const [copied, setCopied] = useState(-1);
  const dialog = useRef<HTMLDialogElement>(null);
  const totals = tally(
    "demo",
    pick === null
      ? sample
      : [
          ...sample,
          castVote("demo", "me", pick ? "right" : "left", false, sample),
        ]
  );
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.repeat ||
        modal !== null ||
        pick !== null
      )
        return;
      if (["a", "b"].includes(e.key.toLowerCase()))
        setPick(e.key.toLowerCase() === "a" ? 0 : 1);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [pick, modal]);
  function open(i: number) {
    setModal(i);
    dialog.current?.showModal();
  }
  async function copy(i: number) {
    try {
      await navigator.clipboard.writeText(designs[i].prompt);
      setCopied(i);
    } catch {
      window.prompt("Copy prompt", designs[i].prompt);
    }
  }
  return (
    <main>
      <header>
        <Brand />
        <div className="nav-actions">
          <button className="explain" onClick={() => open(2)}>
            <Info size={17} />
            How it works
          </button>
          {live && (
            <a className="action" href="/create">
              Create poll <ArrowUpRight size={17} />
            </a>
          )}
        </div>
      </header>
      <div className="intro" aria-live="polite">
        <span className="mono">
          <i /> DEMO POLL &nbsp; / &nbsp; DESIGN MEETUP
        </span>
        <h1>
          {pick === null ? (
            <>
              Which one would you <em>ship?</em>
            </>
          ) : (
            <>
              You chose <em>design {pick ? "B" : "A"}.</em>
            </>
          )}
        </h1>
        <p>
          {pick === null
            ? "Pick a page to reveal both design prompts and the vote split."
            : "Demo results · 99 sample votes plus your choice."}
        </p>
      </div>
      <section>
        {designs.map((item, i) => {
          const count = i ? totals.b : totals.a;
          return (
            <article key={i} className={pick === i ? "chosen" : ""}>
              <div className="visual">
                <Meetup second={!!i} />
              </div>
              <button className="zoom"
                  aria-label={"Enlarge design " + (i ? "B" : "A")}
                  onClick={() => open(i)}
                >
                  <Expand size={17} />
                </button>
              {pick === null ? (
                <button className="vote" onClick={() => setPick(i)}>
                  <kbd>{i ? "B" : "A"}</kbd> Vote for {i ? "B" : "A"}
                  <ArrowUpRight size={22} />
                </button>
              ) : (
                <div className="reveal">
                  <h2>
                    {pick === i && <Check size={19} />} {item.label}
                    <span>{count}%</span>
                  </h2>
                  <div className="bar">
                    <div style={{ width: count + "%" }} />
                  </div>
                  <p>{item.prompt}</p>
                  <footer>
                    {count} votes{" "}
                    <button onClick={() => copy(i)}>
                      <Copy size={15} />
                      {copied === i ? "Copied" : "Copy prompt"}
                    </button>
                  </footer>
                </div>
              )}
            </article>
          );
        })}
      </section>
      <div className="note">
        {pick === null ? (
          <>
            <EyeOff size={16} /> Anonymous demo · Press A or B to vote
          </>
        ) : (
          <button
            onClick={() => {
              setPick(null);
              setCopied(-1);
            }}
          >
            <RotateCcw size={16} />
            Try again
          </button>
        )}
      </div>
      <dialog ref={dialog} onClose={() => setModal(null)}>
        <button aria-label="Close" onClick={() => dialog.current?.close()}>
          <X />
        </button>
        {modal === 2 ? (
          <div className="help">
            <h2>One brief, two designs</h2>
            <p>
              Both pages promote the same meetup. Pick the one you’d publish.
              The reveal shows the sample prompts behind each direction and how
              your vote changes the split.
            </p>
            <p>Your choice stays on this device. Reset to try both versions.</p>
          </div>
        ) : (
          <Meetup second={modal === 1} />
        )}
      </dialog>
    </main>
  );
}
