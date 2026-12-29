"use client";

import { useId, useMemo, useState } from "react";
import { INR_PER_USD, PRICES, PRICING_VERSION, QUICKSTART, TOUR } from "@/lib/data";
import { CopyButton, money } from "./ui";

/* ---------------- change one line ---------------- */

// `!` at the start of a line marks it as one you change.
const SNIPPETS = [
  {
    id: "python",
    label: "Python",
    src: `from openai import OpenAI

client = OpenAI(
!    base_url="http://localhost:8000/v1",
!    api_key="sk-gw-...",  # your project key
)

resp = client.chat.completions.create(
!    model="balanced",  # or claude-sonnet-5-5
    messages=[{"role": "user", "content": "Hi"}],
)
print(resp.model_extra["gateway"]["provider"])`,
  },
  {
    id: "typescript",
    label: "TypeScript",
    src: `import OpenAI from "openai";

const client = new OpenAI({
!  baseURL: "http://localhost:8000/v1",
!  apiKey: process.env.TESSAROUTE_KEY,
});

const stream = await client.chat.completions.create({
!  model: "fast",
  messages: [{ role: "user", content: "Hello" }],
  stream: true,
});
for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0]?.delta?.content ?? "");
}`,
  },
  {
    id: "curl",
    label: "curl",
    src: `# every alias and model, with prices
!curl http://localhost:8000/v1/models \\
  -H "Authorization: Bearer $TESSAROUTE_KEY" | jq '.data[].id'`,
  },
];

export function CodeSwap() {
  const [i, setI] = useState(0);
  const base = useId();
  const s = SNIPPETS[i]!;
  const lines = s.src.split("\n");
  const raw = lines.map((l) => l.replace(/^!/, "")).join("\n");
  return (
    <div className="code">
      <div className="code-bar" role="tablist" aria-label="Language">
        {SNIPPETS.map((x, j) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            id={`${base}-t${j}`}
            aria-selected={i === j}
            aria-controls={`${base}-p`}
            className="tab"
            onClick={() => setI(j)}
          >
            {x.label}
          </button>
        ))}
        <CopyButton text={raw} />
      </div>
      <pre role="tabpanel" id={`${base}-p`} aria-labelledby={`${base}-t${i}`} tabIndex={0}>
        <code>
          {lines.map((l, n) => (
            <span key={n} className={`code-line${l.startsWith("!") ? " changed" : ""}`} data-n={n + 1}>
              {l.replace(/^!/, "") || " "}
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}

/* ---------------- dashboard ---------------- */

export function Dashboard() {
  const [i, setI] = useState(0);
  const base = useId();
  const t = TOUR[i]!;
  return (
    <div>
      <div className="tablist" role="tablist" aria-label="Dashboard pages">
        {TOUR.map((x, j) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            id={`${base}-t${j}`}
            aria-selected={i === j}
            aria-controls={`${base}-p`}
            onClick={() => setI(j)}
          >
            {x.label}
          </button>
        ))}
      </div>
      <div className="shot" role="tabpanel" id={`${base}-p`} aria-labelledby={`${base}-t${i}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={t.img} alt={`The ${t.label} page of the Tessaroute dashboard`} width={2160} height={1350} />
        <div>
          <h3 className="h3">{t.label}</h3>
          <p className="body" style={{ marginTop: "0.6rem" }}>
            {t.text}
          </p>
          <p className="small" style={{ marginTop: "1rem" }}>
            Reads from <code>{t.api}</code>
          </p>
        </div>
      </div>
    </div>
  );
}

/* ---------------- calculator ---------------- */

const MODELS = Object.keys(PRICES);
const reqFromSlider = (v: number) => Math.round(Math.pow(10, 3 + (v / 100) * 3) / 100) * 100; // 1k to 1M, log
const nf = (n: number) => n.toLocaleString("en-US");

function Slider(props: {
  id: string;
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  const fill = ((props.value - props.min) / (props.max - props.min)) * 100;
  return (
    <div className="field">
      <label htmlFor={props.id} className="field-top">
        {props.label}
        <output htmlFor={props.id}>{props.display}</output>
      </label>
      <input
        id={props.id}
        type="range"
        min={props.min}
        max={props.max}
        step={props.step ?? 1}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
        style={{ ["--fill" as string]: `${fill}%` }}
      />
    </div>
  );
}

export function CostCalculator() {
  const [model, setModel] = useState("claude-sonnet-5-5");
  const [reqV, setReqV] = useState(55);
  const [tin, setTin] = useState(1200);
  const [tout, setTout] = useState(400);
  const [hit, setHit] = useState(30);
  const [cur, setCur] = useState<"USD" | "INR">("USD");

  const req = reqFromSlider(reqV);
  const { direct, gw } = useMemo(() => {
    const p = PRICES[model]!;
    const perReq = (tin / 1000) * p.in + (tout / 1000) * p.out;
    const d = perReq * req * 30;
    return { direct: d, gw: d * (1 - hit / 100) };
  }, [model, req, tin, tout, hit]);
  const m = (v: number) => money(v, cur, INR_PER_USD);

  return (
    <div className="calc">
      <div className="calc-in">
        <div className="field">
          <label htmlFor="calc-model" className="field-top">
            Model
          </label>
          <select id="calc-model" value={model} onChange={(e) => setModel(e.target.value)}>
            {MODELS.map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
        </div>
        <Slider id="calc-req" label="Requests a day" value={reqV} display={nf(req)} min={0} max={100} onChange={setReqV} />
        <Slider id="calc-in" label="Input tokens per request" value={tin} display={nf(tin)} min={100} max={8000} step={100} onChange={setTin} />
        <Slider id="calc-out" label="Output tokens per request" value={tout} display={nf(tout)} min={50} max={4000} step={50} onChange={setTout} />
        <Slider id="calc-hit" label="Cache hit rate" value={hit} display={`${hit}%`} min={0} max={80} onChange={setHit} />
      </div>
      <div className="calc-out" aria-live="polite">
        <div className="calc-row">
          <span>Currency</span>
          <span className="cur" role="group" aria-label="Currency">
            {(["USD", "INR"] as const).map((c) => (
              <button key={c} type="button" aria-pressed={cur === c} onClick={() => setCur(c)}>
                {c}
              </button>
            ))}
          </span>
        </div>
        <div className="calc-row">
          <span>Calling the provider directly</span>
          <b>{m(direct)}</b>
        </div>
        <div className="calc-row">
          <span>Through Tessaroute</span>
          <b>{m(gw)}</b>
        </div>
        <div className="calc-save">
          <b>{m(direct - gw)}</b>
          <p className="body" style={{ marginTop: "0.6rem" }}>
            saved a month, because a cache hit never reaches the provider.
          </p>
          <p className="small" style={{ marginTop: "1.25rem" }}>
            30-day month at prices from <code>pricing.yaml</code> version {PRICING_VERSION}. INR uses a fixed ₹
            {INR_PER_USD} per $1 here; the dashboard fetches a live rate.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ---------------- quickstart ---------------- */

export function Commands() {
  return (
    <div className="code">
      <div className="code-bar">
        <span className="small" style={{ paddingLeft: "0.5rem", color: "var(--enamel-dim)" }}>
          Terminal
        </span>
        <CopyButton text={QUICKSTART.join("\n")} label="Copy all" />
      </div>
      <pre tabIndex={0}>
        <code>
          {QUICKSTART.map((l, n) => (
            <span key={l} className="code-line" data-n={n + 1}>
              <span className="prompt">$ </span>
              {l}
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}
