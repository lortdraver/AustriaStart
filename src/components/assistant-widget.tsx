"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, ExternalLink, History, MessageCircle, Mic, MoreHorizontal, Paperclip, RotateCcw, SendHorizontal, Square, Upload, X } from "lucide-react";
import { attachDocument } from "@/app/actions/documents";
import { DEMO_LETTERS } from "@/lib/demo-letters";
import { DocumentCard, type ChatDoc } from "./document-card";
import { SPEECH_LANGS, useSpeechInput, type SpeechLang } from "./use-speech-input";
import { askWidget, type WidgetAskResult } from "@/app/actions/assistant";
import type { CitedSource } from "@/lib/assistant";
import { Markdown } from "./markdown";
import { Mascot, type Mood } from "./assistant-mascot";

type Msg = { id: string; role: "user" | "assistant"; content: string; sources?: CitedSource[]; mode?: string; doc?: ChatDoc };
type Access = "ok" | "signin" | "verify";
type View = "welcome" | "chat";

const SUGGESTIONS = ["What should I do in my first week in Klagenfurt?", "How do I renew my residence permit?", "Can I get a tax refund from my part-time job?"];
const OPENED_KEY = "as-assistant-opened";
const SLEEP_AFTER_MS = 60_000;
const LAUNCHER_SIZE = 68;
/** Length of the page-load greeting animation (keep in sync with .is-greeting in globals.css). */
const GREET_MS = 3900;
/** How long the "Hi there!" bubble stays after the greeting. */
const GREET_BUBBLE_MS = 7000;
/** Clicks closer together than this are pokes (click-spam), not requests for the chat. */
const POKE_GAP_MS = 600;
const RUN_HOPS = 5;
const RUN_HOP_MS = 900;
const DRAG_THRESHOLD = 6;
type Antic = "none" | "hurt" | "offended" | "running" | "dragged";
const ERRORS: Record<Exclude<WidgetAskResult, { ok: true }>["error"], string> = {
  signin: "Sign in to ask the assistant.",
  verify: "Verify your university email first.",
  empty: "Type a question first.",
  rate: "You have asked a lot of questions this hour. Try again later.",
  failed: "The assistant could not answer just now. Try again, or browse the guides.",
};
const STATUS_LABEL: Record<string, string> = {
  VERIFIED: "Verified",
  NEEDS_VERIFICATION: "Needs verification",
  CONFLICTING_SOURCES: "Conflicting sources",
  UNAVAILABLE: "Unavailable",
};

