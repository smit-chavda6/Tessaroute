"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ALIASES, type AliasId } from "@/lib/data";

/*
  A browser-only copy of the gateway's routing rules (backend/app/routing.py and
  circuit_breaker.py, default settings): 3 attempts per provider with
  exponential backoff and jitter, then the next provider in the chain; 5
  failed requests in a row open a provider's circuit for 30 s; after that one
  request probes it (half-open).
*/

type P = "openai" | "anthropic" | "gemini";
const CHAIN: P[] = ["openai", "anthropic", "gemini"];
const NAME: Record<P, string> = { openai: "OpenAI", anthropic: "Anthropic", gemini: "Gemini" };
const ATTEMPTS = 3;
const THRESHOLD = 5;
const COOLDOWN_MS = 30_000;
const AUTO_MS = 2600;

type Circuit = { state: "closed" | "open" | "half_open"; fails: number; openedAt: number };
type Circuits = Record<P, Circuit>;
type Tone = "ok" | "warn" | "bad" | "dim";
type Line = { t: number; text: string; tone?: Tone };
type Result = { n: number; lines: Line[]; served: P | null; model: string; retries: number; ms: number };

const fresh = (): Circuits => ({
  openai: { state: "closed", fails: 0, openedAt: 0 },
  anthropic: { state: "closed", fails: 0, openedAt: 0 },
  gemini: { state: "closed", fails: 0, openedAt: 0 },
});

const modelFor = (alias: AliasId, p: P) => ALIASES.find((a) => a.id === alias)!.models[p];

function route(
  prev: Circuits,
  broken: Record<P, boolean>,
  alias: AliasId,
  now: number,
  rand: () => number,
  n: number,
): { circuits: Circuits; result: Result } {
  const circuits = structuredClone(prev);
  const lines: Line[] = [{ t: 0, text: `POST /v1/chat/completions  model="${alias}"`, tone: "dim" }];
  let t = 0;
  let retries = 0;
  let served: P | null = null;

  for (const p of CHAIN) {
    const c = circuits[p];
    const model = modelFor(alias, p);
    if (c.state === "open") {
      if (now - c.openedAt >= COOLDOWN_MS) {
        c.state = "half_open";
        lines.push({ t, text: `${p}  cooldown over, this request is the probe`, tone: "warn" });
      } else {
        lines.push({ t, text: `${p}  skipped, circuit open`, tone: "dim" });
        continue;
      }
    }
    if (!broken[p]) {
      t += Math.round(380 + rand() * 520);
      lines.push({ t, text: `${p}  ${model}  200 OK`, tone: "ok" });
      c.state = "closed";
      c.fails = 0;
      served = p;
      break;
    }
    for (let i = 0; i < ATTEMPTS; i++) {
      t += Math.round(110 + rand() * 90);
      lines.push({ t, text: `${p}  attempt ${i + 1}: 503 from upstream`, tone: "bad" });
      if (i < ATTEMPTS - 1) {
        const wait = Math.round(500 * 2 ** i * (0.5 + rand() * 0.5));
        lines.push({ t, text: `${" ".repeat(p.length)}  waiting ${wait} ms before retrying`, tone: "dim" });
        t += wait;
        retries++;
      }
    }
    c.fails++;
    if (c.state === "half_open" || c.fails >= THRESHOLD) {
      c.state = "open";
      c.openedAt = now;
      lines.push({ t, text: `${p}  circuit opened, skipped for 30 s`, tone: "warn" });
    } else {
      lines.push({ t, text: `${p}  gave up, failure ${c.fails} of ${THRESHOLD}`, tone: "warn" });
    }
  }
  if (!served) lines.push({ t, text: "502 all_providers_failed", tone: "bad" });

  return {
    circuits,
    result: { n, lines, served, model: served ? modelFor(alias, served) : "", retries, ms: t },
  };
}

type Lamp = "proceed" | "caution" | "stop";
function lampOf(c: Circuit): Lamp {
  if (c.state === "open") return "stop";
  if (c.state === "half_open" || c.fails > 0) return "caution";
  return "proceed";
}
function stateText(c: Circuit, now: number) {
  if (c.state === "open") {
    const s = Math.ceil((COOLDOWN_MS - (now - c.openedAt)) / 1000);
    return s > 0 ? `Circuit open, probe in ${s} s` : "Circuit open, next request probes";
  }
  if (c.state === "half_open") return "Half-open, probing";
  if (c.fails > 0) return `Closed, ${c.fails} of ${THRESHOLD} failures`;
  return "Closed, healthy";
}

