"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";

/**
 * The assistant mascot (from the team's sketch): the logo-red rounded tile with a black visor
 * band and two white eyes on the band's upper edge. No mouth: the eyes carry the emotion, and a
 * small effects layer around the tile (MoodFx) underlines it: sparkles, "!", "?", anger marks…
 */
export type Mood =
  | "idle"
  | "happy"
  | "thinking"
  | "talking"
  | "confused"
  | "sleepy"
  | "surprised"
  | "startled"
  | "listening"
  // Click-spam sequence (launcher only): annoyed, then "Ouch!", then sulking, then running away.
  | "angry"
  | "hurt"
  | "offended"
  | "running"
  // Page-load greeting: wide eyes looking around, then "greeted" (happy squint, ring, sparkles).
  | "greeting"
  | "greeted";

/** brow: the tile colour cuts the eye's top at an angle (frowning); 1 = inner corner low. */
type EyeShape = { dx: number; dy: number; rx: number; ry: number; cover: number; tilt: number; brow?: number };

// cover = how far the black "smile" arc rises into the eye (0 = no arc, 1 = full smiling squint).
const EYES: Record<Mood, [EyeShape, EyeShape]> = {
  happy: [
    { dx: 0, dy: 0, rx: 3.3, ry: 4, cover: 1, tilt: 0 },
    { dx: 0, dy: 0, rx: 3.3, ry: 4, cover: 1, tilt: 0 },
  ],
  talking: [
    { dx: 0, dy: -0.4, rx: 3.4, ry: 4.1, cover: 1, tilt: 0 },
    { dx: 0, dy: -0.4, rx: 3.4, ry: 4.1, cover: 1, tilt: 0 },
  ],
  idle: [
    { dx: 0, dy: 0, rx: 2.9, ry: 3.7, cover: 0.35, tilt: 0 },
    { dx: 0, dy: 0, rx: 2.9, ry: 3.7, cover: 0.35, tilt: 0 },
  ],
  thinking: [
    { dx: 1.2, dy: -1.6, rx: 2.6, ry: 3.2, cover: 0.2, tilt: 0 },
    { dx: 1.2, dy: -1.6, rx: 2.6, ry: 3.2, cover: 0.2, tilt: 0 },
  ],
  confused: [
    { dx: 0, dy: -0.8, rx: 2.3, ry: 2.9, cover: 0.1, tilt: -12 },
    { dx: 0, dy: 0.6, rx: 2.0, ry: 2.4, cover: 0.1, tilt: 10 },
  ],
  sleepy: [
    { dx: 0, dy: 1.2, rx: 3.1, ry: 1.3, cover: 0.6, tilt: 0 },
    { dx: 0, dy: 1.2, rx: 3.1, ry: 1.3, cover: 0.6, tilt: 0 },
  ],
  surprised: [
    { dx: 0, dy: -0.6, rx: 3.6, ry: 4.8, cover: 0, tilt: 0 },
    { dx: 0, dy: -0.6, rx: 3.6, ry: 4.8, cover: 0, tilt: 0 },
  ],
  // Listening to the microphone: wide, attentive eyes.
  listening: [
    { dx: 0, dy: -0.8, rx: 3.7, ry: 4.7, cover: 0.15, tilt: 0 },
    { dx: 0, dy: -0.8, rx: 3.7, ry: 4.7, cover: 0.15, tilt: 0 },
  ],
  // Annoyed by pokes: narrowed, frowning eyes (inner corners pulled down).
  angry: [
    { dx: 0.4, dy: 0.4, rx: 3.1, ry: 3.4, cover: 0.25, tilt: 0, brow: 1 },
    { dx: -0.4, dy: 0.4, rx: 3.1, ry: 3.4, cover: 0.25, tilt: 0, brow: 1 },
  ],
  // Sulking: flat, half-lidded eyes looking away from the visitor.
  offended: [
    { dx: -2.2, dy: 0.9, rx: 3.1, ry: 2.1, cover: 0.3, tilt: 0, brow: 0.35 },
    { dx: -2.2, dy: 0.9, rx: 3.1, ry: 2.1, cover: 0.3, tilt: 0, brow: 0.35 },
  ],
  // Running away: wide eyes looking ahead.
  running: [
    { dx: -1.4, dy: -0.6, rx: 3.5, ry: 4.4, cover: 0, tilt: 0 },
    { dx: -1.4, dy: -0.6, rx: 3.5, ry: 4.4, cover: 0, tilt: 0 },
  ],
  // "hurt" draws squeezed > < eyes instead (see SqueezedEye); this entry is unused.
  hurt: [
    { dx: 0, dy: 0, rx: 3, ry: 1, cover: 0, tilt: 0 },
    { dx: 0, dy: 0, rx: 3, ry: 1, cover: 0, tilt: 0 },
  ],
  // Woken up suddenly: eyes pop wide open as round, full ovals.
  greeting: [
    { dx: 0, dy: -0.6, rx: 3.6, ry: 4.6, cover: 0, tilt: 0 },
    { dx: 0, dy: -0.6, rx: 3.6, ry: 4.6, cover: 0, tilt: 0 },
  ],
  greeted: [
    { dx: 0, dy: 0, rx: 3.3, ry: 4, cover: 1, tilt: 0 },
    { dx: 0, dy: 0, rx: 3.3, ry: 4, cover: 1, tilt: 0 },
  ],
  startled: [
    { dx: 0, dy: -1, rx: 3.9, ry: 4.6, cover: 0, tilt: 0 },
    { dx: 0, dy: -1, rx: 3.9, ry: 4.6, cover: 0, tilt: 0 },
  ],
};

