import { CodeSwap, Commands, CostCalculator, Dashboard } from "@/components/Sections";
import { SignalPanel } from "@/components/SignalPanel";
import { GitHubIcon, Logo, ThemeToggle } from "@/components/ui";
import { ALIASES, PHASES, PIPELINE, PRICES, PRICING_VERSION, REPO_URL, STACK, STATS } from "@/lib/data";

const perMillion = (model: string) => {
  const p = PRICES[model];
  if (!p) return null;
  const f = (v: number) => `$${+(v * 1000).toFixed(2)}`;
  return `${f(p.in)} in, ${f(p.out)} out`;
};

export default function Home() {
  return (
    <>
      <a href="#main" className="skip">
        Skip to content
      </a>
      <header className="nav">
        <div className="wrap nav-inner">
          <a href="#top" className="wordmark" aria-label="Tessaroute, back to top">
            <Logo />
            Tessaroute
          </a>
          <nav className="nav-links" aria-label="Sections">
            <a href="#how">How it works</a>
            <a href="#models">Models</a>
            <a href="#dashboard">Dashboard</a>
            <a href="#cost">Cost</a>
            <a href="#run">Run it</a>
          </nav>
          <ThemeToggle />
          <a className="btn btn-solid nav-gh" href={REPO_URL} target="_blank" rel="noopener">
            <GitHubIcon />
            GitHub
          </a>
        </div>
      </header>

      <main id="main">
        {/* ---------- hero ---------- */}
        <section className="hero" id="top">
          <div className="wrap">
            <h1 className="display">
              One endpoint
              <br />
              for every model.
            </h1>
            <div className="hero-copy">
              <p className="lede">
                Tessaroute is an OpenAI-compatible gateway in front of OpenAI, Anthropic, Gemini and Azure. When a
                provider fails, it retries, moves your request to a model of the same tier on the next provider, and
                stops calling the broken one until it recovers.
              </p>
              <div className="actions">
                <a className="btn btn-solid" href="#run">
                  Run it locally
                </a>
                <a className="btn btn-line" href={REPO_URL} target="_blank" rel="noopener">
                  <GitHubIcon />
                  Read the source
                </a>
              </div>
            </div>
            <SignalPanel />
            <p className="small" style={{ marginTop: "1rem" }}>
              Break a provider and send a few requests. After five failed requests in a row its circuit opens and
              traffic stops trying it for 30 seconds.
            </p>
          </div>
        </section>

        {/* ---------- drop-in ---------- */}
        <section className="section" id="how">
          <div className="wrap two-col">
            <div>
              <h2 className="h2">Keep your OpenAI client. Change where it points.</h2>
              <p className="body" style={{ marginTop: "1.1rem" }}>
                The gateway speaks the OpenAI chat completions API, so any SDK that can set a base URL works without
                other changes. The highlighted lines are the only ones that differ.
              </p>
              <dl className="notes">
                <div>
                  <dt>Ask for a tier or a model</dt>
                  <dd>
                    Send <code>smart</code>, <code>balanced</code> or <code>fast</code>, or a concrete id like{" "}
                    <code>claude-sonnet-5-5</code>, which goes to its own provider first.
                  </dd>
                </div>
                <div>
                  <dt>Streaming works</dt>
                  <dd>Server-sent events pass through. Fallback applies until the first token arrives.</dd>
                </div>
                <div>
                  <dt>Every response says what happened</dt>
                  <dd>
                    A <code>gateway</code> field lists the provider that answered, retries, the fallback chain, cache
                    status and cost.
                  </dd>
                </div>
              </dl>
            </div>
            <CodeSwap />
          </div>
        </section>

        {/* ---------- request path ---------- */}
        <section className="section">
          <div className="wrap">
            <div className="section-head split">
              <h2 className="h2">Five stages between your request and the model</h2>
              <p className="body">
                Each stage is its own module in the FastAPI backend with its own tests. A request that hits the cache
                stops at stage two and costs nothing.
              </p>
            </div>
            <ol className="path">
              {PIPELINE.map((s, i) => (
                <li className="stop" key={s.name}>
                  <span className="stop-n" aria-hidden="true">
                    {i + 1}
                  </span>
                  <h3 className="h3">{s.name}</h3>
                  <p className="stop-file">{s.file}</p>
                  <ul>
                    {s.points.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ---------- models ---------- */}
        <section className="section" id="models">
          <div className="wrap">
            <div className="section-head split">
              <h2 className="h2">Ask for a tier, not a vendor</h2>
              <p className="body">
                Each alias names one model per provider. On fallback the request stays in its tier, so a{" "}
                <code>smart</code> request never lands on a small model. When providers ship new models, you edit{" "}
                <code>backend/models.yaml</code> and client code stays the same.
              </p>
            </div>
            <div className="table-wrap">
              <table>
                <caption className="sr-only">Models behind each alias, with prices per million tokens</caption>
                <thead>
                  <tr>
                    <th scope="col" className="label">
                      Alias
                    </th>
                    <th scope="col" className="label">
                      OpenAI
                    </th>
                    <th scope="col" className="label">
                      Anthropic
                    </th>
                    <th scope="col" className="label">
                      Gemini
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {ALIASES.map((a) => (
                    <tr key={a.id}>
                      <th scope="row">
                        <span className="alias-name">{a.id}</span>
                        <span className="price">{a.blurb}</span>
                      </th>
                      {(["openai", "anthropic", "gemini"] as const).map((p) => (
                        <td key={p}>
                          <span className="model">{a.models[p]}</span>
                          <span className="price">{perMillion(a.models[p])}</span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="small" style={{ marginTop: "1rem" }}>
              Prices are USD per million tokens from <code>pricing.yaml</code> version {PRICING_VERSION}. Azure OpenAI
              and Azure AI Foundry use your own deployment names.
            </p>
          </div>
        </section>

        {/* ---------- dashboard ---------- */}
        <section className="section" id="dashboard">
          <div className="wrap">
            <div className="section-head split">
              <h2 className="h2">See every request, what it cost and where it went</h2>
              <p className="body">
                The dashboard reads the gateway&apos;s request log: one Postgres row per call. On a 100,000-row seed the
                overview shows its first numbers in about half a second.
              </p>
            </div>
            <Dashboard />
          </div>
        </section>

        {/* ---------- cost ---------- */}
        <section className="section" id="cost">
          <div className="wrap">
            <div className="section-head split">
              <h2 className="h2">What the cache saves at your volume</h2>
              <p className="body">
                Repeat questions are answered from Redis, and questions that mean the same thing are matched in
                pgvector. The gateway records what each hit would have cost.
              </p>
            </div>
            <CostCalculator />
          </div>
        </section>

        {/* ---------- build ---------- */}
        <section className="section" id="build">
          <div className="wrap two-col">
            <div>
              <h2 className="h2">Built in twelve phases, each tested before the next</h2>
              <p className="body" style={{ marginTop: "1.1rem" }}>
                Every phase had a written definition of done, passed lint, type checks and tests, and landed as one
                commit.
              </p>
              <div className="facts" style={{ marginTop: "2rem" }}>
                {STATS.map((s) => (
                  <div className="fact" key={s.label}>
                    <b>
                      {s.value.toFixed(s.decimals)}
                      {s.suffix}
                    </b>
                    <span className="body">{s.label}</span>
                  </div>
                ))}
              </div>
              <dl className="stack">
                {Object.entries(STACK).map(([group, items]) => (
                  <div key={group}>
                    <dt>{group}</dt>
                    <dd>{items.join(", ")}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <ol className="phases" aria-label="Build phases">
              {PHASES.map(([title, text], i) => (
                <li className="phase" key={title}>
                  <span className="phase-n">{i + 1}</span>
                  <div>
                    <h3 className="label" style={{ fontSize: "1.02rem" }}>
                      {title}
                    </h3>
                    <p>{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ---------- run ---------- */}
        <section className="section run" id="run">
          <div className="wrap two-col">
            <div>
              <h2 className="h2">Run it on your machine</h2>
              <p className="body" style={{ marginTop: "1.1rem" }}>
                You need Docker. These commands start the gateway, the dashboard, Postgres and Redis, then load about
                100,000 demo requests. Open <code>http://localhost:8080</code> when they finish, and add provider keys
                to <code>backend/.env</code> to send real traffic.
              </p>
              <div className="actions" style={{ marginTop: "1.75rem" }}>
                <a className="btn btn-line" href={REPO_URL} target="_blank" rel="noopener">
                  <GitHubIcon />
                  Read the source on GitHub
                </a>
              </div>
            </div>
            <Commands />
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="wrap footer-inner">
          <span>Tessaroute, a multi-provider LLM gateway and dashboard.</span>
          <a href={REPO_URL} target="_blank" rel="noopener">
            smit-chavda6/Tessaroute on GitHub
          </a>
        </div>
      </footer>
    </>
  );
}