// diagram geometry (viewBox 1000 x 300)
const Y: Record<P, number> = { openai: 60, anthropic: 150, gemini: 240 };
const branch = (p: P) => `M500 150 C 565 150 565 ${Y[p]} 630 ${Y[p]} H 958`;
const LAMP_FILL: Record<Lamp, string> = { proceed: "var(--proceed)", caution: "var(--caution)", stop: "var(--stop)" };
// SVG presentation attributes cannot read CSS variables, so colours go through style.
const TRACK = "var(--enamel-line)";
const ROUTE = "var(--route)";
const STOP = "var(--stop)";

const INITIAL_BROKEN: Record<P, boolean> = { openai: false, anthropic: false, gemini: false };
const initial = route(fresh(), INITIAL_BROKEN, "balanced", 0, () => 0.5, 0);

export function SignalPanel() {
  const [alias, setAlias] = useState<AliasId>("balanced");
  const [broken, setBroken] = useState(INITIAL_BROKEN);
  const [circuits, setCircuits] = useState<Circuits>(initial.circuits);
  const [result, setResult] = useState<Result>(initial.result);
  const [auto, setAuto] = useState(true);
  const [reduced, setReduced] = useState(false);
  const [inView, setInView] = useState(false);
  const [now, setNow] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  // keep the latest values for the interval without re-creating it
  const live = useRef({ alias, broken, circuits, n: result.n });
  live.current = { alias, broken, circuits, n: result.n };

  const send = useCallback(() => {
    const { alias, broken, circuits, n } = live.current;
    const t = Date.now();
    const next = route(circuits, broken, alias, t, Math.random, n + 1);
    setCircuits(next.circuits);
    setResult(next.result);
    setNow(t);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    const io = new IntersectionObserver(([e]) => setInView(e!.isIntersecting), { threshold: 0.2 });
    if (ref.current) io.observe(ref.current);
    return () => {
      mq.removeEventListener("change", on);
      io.disconnect();
    };
  }, []);

  const running = auto && !reduced && inView;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(send, AUTO_MS);
    return () => clearInterval(id);
  }, [running, send]);

  // countdown for open circuits
  const anyOpen = CHAIN.some((p) => circuits[p].state === "open");
  useEffect(() => {
    if (!anyOpen) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [anyOpen]);

  const reset = () => {
    setBroken(INITIAL_BROKEN);
    const r = route(fresh(), INITIAL_BROKEN, alias, Date.now(), Math.random, result.n + 1);
    setCircuits(r.circuits);
    setResult(r.result);
  };

  const served = result.served;
  const trainPath = served ? `M150 150 H500 ${branch(served).slice(8)}` : "M150 150 H330";

  return (
    <div className="panel" ref={ref}>
      <div className="panel-bar">
        <span className="label" id="alias-label">
          Model your app asks for
        </span>
        <div className="seg" role="group" aria-labelledby="alias-label">
          {ALIASES.map((a) => (
            <button key={a.id} type="button" aria-pressed={alias === a.id} onClick={() => setAlias(a.id)}>
              {a.id}
            </button>
          ))}
        </div>
        <div className="actions" style={{ marginLeft: "auto" }}>
          <button type="button" className="panel-btn primary" onClick={send}>
            Send a request
          </button>
          {!reduced && (
            <button type="button" className="panel-btn" onClick={() => setAuto((v) => !v)} aria-pressed={!auto}>
              {auto ? "Pause traffic" : "Resume traffic"}
            </button>
          )}
          <button type="button" className="panel-btn" onClick={reset}>
            Reset
          </button>
        </div>
      </div>

      <svg
        className="diagram"
        viewBox="0 0 1000 300"
        role="img"
        aria-label={
          served
            ? `Route set from your app through Tessaroute to ${NAME[served]}`
            : "No route set: every provider failed"
        }
      >
        {/* base track */}
        <g fill="none" style={{ stroke: TRACK }} strokeWidth="5" strokeLinecap="round">
          <path d="M150 150 H330" />
          {CHAIN.map((p) => (
            <path key={p} d={branch(p)} strokeDasharray={circuits[p].state === "open" ? "2 14" : undefined} />
          ))}
        </g>
        {/* the set route */}
        <g fill="none" style={{ stroke: ROUTE }} strokeWidth="5" strokeLinecap="round">
          <path d="M150 150 H330" style={{ stroke: served ? ROUTE : STOP }} />
          {served && <path d={branch(served)} />}
        </g>

        <rect x="20" y="122" width="130" height="56" rx="6" style={{ fill: "var(--enamel-2)", stroke: TRACK }} strokeWidth="2" />
        <text x="85" y="157" textAnchor="middle" className="d-box">
          Your app
        </text>

        <rect x="330" y="108" width="170" height="84" rx="6" style={{ fill: "var(--deep-2)", stroke: ROUTE }} strokeWidth="2" />
        <text x="415" y="145" textAnchor="middle" className="d-junction">
          Tessaroute
        </text>
        <text x="415" y="171" textAnchor="middle" className="d-sub">
          retry, fallback, breaker
        </text>

        {CHAIN.map((p) => {
          const y = Y[p];
          const lamp = lampOf(circuits[p]);
          return (
            <g key={p}>
              <rect x="669" y={y - 20} width="4" height="20" style={{ fill: TRACK }} />
              <circle cx="671" cy={y - 28} r="11" style={{ fill: "#0a0c10" }} />
              <circle cx="671" cy={y - 28} r="7" style={{ fill: LAMP_FILL[lamp] }} />
              <text x="700" y={y - 14} className="d-name">
                {NAME[p]}
              </text>
              <text x="700" y={y + 30} className="d-model">
                {modelFor(alias, p)}
              </text>
              <rect x="956" y={y - 15} width="8" height="30" rx="2" style={{ fill: served === p ? ROUTE : TRACK }} />
            </g>
          );
        })}

        {!reduced && (
          <circle key={result.n} r="9" className="train" style={{ fill: served ? ROUTE : STOP, stroke: "#0a0c10" }} strokeWidth="3">
            <animateMotion dur={served ? "1.1s" : "0.5s"} fill="freeze" path={trainPath} />
          </circle>
        )}
      </svg>

      <div className="panel-body">
        <div className="switches">
          {CHAIN.map((p) => {
            const c = circuits[p];
            return (
              <div className="switch" key={p}>
                <span className="lamp" data-s={lampOf(c)} aria-hidden="true" />
                <div>
                  <div className="switch-name">{NAME[p]}</div>
                  <div className="switch-state" aria-live="polite">
                    {stateText(c, now)}
                  </div>
                </div>
                <button
                  type="button"
                  className="panel-btn"
                  aria-pressed={broken[p]}
                  onClick={() => setBroken((b) => ({ ...b, [p]: !b[p] }))}
                >
                  {broken[p] ? `Repair ${NAME[p]}` : `Break ${NAME[p]}`}
                </button>
              </div>
            );
          })}
        </div>

        <div className="log" aria-label="What the gateway did with the last request">
          {result.lines.map((l, i) => (
            <div className="log-row" key={`${result.n}-${i}`}>
              <span className="log-t">{l.t} ms</span>
              <span className={l.tone}>{l.text}</span>
            </div>
          ))}
          <p className="log-summary" aria-live="polite">
            {served
              ? `Answered by ${NAME[served]} (${result.model}) after ${(result.ms / 1000).toFixed(1)} s` +
                (result.retries ? `, ${result.retries} retries` : "") +
                (served !== "openai" ? ", fallback used." : ".")
              : "No provider answered. Your app gets a 502 listing every attempt."}
          </p>
        </div>
      </div>

      <div className="legend">
        <span>
          <i className="lamp" data-s="proceed" /> Closed, serving
        </span>
        <span>
          <i className="lamp" data-s="caution" /> Failing or probing
        </span>
        <span>
          <i className="lamp" data-s="stop" /> Open, skipped
        </span>
        <span style={{ marginLeft: "auto" }}>Runs in your browser with the gateway&apos;s default settings.</span>
      </div>
    </div>
  );
}