// Proportions from the sketch: band across the middle third, eyes sitting on its top edge.
const BAND_Y = 14;
const BAND_H = 15;

const EYE_SCALE = 1.3;

function Eye({ cx, shape: raw, look, blink, id, side }: { cx: number; shape: EyeShape; look: { x: number; y: number }; blink: boolean; id: string; side: -1 | 1 }) {
  const shape = { ...raw, rx: raw.rx * EYE_SCALE, ry: raw.ry * EYE_SCALE };
  const x = cx + shape.dx + look.x;
  const y = BAND_Y + shape.dy + look.y;
  // The black arc is an ellipse below the eye's centre; raising it covers the lower half.
  const coverY = y + shape.ry * (2.4 - 1.05 * shape.cover);
  const eyeStyle: CSSProperties = { cx: x, cy: y, rx: shape.rx, ry: shape.ry } as CSSProperties;
  const coverStyle: CSSProperties = { cx: x, cy: coverY, rx: shape.rx * 1.25, ry: shape.ry * 0.95 } as CSSProperties;
  return (
    <g className={`mascot-eye mascot-eye-${side === -1 ? "l" : "r"}`} style={{ transform: `rotate(${shape.tilt}deg) scaleY(${blink ? 0.1 : 1})`, transformOrigin: `${x}px ${y}px` }}>
      <clipPath id={id}>
        <ellipse style={eyeStyle} />
      </clipPath>
      <ellipse className="mascot-white" style={eyeStyle} />
      <ellipse className="mascot-visor" style={coverStyle} clipPath={`url(#${id})`} />
      {shape.brow ? <path className="mascot-tile" d={browPath(x, y, shape, side)} clipPath={`url(#${id})`} /> : null}
    </g>
  );
}

/** A tile-coloured wedge over the eye's top; side -1 = left eye (inner corner on the right). */
function browPath(x: number, y: number, s: EyeShape, side: -1 | 1) {
  const top = y - s.ry - 1;
  const outer = y - s.ry * 0.55;
  const inner = y - s.ry * (0.55 - 0.6 * (s.brow ?? 0));
  const l = x - s.rx - 1;
  const r = x + s.rx + 1;
  const [yl, yr] = side === -1 ? [outer, inner] : [inner, outer];
  return `M ${l} ${top} L ${r} ${top} L ${r} ${yr} L ${l} ${yl} Z`;
}

/** Squeezed shut in pain: ">" and "<" chevrons pointing at each other. */
function SqueezedEye({ cx, side }: { cx: number; side: -1 | 1 }) {
  const y = BAND_Y + 1.4;
  const tip = cx + 2.6 * side;
  const back = cx - 2.6 * side;
  return <path d={`M ${back} ${y - 2.8} L ${tip} ${y} L ${back} ${y + 2.8}`} className="mascot-closed" />;
}