export function AssistantWidget({ access, aiLabel, isDemo }: { access: Access; aiLabel: string | null; isDemo: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>("welcome");
  const [menu, setMenu] = useState(false);
  const [bubble, setBubble] = useState(false);
  /** Attention cue (pulsing glow, ripple, wiggle) until the panel has been opened once this session. */
  const [calling, setCalling] = useState(false);
  const [mood, setMood] = useState<Mood>("happy");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [attachOpen, setAttachOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  // Voice input: the recognised text goes into the box; the user reviews it and presses send.
  const voice = useSpeechInput(useCallback((text: string) => setDraft(text.slice(0, 2000)), []));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const moodTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Shows a mood for a moment, then settles back to idle. */
  const flash = useCallback((m: Mood, ms = 1600) => {
    if (moodTimer.current) clearTimeout(moodTimer.current);
    setMood(m);
    moodTimer.current = setTimeout(() => setMood("idle"), ms);
  }, []);

  /**
   * Greeting on every page load (full load or reload, not client-side navigation): hops up from
   * below, looks around with wide eyes, notices the visitor (happy squint, ring, sparkles), two
   * happy hops and a sway, the "Hi there!" bubble, then a wink. The body moves via CSS
   * (.is-greeting, GREET_MS long); this effect only switches the face and the bubble.
   * Reduced motion: just the happy face and the bubble.
   */
  const [greeting, setGreeting] = useState(false);
  const greetTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stopGreeting = useCallback(() => {
    greetTimers.current.forEach(clearTimeout);
    greetTimers.current = [];
    setGreeting(false);
  }, []);
  useEffect(() => {
    const at = (ms: number, fn: () => void) => greetTimers.current.push(setTimeout(fn, ms));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) {
      at(0, () => setMood("happy"));
      at(400, () => setBubble(true));
      at(2500, () => setMood((m) => (m === "happy" ? "idle" : m)));
    } else {
      at(0, () => {
        setGreeting(true);
        setMood("greeting");
      });
      at(1600, () => setMood("greeted"));
      at(2100, () => setBubble(true));
      at(GREET_MS, () => {
        setGreeting(false);
        setMood((m) => (m === "greeted" ? "happy" : m));
      });
      at(GREET_MS + 1800, () => setMood((m) => (m === "happy" ? "idle" : m)));
    }
    at(2100 + GREET_BUBBLE_MS, () => setBubble(false));
    const timers = greetTimers.current;
    return () => timers.forEach(clearTimeout);
  }, []);

  // Attention cue (glow, ripple) once the greeting is over, until the chat is opened once.
  useEffect(() => {
    if (sessionStorage.getItem(OPENED_KEY)) return;
    const t = setTimeout(() => setCalling(true), GREET_MS + 200);
    return () => clearTimeout(t);
  }, []);

  // Falls asleep after a minute without interaction. Activity elsewhere on the page only resets
  // the countdown: once asleep, it sleeps until someone hovers, focuses or taps it (wakeUp).
  useEffect(() => {
    let idle: ReturnType<typeof setTimeout>;
    const restart = () => {
      clearTimeout(idle);
      idle = setTimeout(() => setMood((m) => (m === "idle" ? "sleepy" : m)), SLEEP_AFTER_MS);
    };
    restart();
    const events = ["pointermove", "keydown", "scroll", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, restart, { passive: true }));
    return () => {
      clearTimeout(idle);
      events.forEach((e) => window.removeEventListener(e, restart));
    };
  }, []);

  /**
   * Wake-up sequence: startle (jolt, eyes wide) → happy squint with a bounce → "How can I help?".
   * The bubble shows even if it was dismissed earlier: this is a greeting the visitor triggered.
   */
  const wakeUp = useCallback(() => {
    if (moodTimer.current) clearTimeout(moodTimer.current);
    setMood("startled");
    moodTimer.current = setTimeout(() => {
      setMood("talking");
      moodTimer.current = setTimeout(() => {
        setMood("happy");
        setBubble(true);
        moodTimer.current = setTimeout(() => setMood("idle"), 2500);
      }, 600);
    }, 420);
  }, []);

  // ── Click-spam antics (pointer only): pokes → "Ouch!" → sulking (dodges the cursor) → runs
  // around the screen → comes home and forgives. Keyboard and screen-reader activation
  // (click with detail 0) always just opens the chat. Reduced motion: no dodging or running.
  const [antic, setAnticState] = useState<Antic>("none");
  const anticRef = useRef<Antic>("none");
  const setAntic = (a: Antic) => {
    anticRef.current = a;
    setAnticState(a);
  };
  const [say, setSay] = useState<string | null>(null);
  const [offset, setOffsetState] = useState({ x: 0, y: 0 });
  const offsetRef = useRef({ x: 0, y: 0 });
  const setOffset = (o: { x: number; y: number }) => {
    offsetRef.current = o;
    setOffsetState(o);
  };
  const dockRef = useRef<HTMLDivElement>(null);
  const pokes = useRef<number[]>([]);
  const anticTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (fn: () => void, ms: number) => {
    anticTimers.current.push(setTimeout(fn, ms));
  };
  const clearAntics = () => {
    anticTimers.current.forEach(clearTimeout);
    anticTimers.current = [];
  };
  useEffect(() => () => anticTimers.current.forEach(clearTimeout), []);
  const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const holdMood = (m: Mood) => {
    if (moodTimer.current) clearTimeout(moodTimer.current);
    setMood(m);
  };
  /** How far the dock can move up/left from its home corner and stay fully on screen. */
  const room = () => {
    const r = dockRef.current?.getBoundingClientRect();
    if (!r) return { x: 0, y: 0 };
    return { x: Math.max(0, r.left - offsetRef.current.x - 8), y: Math.max(0, r.top - offsetRef.current.y - 8) };
  };
  const forgive = () => {
    clearAntics();
    setAntic("none");
    setOffset({ x: 0, y: 0 });
    setSay("Okay, I forgive you.");
    flash("happy", 2200);
    later(() => setSay(null), 2400);
  };
  const calmDown = () => {
    clearAntics();
    setAntic("none");
    setOffset({ x: 0, y: 0 });
    setSay(null);
    holdMood("idle");
  };
  const sulk = () => {
    clearAntics();
    setAntic("offended");
    holdMood("offended");
    setSay("Hmph!");
    dodged.current = false;
    later(forgive, 9000);
  };
  const hurt = () => {
    clearAntics();
    setAntic("hurt");
    holdMood("hurt");
    setSay("Ouch! That hurts!");
    later(sulk, 2200);
  };
  const runAway = () => {
    clearAntics();
    setAntic("running");
    holdMood("running");
    setSay(null);
    const max = room();
    const hop = (i: number) => {
      if (i === RUN_HOPS) {
        setOffset({ x: 0, y: 0 });
        later(() => {
          holdMood("offended");
          setSay("Phew…");
          later(forgive, 1600);
        }, RUN_HOP_MS);
        return;
      }
      // Alternate between the left and right halves so every hop is a visible dash.
      const side = i % 2 === 0 ? 0.5 + Math.random() * 0.5 : Math.random() * 0.45;
      setOffset({ x: -Math.round(side * max.x), y: -Math.round(Math.random() * max.y) });
      later(() => hop(i + 1), RUN_HOP_MS);
    };
    hop(0);
  };
  // ── Drag (mouse or touch): grumbles while carried, stays where dropped until the next page
  // load. Moving under DRAG_THRESHOLD px is still a normal click.
  const drag = useRef<{ id: number; x: number; y: number; ox: number; oy: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  /** Offsets that keep the whole dock inside the viewport (8px margin). */
  const bounds = () => {
    const r = dockRef.current?.getBoundingClientRect();
    if (!r) return { minX: 0, maxX: 0, minY: 0, maxY: 0 };
    const left = r.left - offsetRef.current.x;
    const top = r.top - offsetRef.current.y;
    return {
      minX: -Math.max(0, left - 8),
      maxX: Math.max(0, window.innerWidth - (left + r.width) - 8),
      minY: -Math.max(0, top - 8),
      maxY: Math.max(0, window.innerHeight - (top + r.height) - 8),
    };
  };
  const startDrag = () => {
    stopGreeting();
    clearAntics();
    setAntic("dragged");
    holdMood("angry");
    setSay("Hey! Put me down!");
    later(() => setSay("Grr…"), 1600);
  };
  const drop = () => {
    clearAntics();
    setAntic("none");
    setSay("Hmph.");
    flash("offended", 1600);
    later(() => setSay(null), 1600);
  };
  const onLauncherPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || anticRef.current === "running" || anticRef.current === "hurt") return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, ox: offsetRef.current.x, oy: offsetRef.current.y, moved: false };
  };
  const onLauncherPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      startDrag();
    }
    const b = bounds();
    setOffset({ x: Math.min(b.maxX, Math.max(b.minX, d.ox + dx)), y: Math.min(b.maxY, Math.max(b.minY, d.oy + dy)) });
  };
  const onLauncherPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) return;
    // The click that follows this pointerup belongs to the drag, not to the chat or the pokes.
    suppressClick.current = true;
    setTimeout(() => (suppressClick.current = false), 400);
    drop();
  };

  /** While sulking, the first approach of the cursor makes it hop aside; the second try catches it. */
  const dodged = useRef(false);
  const dodge = () => {
    if (dodged.current) return;
    dodged.current = true;
    const max = room();
    setOffset({ x: offsetRef.current.x - Math.min(130, max.x + offsetRef.current.x), y: offsetRef.current.y - Math.min(70, max.y + offsetRef.current.y) });
  };

  const onLauncherClick = (e: React.MouseEvent) => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    // detail 0 = keyboard, screen reader or programmatic activation: always the chat.
    if (e.detail === 0) {
      if (anticRef.current !== "none") calmDown();
      return toggle();
    }
    const a = anticRef.current;
    if (a === "running" || a === "hurt") return;
    if (a === "offended") {
      if (reducedMotion()) {
        forgive();
        return;
      }
      return runAway();
    }
    const now = e.timeStamp;
    const recent = pokes.current.filter((t) => now - t < 2000);
    const quick = recent.length > 0 && now - recent[recent.length - 1] < POKE_GAP_MS;
    pokes.current = quick ? [...recent, now] : [now];
    if (!quick) return toggle();
    // A quick follow-up click is a poke, not a request for the chat (it undoes the first open).
    if (open) close();
    if (pokes.current.length >= 4) {
      pokes.current = [];
      hurt();
    } else {
      flash("angry", 1400);
    }
  };

  const bubbleHide = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onLauncherEnter = (e: React.PointerEvent) => {
    if (bubbleHide.current) clearTimeout(bubbleHide.current);
    if (anticRef.current === "offended") {
      if (e.pointerType === "mouse" && !reducedMotion()) dodge();
      return;
    }
    if (anticRef.current !== "none") return;
    if (open || pending) return;
    if (mood === "sleepy") wakeUp();
    else flash("surprised", 800);
  };
  // After a wake-up greeting the bubble fades away a few seconds after the pointer leaves.
  const onLauncherLeave = () => {
    if (bubbleHide.current) clearTimeout(bubbleHide.current);
    bubbleHide.current = setTimeout(() => setBubble(false), 4000);
  };

  const close = useCallback(() => {
    setOpen(false);
    setMenu(false);
    requestAnimationFrame(() => launcherRef.current?.focus());
  }, []);

  // Esc closes (or closes the menu first); focus moves into the panel on open and view changes.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (menu) setMenu(false);
      else close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, menu, close]);

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => {
      if (view === "chat" && inputRef.current) inputRef.current.focus();
      else panelRef.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    });
  }, [open, view]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, pending]);

  if (pathname?.startsWith("/assistant")) return null;

  const dismissBubble = () => setBubble(false);

  const toggle = () => {
    dismissBubble();
    if (greeting) {
      stopGreeting();
      setMood("idle");
    }
    if (open) return close();
    setOpen(true);
    setCalling(false);
    sessionStorage.setItem(OPENED_KEY, "1");
    flash("surprised", 700);
  };

  const send = (text: string) => {
    const question = text.trim();
    if (!question || pending) return;
    setView("chat");
    setError(null);
    setDraft("");
    setMessages((m) => [...m, { id: `local-${Date.now()}`, role: "user", content: question }]);
    if (moodTimer.current) clearTimeout(moodTimer.current);
    setMood("thinking");
    startTransition(async () => {
      const res = await askWidget(question, conversationId);
      if (res.ok) {
        setConversationId(res.conversationId);
        setMessages((m) => [...m, { id: res.messageId, role: "assistant", content: res.content, sources: res.sources, mode: res.mode }]);
        flash("talking", 1400);
      } else {
        if (res.conversationId) setConversationId(res.conversationId);
        setError(ERRORS[res.error]);
        flash("confused", 2600);
      }
    });
  };

  // ── Attach a document: upload (or a DEMO letter) → explanation card in the chat ──
  const attach = (input: { file?: File; demo?: string; label: string }) => {
    if (pending) return;
    setAttachOpen(false);
    setView("chat");
    setError(null);
    setMessages((m) => [...m, { id: `local-${Date.now()}`, role: "user", content: `📎 ${input.label}` }]);
    if (moodTimer.current) clearTimeout(moodTimer.current);
    setMood("thinking");
    const fd = new FormData();
    if (input.file) fd.set("file", input.file);
    if (input.demo) fd.set("demo", input.demo);
    if (conversationId) fd.set("conversationId", conversationId);
    fd.set("language", voice.lang.slice(0, 2));
    startTransition(async () => {
      const res = await attachDocument(fd);
      if (res.ok) {
        setConversationId(res.conversationId);
        setMessages((m) => [
          ...m,
          { id: res.messageId, role: "assistant", content: res.content, mode: "DOCUMENT", doc: { documentId: res.documentId, filename: res.filename, analysis: res.analysis, isDemo: res.isDemo, mode: res.mode } },
        ]);
        // A found deadline gets the happy bounce; otherwise a calm happy face.
        flash(res.analysis.deadline ? "talking" : "happy", 1600);
      } else {
        if (res.conversationId) setConversationId(res.conversationId);
        setError(res.error);
        flash("confused", 2600);
      }
    });
  };

  const newConversation = () => {
    setMessages([]);
    setConversationId(null);
    setError(null);
    setMenu(false);
    setView("chat");
  };

  const face: Mood = pending ? "thinking" : voice.listening ? "listening" : mood;
  const poweredBy = aiLabel ? `Powered by ${aiLabel} · answers from verified guides` : "Answers from verified guides (AI not configured)";

  return (
    <div className="assistant-widget">
      {open && (
        <div
          ref={panelRef}
          id="assistant-panel"
          role="dialog"
          aria-modal="false"
          aria-label="AustriaStart assistant"
          className="assistant-panel fixed inset-0 z-[60] flex flex-col overflow-hidden bg-surface-2 sm:inset-auto sm:bottom-28 sm:right-7 sm:h-[min(660px,calc(100dvh-9rem))] sm:w-[420px] sm:rounded-[28px] sm:shadow-[0_30px_70px_-25px_rgba(27,29,31,0.55)]"
        >
          {view === "welcome" ? (
            <div className="assistant-welcome flex flex-1 flex-col overflow-y-auto">
              <div className="flex items-center justify-between px-5 pt-5">
                <span className="rounded-[14px] ring-2 ring-white/80">
                  <Mascot mood={face} size={40} followPointer={false} blinking={false} />
                </span>
                <button type="button" onClick={close} className="assistant-round-btn assistant-round-btn-on-brand" aria-label="Close the assistant">
                  <X size={18} aria-hidden />
                </button>
              </div>
              <div className="px-6 pb-6 pt-10">
                <p className="font-display text-[2rem] font-medium leading-tight text-white/75">Hello 👋</p>
                <p className="font-display text-[2rem] font-semibold leading-tight text-white">How can we help?</p>
                {isDemo && <p className="mt-3 inline-block rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-bold text-demo">DEMO DATA account</p>}
              </div>
              <div className="mt-auto space-y-3 px-4 pb-5">
                {access === "ok" ? (
                  <>
                    <button type="button" data-autofocus onClick={() => setView("chat")} className="assistant-card assistant-card-glass flex w-full items-center gap-3 text-left">
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">Ask us anything</span>
                        <span className="block text-sm text-white/80">Answers from verified guides, 24/7</span>
                      </span>
                      <MessageCircle size={22} className="text-white" aria-hidden />
                    </button>
                    <div className="assistant-card assistant-card-glass space-y-1.5">
                      <p className="text-sm font-semibold">Popular questions</p>
                      {SUGGESTIONS.map((q) => (
                        <button key={q} type="button" onClick={() => send(q)} className="block w-full rounded-xl px-2 py-1.5 text-left text-sm text-white/90 hover:bg-white/15">
                          {q}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="assistant-card assistant-card-glass space-y-3">
                    <p className="font-semibold">{access === "signin" ? "Sign in to chat with the assistant" : "Verify your email to start chatting"}</p>
                    <p className="text-sm text-white/80">
                      {access === "signin"
                        ? "It answers questions about permits, registration, studies, work and benefits, and uses your profile to make answers relevant."
                        : "We sent a link to your university email. Once it is confirmed, the assistant is ready."}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {access === "signin" ? (
                        <>
                          <Link href="/login" data-autofocus onClick={close} className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#8a1c23] hover:opacity-90">Sign in</Link>
                          <Link href="/register" onClick={close} className="rounded-full border border-white/50 px-4 py-2 text-sm font-semibold text-white hover:bg-white/15">Create account</Link>
                        </>
                      ) : (
                        <Link href="/verify" data-autofocus onClick={close} className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#8a1c23] hover:opacity-90">Verify email</Link>
                      )}
                    </div>
                  </div>
                )}
                <p className="text-center text-[11px] text-white/75">{poweredBy}</p>
              </div>
            </div>
          ) : (
            <>
              <div className="relative flex items-center justify-between gap-2 px-4 pb-2 pt-4">
                <button type="button" onClick={() => setMenu((m) => !m)} className="assistant-round-btn" aria-label="More options" aria-expanded={menu} aria-haspopup="menu">
                  <MoreHorizontal size={18} aria-hidden />
                </button>
                <div className="flex min-w-0 items-center gap-2.5 rounded-full bg-surface px-3 py-1.5 shadow-sm">
                  <Mascot mood={face} size={32} followPointer={false} blinking={false} />
                  <div className="min-w-0 leading-tight">
                    <p className="flex items-center gap-1.5 text-sm font-semibold">
                      AustriaStart assistant <span className="h-2 w-2 shrink-0 rounded-full bg-ok" aria-label="online" role="img" />
                    </p>
                    <p className="truncate text-xs text-muted">{pending ? "Looking through verified guides…" : "Your student-life guide"}</p>
                  </div>
                </div>
                <button type="button" onClick={close} className="assistant-round-btn" aria-label="Close the assistant">
                  <X size={18} aria-hidden />
                </button>
                {menu && (
                  <div role="menu" className="absolute left-4 top-14 z-10 w-60 overflow-hidden rounded-2xl border border-line bg-surface py-1 text-sm shadow-lg">
                    <button type="button" role="menuitem" onClick={() => { setMenu(false); setView("welcome"); }} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-surface-2">
                      <ArrowLeft size={15} aria-hidden /> Back to start
                    </button>
                    <button type="button" role="menuitem" onClick={newConversation} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-surface-2">
                      <RotateCcw size={15} aria-hidden /> New conversation
                    </button>
                    <Link role="menuitem" href={conversationId ? `/assistant?c=${conversationId}` : "/assistant"} onClick={close} className="flex items-center gap-2 px-3 py-2 hover:bg-surface-2">
                      <History size={15} aria-hidden /> Open full history
                    </Link>
                  </div>
                )}
              </div>

              <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3" aria-live="polite">
                <div className="flex items-end gap-2">
                  <Mascot mood="happy" size={26} followPointer={false} blinking={false} />
                  <p className="max-w-[85%] rounded-2xl rounded-bl-md bg-surface px-3.5 py-2.5 text-sm shadow-sm">
                    Hi! I answer questions about student life in Austria from verified guides and show the official source. What would you like to know?
                  </p>
                </div>
                {messages.map((m) =>
                  m.role === "user" ? (
                    <p key={m.id} className="ml-auto w-fit max-w-[85%] whitespace-pre-line rounded-2xl rounded-br-md bg-accent px-3.5 py-2.5 text-sm text-accent-ink">{m.content}</p>
                  ) : (
                    <div key={m.id} className="flex items-end gap-2">
                      <Mascot mood="happy" size={26} followPointer={false} blinking={false} />
                      <article className="min-w-0 max-w-[88%] rounded-2xl rounded-bl-md bg-surface p-3.5 text-sm shadow-sm">
                        {m.mode === "RETRIEVAL_ONLY" && <p className="mb-2 text-xs font-semibold text-warn">Matching verified content (AI not configured)</p>}
                        {m.doc ? (
                          <DocumentCard doc={m.doc} onNavigate={close} />
                        ) : (
                          <div className="assistant-answer">
                            <Markdown text={m.content} citeHref={(id) => (m.sources?.some((s) => s.id === id) ? `#w-${m.id}-${id}` : null)} />
                          </div>
                        )}
                        {m.sources && m.sources.length > 0 && (
                          <ul className="mt-3 space-y-1.5 border-t border-line pt-2.5">
                            {m.sources.map((s) => (
                              <li key={s.id} id={`w-${m.id}-${s.id}`} className="flex items-start gap-2 text-xs">
                                <span className="shrink-0 whitespace-nowrap rounded bg-legal-soft px-1 font-bold text-legal">{s.id}</span>
                                <span className="min-w-0">
                                  <Link href={s.internalUrl} className="font-semibold hover:underline" onClick={close}>{s.title}</Link>{" "}
                                  <span className="text-muted">· {STATUS_LABEL[s.verificationStatus] ?? s.verificationStatus}</span>
                                  {s.url && (
                                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="ml-1.5 inline-flex items-center gap-0.5 text-legal underline">
                                      official page <ExternalLink size={10} aria-hidden />
                                    </a>
                                  )}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </article>
                    </div>
                  ),
                )}
                {messages.length === 0 && (
                  <div className="flex flex-wrap gap-2 pl-8">
                    {SUGGESTIONS.map((q) => (
                      <button key={q} type="button" onClick={() => send(q)} className="rounded-full border border-line bg-surface px-3 py-1.5 text-left text-xs hover:border-accent">
                        {q}
                      </button>
                    ))}
                  </div>
                )}
                {pending && (
                  <p className="flex items-center gap-2 pl-8 text-sm text-muted" role="status">
                    <span className="assistant-dots" aria-hidden><i /><i /><i /></span> Thinking…
                  </p>
                )}
                {error && <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
              </div>

              <div className="px-4 pb-3 pt-2">
                {attachOpen && (
                  <div id="assistant-attach" className="mb-2 space-y-2 rounded-2xl border border-line bg-surface p-3 text-sm shadow-sm">
                    <p className="font-semibold">Explain a letter or document</p>
                    <p className="rounded-lg bg-warn-soft px-2 py-1.5 text-xs text-warn">
                      Demo: the free Gemini tier may use uploaded content to improve Google products. Upload DEMO documents only, never real letters.
                    </p>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png"
                      className="sr-only"
                      aria-label="Choose a PDF, JPG or PNG file"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) attach({ file, label: file.name });
                      }}
                    />
                    <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-accent-ink hover:opacity-90">
                      <Upload size={14} aria-hidden /> Upload PDF, JPG or PNG (max 5 MB)
                    </button>
                    <p className="text-xs text-muted">Or try a DEMO letter:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {DEMO_LETTERS.map((l) => (
                        <button key={l.key} type="button" onClick={() => attach({ demo: l.key, label: l.filename })} className="rounded-full border border-line px-2.5 py-1 text-xs hover:border-accent hover:bg-accent-soft">
                          {l.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <form
                  className="flex items-end gap-2 rounded-[22px] border-2 border-accent bg-surface p-1.5 pl-4 focus-within:ring-2 focus-within:ring-accent/30"
                  onSubmit={(e) => {
                    e.preventDefault();
                    send(draft);
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setAttachOpen((o) => !o)}
                    aria-expanded={attachOpen}
                    aria-controls="assistant-attach"
                    aria-label="Attach a document"
                    title="Attach a document"
                    className="-ml-2.5 grid h-[38px] w-[34px] shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
                  >
                    <Paperclip size={18} aria-hidden />
                  </button>
                  <label htmlFor="assistant-widget-input" className="sr-only">Your question</label>
                  <textarea
                    id="assistant-widget-input"
                    ref={inputRef}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        send(draft);
                      }
                    }}
                    rows={1}
                    maxLength={2000}
                    placeholder="Ask a question…"
                    className="max-h-28 min-h-[38px] flex-1 resize-none bg-transparent py-2 text-sm outline-none focus:outline-none focus-visible:outline-none"
                  />
                  {voice.supported && (
                    <button
                      type="button"
                      onClick={() => (voice.listening ? voice.stop() : voice.start())}
                      aria-pressed={voice.listening}
                      aria-label={voice.listening ? "Stop voice input" : "Start voice input"}
                      title={voice.listening ? "Stop" : "Speak"}
                      className={`grid h-[38px] w-[38px] shrink-0 place-items-center rounded-full transition ${voice.listening ? "assistant-mic-live bg-accent text-accent-ink" : "text-muted hover:bg-surface-2 hover:text-ink"}`}
                    >
                      {voice.listening ? <Square size={14} aria-hidden /> : <Mic size={18} aria-hidden />}
                    </button>
                  )}
                  <button type="submit" disabled={pending || !draft.trim()} className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-full bg-accent text-accent-ink transition hover:opacity-90 disabled:opacity-40" aria-label="Send question">
                    <SendHorizontal size={17} aria-hidden />
                  </button>
                </form>
                {voice.supported && (
                  <div className="mt-2 flex items-center justify-center gap-2 text-[11px] text-muted">
                    <label htmlFor="assistant-voice-lang">Voice language</label>
                    <select
                      id="assistant-voice-lang"
                      value={voice.lang}
                      onChange={(e) => voice.setLang(e.target.value as SpeechLang)}
                      className="rounded-full border border-line bg-surface px-2 py-0.5 text-[11px]"
                    >
                      {SPEECH_LANGS.map((l) => (
                        <option key={l.code} value={l.code}>{l.label}</option>
                      ))}
                    </select>
                    <span>· speech is recognised by your browser’s service (Google or Apple)</span>
                  </div>
                )}
                {voice.listening && <p role="status" className="mt-1 text-center text-xs font-semibold text-accent">Listening… speak now</p>}
                {voice.error && (
                  <p role="alert" className="mt-1 text-center text-xs text-danger">
                    {voice.error === "denied" ? "Microphone access was blocked. Allow it in the browser to use voice input." : voice.error === "no-speech" ? "I didn’t hear anything. Try again." : "Voice input failed. Type your question instead."}
                  </p>
                )}
                <p className="mt-2 text-center text-[11px] text-muted">{poweredBy}. Information, not legal advice.</p>
              </div>
            </>
          )}
        </div>
      )}

      <div
        ref={dockRef}
        data-antic={antic}
        className={`assistant-dock fixed flex items-end gap-3 ${greeting ? "is-greeting" : ""} ${antic === "running" ? "is-running z-[80]" : antic === "dragged" ? "is-dragged z-[80]" : "z-[55]"} ${open ? "max-sm:hidden" : ""}`}
        style={{ transform: offset.x || offset.y ? `translate(${offset.x}px, ${offset.y}px)` : undefined }}
        onPointerLeave={onLauncherLeave}
      >
        {say && (
          <div key={say} role="status" className="assistant-bubble assistant-say mb-3 rounded-2xl rounded-br-sm bg-surface px-4 py-2.5 text-sm font-semibold shadow-[0_12px_30px_-12px_rgba(27,29,31,0.45)]">
            {say}
          </div>
        )}
        {bubble && !open && !say && (
          <div className="assistant-bubble relative mb-3 max-w-[210px] rounded-2xl rounded-br-sm bg-surface px-4 py-2.5 text-sm shadow-[0_12px_30px_-12px_rgba(27,29,31,0.45)]">
            <button type="button" onClick={toggle} className="text-left">
              <strong className="block">Hi there!</strong>
              How can I help? Ask me anything.
            </button>
            <button type="button" onClick={dismissBubble} className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full border border-line bg-surface text-muted hover:text-ink" aria-label="Dismiss the greeting">
              <X size={12} aria-hidden />
            </button>
          </div>
        )}
        <span className={`assistant-glow ${calling && face !== "sleepy" ? "is-calling" : ""}`}>
        <button
          ref={launcherRef}
          type="button"
          onClick={onLauncherClick}
          onPointerDown={onLauncherPointerDown}
          onPointerMove={onLauncherPointerMove}
          onPointerUp={onLauncherPointerUp}
          onPointerCancel={onLauncherPointerUp}
          onPointerEnter={onLauncherEnter}
          onFocus={() => mood === "sleepy" && wakeUp()}
          onTouchStart={() => mood === "sleepy" && wakeUp()}
          aria-expanded={open}
          aria-controls="assistant-panel"
          aria-label={open ? "Close the assistant" : "Open the assistant"}
          className={`assistant-launcher rounded-[18px] ${face === "talking" ? "assistant-bounce" : ""} ${face === "startled" ? "assistant-startle" : ""} ${face === "angry" || face === "hurt" ? "assistant-shake" : ""}`}
          data-mood={face}
        >
          <Mascot mood={face} size={LAUNCHER_SIZE} zzz fx />
        </button>
        </span>
      </div>
    </div>
  );
}