const SPARKLE = "l 1.6 3.4 3.4 1.6 -3.4 1.6 -1.6 3.4 -1.6 -3.4 -3.4 -1.6 3.4 -1.6 Z";
const STAR = "l 1.3 2.7 3 0.4 -2.2 2.1 0.5 3 -2.6 -1.4 -2.6 1.4 0.5 -3 -2.2 -2.1 3 -0.4 Z";

/**
 * Effects around the tile for each mood, drawn in the tile's own 0–40 coordinates on a layer
 * twice its size, so they can spill outside the tile without affecting layout or clicks.
 * Decorative only (aria-hidden); the colours come from the theme tokens.
 */
function MoodFx({ mood }: { mood: Mood }) {
  let body: ReactNode = null;
  switch (mood) {
    case "startled":
    case "running":
      body = (
        <>
          <text x="43" y="0" className="fx-mark fx-pop">!</text>
          <path className="fx-line fx-burst" d="M -3 4 L -8 -1 M 20 -3 L 20 -9 M 43 4 L 48 -1 M -4 20 L -10 20" />
          {mood === "running" && <path className="fx-line fx-dash" d="M 46 14 L 56 14 M 47 22 L 59 22 M 46 30 L 54 30" />}
        </>
      );
      break;
    case "surprised":
      body = <path className="fx-line fx-burst" d="M -3 4 L -7 0 M 43 4 L 47 0 M 20 -3 L 20 -7" />;
      break;
    case "happy":
    case "talking":
      body = (
        <>
          <path className="fx-sparkle fx-s1" d={`M -6 2 ${SPARKLE}`} />
          <path className="fx-sparkle fx-s2" d={`M 47 20 ${SPARKLE}`} />
          <path className="fx-sparkle fx-s3" d={`M 33 -11 ${SPARKLE}`} />
          {mood === "happy" && (
            <path className="fx-heart" d="M 46 1 c -1.6 -2.6 -5.6 -1.2 -4.4 1.8 0.6 1.5 2.6 3 4.4 4.4 1.8 -1.4 3.8 -2.9 4.4 -4.4 1.2 -3 -2.8 -4.4 -4.4 -1.8 Z" />
          )}
          {mood === "talking" && (
            <g className="fx-confetti">
              <rect x="6" y="-7" width="2.4" height="2.4" rx="0.5" />
              <rect x="18" y="-10" width="2.4" height="2.4" rx="0.5" className="fx-alt" />
              <rect x="27" y="-6" width="2.4" height="2.4" rx="0.5" />
              <circle cx="-5" cy="16" r="1.3" className="fx-alt" />
              <circle cx="45" cy="9" r="1.3" />
            </g>
          )}
        </>
      );
      break;
    case "thinking":
      body = (
        <g className="fx-thought">
          <circle cx="40" cy="-1" r="1.4" />
          <circle cx="44.5" cy="-5.5" r="2" />
          <circle cx="50" cy="-11" r="2.6" />
        </g>
      );
      break;
    case "confused":
      body = (
        <g className="fx-question">
          <text x="42" y="2" className="fx-mark">?</text>
          <text x="-10" y="6" className="fx-mark fx-small">?</text>
        </g>
      );
      break;
    case "listening":
      body = <path className="fx-line fx-waves" d="M -4 13 q -4 7 0 14 M -9 9 q -6 11 0 22 M 44 13 q 4 7 0 14 M 49 9 q 6 11 0 22" />;
      break;
    case "angry":
    case "offended":
      body = (
        <>
          {/* The classic "anger vein": four curved ticks at the top corner. */}
          <path className="fx-line fx-anger" d="M 41 -6 q 2.2 2.2 0 4.4 M 48 -6 q -2.2 2.2 0 4.4 M 42.3 -7.3 q 2.2 -2.2 4.4 0 M 42.3 0.4 q 2.2 2.2 4.4 0" />
          {mood === "angry" && (
            <g className="fx-steam">
              <circle cx="-3" cy="-2" r="2.4" />
              <circle cx="-8" cy="-7" r="1.7" />
            </g>
          )}
        </>
      );
      break;
    case "greeted":
      body = (
        <>
          {/* fill="none" as an attribute too: if the stylesheet is missing, SVG would paint it black over the tile. */}
          <rect className="fx-ring" x="-2" y="-2" width="44" height="44" rx="11" fill="none" stroke="currentColor" />
          <path className="fx-sparkle fx-pop1" d={`M -8 4 ${SPARKLE}`} />
          <path className="fx-sparkle fx-pop2" d={`M 47 2 ${SPARKLE}`} />
          <path className="fx-sparkle fx-pop3" d={`M -6 34 ${SPARKLE}`} />
          <path className="fx-sparkle fx-pop4" d={`M 46 34 ${SPARKLE}`} />
        </>
      );
      break;
    case "hurt":
      body = (
        <g className="fx-stars">
          <path d={`M -5 -3 ${STAR}`} />
          <path d={`M 45 -4 ${STAR}`} />
          <path d={`M 20 -12 ${STAR}`} />
        </g>
      );
      break;
  }
  if (!body) return null;
  return (
    <svg key={mood} className={`mascot-fx fx-${mood}`} viewBox="-20 -20 80 80" aria-hidden>
      {body}
    </svg>
  );
}

/** Closed eye while asleep: a thin, slightly drooping white line across the visor (from the sketch). */
function ClosedEye({ cx }: { cx: number }) {
  const y = BAND_Y + 2.6;
  return <path d={`M ${cx - 4.3} ${y} Q ${cx} ${y + 0.9} ${cx + 4.3} ${y}`} className="mascot-closed" />;
}

export function Mascot({
  mood,
  size = 60,
  followPointer = true,
  blinking = true,
  zzz = false,
  fx = false,
}: {
  mood: Mood;
  size?: number;
  followPointer?: boolean;
  blinking?: boolean;
  /** Show the floating "Zzz" while asleep (launcher only). */
  zzz?: boolean;
  /** Draw the per-mood effects around the tile (launcher only). */
  fx?: boolean;
}) {
  const idBase = useId().replace(/:/g, "");
  const ref = useRef<SVGSVGElement>(null);
  const [look, setLook] = useState({ x: 0, y: 0 });
  const [blink, setBlink] = useState(false);

  // Blink every few seconds (off with prefers-reduced-motion).
  useEffect(() => {
    if (!blinking || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: ReturnType<typeof setTimeout>;
    let reopen: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(() => {
        setBlink(true);
        reopen = setTimeout(() => setBlink(false), 130);
        schedule();
      }, 2800 + Math.random() * 3200);
    };
    schedule();
    return () => {
      clearTimeout(timer);
      clearTimeout(reopen);
    };
  }, [blinking]);

  // Eyes follow the pointer a little while idle.
  useEffect(() => {
    if (!followPointer || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = ref.current?.getBoundingClientRect();
        if (!r) return;
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        const d = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, d / 240);
        setLook({ x: (dx / d) * 1.4 * k, y: (dy / d) * 1.0 * k });
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, [followPointer]);

  const [left, right] = EYES[mood];
  const follow = mood === "idle" || mood === "surprised" ? look : { x: 0, y: 0 };
  const canBlink = blink && (mood === "idle" || mood === "thinking" || mood === "surprised");
  const asleep = mood === "sleepy";
  return (
    <span className="mascot-wrap" style={{ width: size, height: size }}>
      <svg ref={ref} width={size} height={size} viewBox="0 0 40 40" aria-hidden className={`mascot mascot-${mood}`}>
        <rect width="40" height="40" rx="9" className="mascot-tile" />
        <rect x="0" y={BAND_Y} width="40" height={BAND_H} className="mascot-band" />
        {mood === "hurt" ? (
          <g className="mascot-lids">
            <SqueezedEye cx={10.5} side={1} />
            <SqueezedEye cx={29.5} side={-1} />
          </g>
        ) : asleep ? (
          <g className="mascot-lids">
            <ClosedEye cx={10.5} />
            <ClosedEye cx={29.5} />
          </g>
        ) : (
          <>
            <Eye cx={10.5} shape={left} look={follow} blink={canBlink} id={`${idBase}-l`} side={-1} />
            <Eye cx={29.5} shape={right} look={follow} blink={canBlink} id={`${idBase}-r`} side={1} />
          </>
        )}
      </svg>
      {fx && <MoodFx mood={mood} />}
      {asleep && zzz && (
        <span className="mascot-zzz" aria-hidden>
          <span>z</span>
          <span>z</span>
          <span>Z</span>
        </span>
      )}
    </span>
  );
}
