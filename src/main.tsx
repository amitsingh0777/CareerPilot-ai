import { materials } from "./materials";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { motion } from "motion/react";
import {
  Send,
  ArrowRight,
  ArrowUpRight,
  FileText,
  LayoutDashboard,
  BriefcaseBusiness,
  Route,
  Bookmark,
  ChartNoAxesCombined,
  Settings,
  LogOut,
  Shield,
  Sun,
  Moon,
  Check,
  Plus,
  Trash2,
  UploadCloud,
  ScanLine,
  ChevronRight,
  Target,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import type { Job, Skill, match, Catalog } from "../shared/domain";
import "./style.css";
type Resume = {
  id: string;
  name: string;
  date: number;
  status: string;
  method: string;
  tips?: string[];
  skills: Skill[];
};
type Report = ReturnType<typeof match> & {
  id: string;
  job: Job;
  resumeName: string;
  date: number;
  method: string;
  tasks: { name: string; task: string; hours: number; done: boolean }[];
};
type Data = {
  jobs: Job[];
  resumes: Resume[];
  reports: Report[];
  catalog: Catalog;
  aiEnabled: boolean;
  profile: {
    name: string;
    email: string;
    role: string;
    target: string;
    hours: number;
    saved: string[];
  };
};
const client = new QueryClient();
const base = "/api/v1";
async function api(
  path: string,
  body?: any,
  method = body ? "POST" : "GET",
  retry = true,
): Promise<any> {
  const form = body instanceof FormData;
  const r = await fetch(base + path, {
    method,
    headers: {
      "X-CareerPilot": "1",
      ...(form ? {} : { "Content-Type": "application/json" }),
    },
    body: form ? body : JSON.stringify(body),
  });
  if (r.status === 401 && !path.startsWith("/auth") && retry) {
    if (await api("/auth/refresh", {}, "POST", false).catch(() => null))
      return api(path, body, method, false);
    if (path === "/workspace") return null;
  }
  const data = await r.json().catch(() => null);
  if (!r.ok)
    throw Error(data?.error || "Could not complete this action. Try again.");
  return data;
}
function Logo() {
  return (
    <Link className="logo" to="/">
      <i>
        <Send size={21} />
      </i>
      CareerPilot <small>AI</small>
    </Link>
  );
}
function Landing() {
  return (
    <div className="landing">
      <header>
        <Logo />
        <nav>
          <a href="#features">How it works</a>
          <a href="#sample">Sample report</a>
        </nav>
        <div className="row">
          <Link to="/login">Sign in</Link>
          <Link className="btn" to="/register">
            Get started <ArrowUpRight />
          </Link>
        </div>
      </header>
      <main className="hero">
        <div>
          <div className="eyebrow">
            <span /> CAREER PLANNING
          </div>
          <h1>
            Find your fit.
            <br />
            <em>Close the gap.</em>
          </h1>
          <p>
            Compare your resume with a job description. See which skills you can
            already demonstrate and what to learn next.
          </p>
          <div className="row">
            <Link className="btn big" to="/register">
              Analyze my resume <ArrowRight />
            </Link>
            <a className="textlink" href="#features">
              How it works ↓
            </a>
          </div>
        </div>
        <motion.div
          id="sample"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="scene"
        >
          <div className="scenery" aria-hidden="true" />
          <div className="sample">
            <div className="between">
              <span className="caption">Sample report</span>
              <span className="caption">Pixelworks · Bengaluru</span>
            </div>
            <h3>Frontend Developer</h3>
            <div className="between">
              <b>Skill coverage</b>
              <strong>80%</strong>
            </div>
            <div className="meter" aria-hidden="true">
              {Array.from({ length: 25 }, (_, i) => (
                <span key={i} />
              ))}
            </div>
            <div className="line row">
              <Check /> React, JavaScript, CSS
            </div>
            <div className="line row">
              <Route /> Next up: Write your first React test
            </div>
          </div>
        </motion.div>
      </main>
      <section id="features" className="grid3">
        {[
          "Review your resume",
          "Compare with a role",
          "Build your roadmap",
        ].map((n, i) => {
          const Icon = [ScanLine, Target, Route][i];
          return (
            <article key={n}>
              <i>
                <Icon />
              </i>
              <h3>{n}</h3>
              <p>
                {
                  [
                    "Upload a PDF and confirm each skill against your experience.",
                    "See a breakdown of matched, partial and missing requirements.",
                    "Turn gaps into practical exercises and track your progress.",
                  ][i]
                }
              </p>
            </article>
          );
        })}
      </section>
    </div>
  );
}
function Auth({
  signup,
  submit,
}: {
  signup: boolean;
  submit: (b: any) => void;
}) {
  const { register, handleSubmit } = useForm();
  return (
    <div className="auth">
      <form className="card stack" onSubmit={handleSubmit(submit)}>
        <Logo />
        <h2>{signup ? "Create your account" : "Welcome back"}</h2>
        {signup && (
          <label>
            Name
            <input required {...register("name")} />
          </label>
        )}
        <label>
          Email
          <input required type="email" {...register("email")} />
        </label>
        <label>
          Password
          <input
            required
            minLength={8}
            placeholder="At least 8 characters"
            type="password"
            {...register("password")}
          />
        </label>
        <button>
          {signup ? "Create account" : "Sign in"} <ArrowRight />
        </button>
        <Link className="textlink" to={signup ? "/login" : "/register"}>
          {signup ? "Already registered? Sign in" : "Create an account"}
        </Link>
      </form>
    </div>
  );
}
type Run = (path: string, body?: any, next?: string, method?: string) => void;
type Audit = {
  modelUsed?: string;
  score: number;
  checks: [string, boolean, string][];
  missing: string[];
  tips?: string[];
  warning?: string;
};
function Review({ r, run, data }: { r: Resume; run: Run; data: Data }) {
  const [job, select] = useState(
    data.jobs.find((j) => j.title === data.profile.target)?.id ||
      data.jobs[0]?.id,
  );
  const [feedback, show] = useState<Audit>();
  const [busy, setBusy] = useState(false);
  const [error, warn] = useState("");
  async function analyze(ai: boolean) {
    setBusy(true);
    warn("");
    try {
      show(await api("/resumes/" + r.id + "/audit", { jobId: job, ai }));
    } catch {
      warn("Review unavailable. Restart the updated API and try again.");
    } finally {
      setBusy(false);
    }
  }
  const [skills, set] = useState(r.skills);
  function edit(i: number, data: Partial<Skill>) {
    set(skills.map((s, j) => (i === j ? { ...s, ...data } : s)));
  }
  return (
    <form
      className="card stack"
      onSubmit={(e) => {
        e.preventDefault();
        run("/resumes/" + r.id, { skills }, "/jobs");
      }}
    >
      <h3>{r.name}</h3>
      <section className="stack card" aria-label="Resume feedback">
        <h3>ATS readiness</h3>
        <p>
          Eight equally weighted text checks. This is a writing aid, independent
          of skill ratings and employer screening systems.
        </p>
        <label>
          Check keywords for
          <select
            disabled={busy}
            value={job}
            onChange={(e) => {
              select(e.target.value);
              show(undefined);
            }}
          >
            {data.jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title} · {j.company} ({j.source})
              </option>
            ))}
          </select>
        </label>
        <div className="row">
          <button type="button" disabled={busy} onClick={() => analyze(false)}>
            Check resume
          </button>
          {data.aiEnabled && (
            <button
              type="button"
              disabled={busy}
              className="ghost"
              onClick={() => analyze(true)}
            >
              Send resume text to Gemini for suggestions
            </button>
          )}
        </div>
        {busy && <p role="status">Checking resume…</p>}
        {error && <p role="alert">{error}</p>}
        {feedback && (
          <>
            <h3>
              {feedback.score}/100 ·{" "}
              {feedback.checks.filter((c) => c[1]).length} of 8 checks passed
            </h3>
            <progress value={feedback.score} max={100} />
            <b>
              Missing job keywords · {feedback.missing.join(", ") || "None"}
            </b>
            <p>Only add a skill when you can show how you used it.</p>
            {feedback.checks.map(([name, pass, tip]) => (
              <div className="line" key={name}>
                <small className={pass ? "green" : "amber"}>
                  {pass ? "Found" : "Review"}
                </small>{" "}
                {name}
                {!pass && <p>{tip}</p>}
              </div>
            ))}
            {feedback.modelUsed && <p>Suggestions from {feedback.modelUsed}</p>}
            {feedback.warning && <p role="alert">{feedback.warning}</p>}
          </>
        )}
        {(feedback?.tips || r.tips || []).map((tip, i) => (
          <p key={i}>
            <b>Gemini suggestion {i + 1}</b> · {tip}
          </p>
        ))}
      </section>
      <p>
        {r.method} · Check extracted evidence and rate your experience. Leave
        uncertain skills unassessed. Higher levels require supporting evidence.
      </p>
      {skills.map((s, i) => (
        <div key={i} className="skill">
          <input
            aria-label="Skill"
            required
            list="catalog"
            value={s.name}
            onChange={(e) => edit(i, { name: e.target.value })}
          />
          <select
            aria-label="Level"
            value={s.level ?? ""}
            onChange={(e) =>
              edit(i, {
                level: e.target.value === "" ? null : Number(e.target.value),
              })
            }
          >
            <option value="">Not assessed</option>
            {[
              "No evidence",
              "Familiar",
              "Small project",
              "Independent",
              "Advanced",
            ].map((n, j) => (
              <option key={n} value={j}>
                {j} · {n}
              </option>
            ))}
          </select>
          <input
            aria-label="Evidence"
            placeholder="Project or evidence"
            required={!!s.level}
            value={s.evidence}
            onChange={(e) => edit(i, { evidence: e.target.value })}
          />
          <button
            type="button"
            className="ghost"
            aria-label="Remove"
            onClick={() => set(skills.filter((_, j) => i !== j))}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      <div className="row">
        <button
          type="button"
          className="ghost"
          onClick={() =>
            set([...skills, { name: "", level: null, evidence: "" }])
          }
        >
          <Plus /> Add skill
        </button>
        <button disabled={!skills.length}>Save & explore jobs</button>
      </div>
    </form>
  );
}
function Admin({ data, run }: { data: Data; run: Run }) {
  const [job, set] = useState<Job>();
  const [feed, load] = useState<Job[]>([]);
  const [info, notice] = useState("");
  const [reqs, update] = useState([{ name: "", level: 2, weight: 1 }]);
  return (
    <>
      <form
        className="card stack"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          run("/admin/skills", {
            name: f.get("name"),
            aliases: String(f.get("aliases"))
              .split(",")
              .map((x) => x.trim())
              .filter(Boolean),
          });
        }}
      >
        <h3>Skill catalogue</h3>
        <input
          name="name"
          list="catalog"
          required
          placeholder="Canonical skill"
        />
        <input name="aliases" placeholder="Replace aliases, comma separated" />
        <button>Save skill</button>
      </form>
      <section className="card stack">
        <h3>Greenhouse employer board</h3>
        <button
          onClick={async () => {
            try {
              notice("Loading…");
              const results = await api("/admin/greenhouse");
              load(results);
              notice(
                results.length +
                  " listings. Review the source before adding requirements.",
              );
            } catch (e) {
              notice((e as Error).message);
            }
          }}
        >
          Load listings
        </button>
        {info && <p>{info}</p>}
        {feed.length > 0 && (
          <select
            defaultValue=""
            aria-label="Import listing"
            onChange={(e) => {
              set(feed[+e.target.value]);
              update([{ name: "", level: 2, weight: 1 }]);
            }}
          >
            <option disabled value="">
              Choose a listing
            </option>
            {feed.map((j, i) => (
              <option key={j.sourceId} value={i}>
                {j.title} · {j.location}
              </option>
            ))}
          </select>
        )}
      </section>
      <form
        key={job?.sourceId || job?.id}
        className="card stack"
        onSubmit={(e) => {
          e.preventDefault();
          run(
            "/admin/jobs",
            {
              ...Object.fromEntries(new FormData(e.currentTarget)),
              id: job?.id,
              sourceId: job?.sourceId,
              requirements: reqs,
            },
            "/jobs",
          );
        }}
      >
        <h3>{job?.id ? "Edit" : "Publish"} a job</h3>
        {job?.url && (
          <a href={job.url} target="_blank" rel="noreferrer">
            Read original requirements ↗
          </a>
        )}
        {(["title", "company", "location", "description"] as const).map((k) => (
          <label key={k}>
            {k}
            <input
              required
              name={k}
              readOnly={!!job?.url && k !== "description"}
              defaultValue={job?.[k]}
            />
          </label>
        ))}
        {reqs.map((s, i) => (
          <div className="row" key={i}>
            {(["name", "level", "weight"] as const).map((k) => (
              <label key={k}>
                {k}
                <input
                  required
                  list={k === "name" ? "catalog" : undefined}
                  type={k === "name" ? "text" : "number"}
                  min={1}
                  max={k === "level" ? 4 : 5}
                  value={s[k]}
                  onChange={(e) =>
                    update(
                      reqs.map((r, j) =>
                        j !== i
                          ? r
                          : {
                              ...r,
                              [k]:
                                k === "name" ? e.target.value : +e.target.value,
                            },
                      ),
                    )
                  }
                />
              </label>
            ))}
            <button
              type="button"
              className="ghost"
              onClick={() => update(reqs.filter((_, j) => j !== i))}
            >
              <Trash2 />
            </button>
          </div>
        ))}
        <button
          type="button"
          className="ghost"
          onClick={() => update([...reqs, { name: "", level: 2, weight: 1 }])}
        >
          Add requirement
        </button>
        <button disabled={!reqs.length}>Publish job</button>
      </form>
      {data.jobs
        .filter((j) => j.source !== "Demo")
        .map((j) => (
          <div key={j.id} className="card between">
            {j.title}
            <button
              onClick={() => {
                set(j);
                update(j.requirements);
                window.scrollTo(0, 0);
              }}
            >
              Edit
            </button>
            <button
              className="ghost"
              onClick={() =>
                confirm("Delete this job?") &&
                run("/admin/jobs/" + j.id, undefined, undefined, "DELETE")
              }
            >
              Delete
            </button>
          </div>
        ))}
    </>
  );
}
function Workspace({
  data,
  run,
  page,
  id,
}: {
  data: Data;
  run: Run;
  page: string;
  id: string;
}) {
  const { profile: p, resumes, reports } = data;
  const [category, setCategory] = useState("All");
  const feed = useQuery<{
    jobs: Job[];
    failed: number;
    total: number;
    checked: number;
  }>({
    queryKey: ["india-jobs"],
    queryFn: () => api("/jobs/india"),
    enabled: ["jobs", "saved", "resumes"].includes(page),
    staleTime: 120000,
    refetchInterval: 900000,
    retry: false,
  });
  const external = feed.data?.jobs ?? [];
  const jobs = [
    ...external,
    ...data.jobs.filter(
      (j) => !j.url || !external.some((e) => e.url === j.url),
    ),
  ];
  const ready = resumes.filter((r) => r.status === "Ready");
  const [chosen, choose] = useState("");
  const [search, filter] = useState("");
  const [dark, toggle] = useState(localStorage.theme === "dark");
  const resume = ready.find((r) => r.id === chosen) ?? ready[0];
  const report = reports.find((r) => r.id === id) ?? reports[0];
  const latest = reports[0];
  const nav: [string, string, typeof Sun][] = [
    ["", "Overview", LayoutDashboard],
    ["resumes", "My resumes", FileText],
    ["jobs", "Explore jobs", BriefcaseBusiness],
    ["saved", "Saved jobs", Bookmark],
    ["reports", "Match reports", Target],
    ["roadmap", "My roadmap", Route],
    ["analytics", "Analytics", ChartNoAxesCombined],
    ["profile", "Profile", Settings],
  ];
  if (p.role === "admin") nav.push(["admin", "Administration", Shield]);
  const visible = jobs.filter(
    (j) =>
      (page !== "saved" || p.saved.includes(j.id)) &&
      (category === "All" ||
        category === j.category ||
        (category === "Other" && !j.category)) &&
      [j.title, j.company, j.location, ...j.requirements.map((r) => r.name)]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const review = resumes.find((r) => r.id === id);
  const jobCards = (items: Job[]) => (
    <div className="grid2">
      {!items.length && <p>No jobs found.</p>}
      {items.map((j) => (
        <article className="card stack" key={j.id}>
          <div className="between">
            <small>
              {j.category ? j.category + " · India · " + j.source : j.source}
            </small>
            <button
              className="ghost"
              aria-label="Bookmark"
              onClick={() =>
                run("/profile", {
                  ...p,
                  saved: p.saved.includes(j.id)
                    ? p.saved.filter((k) => k !== j.id)
                    : [...p.saved, j.id],
                })
              }
            >
              <Bookmark
                fill={p.saved.includes(j.id) ? "currentColor" : "none"}
              />
            </button>
          </div>
          <div>
            <h3>{j.title}</h3>
            <p>
              {j.company} · {j.location}
            </p>
          </div>
          <p>{j.description}</p>
          {j.category && (
            <p>
              {j.requirements.length
                ? "Skills detected in the posting. Levels are CareerPilot estimates."
                : "See the employer’s listing for the full requirements."}
            </p>
          )}
          <div className="row">
            {j.requirements.map((s, i) => (
              <small key={i}>
                {s.name} · {s.level}/4
              </small>
            ))}
          </div>
          {j.url && (
            <a href={j.url} target="_blank" rel="noreferrer">
              {j.category ? "View job & apply" : "View source"} ↗ · Synced{" "}
              {new Date(j.fetchedAt!).toLocaleDateString()}
            </a>
          )}
          {!j.requirements.length ? null : resume ? (
            <button
              onClick={() =>
                run(
                  "/resumes/" + resume.id + "/match",
                  { jobId: j.id },
                  "/reports/:id",
                )
              }
            >
              Calculate match <ArrowRight />
            </button>
          ) : (
            <Link className="btn" to="/resumes">
              Review a resume to match
            </Link>
          )}
        </article>
      ))}
    </div>
  );
  const history = reports.map((r) => (
    <Link
      className="card between"
      to={"/" + (page === "roadmap" ? "roadmap" : "reports") + "/" + r.id}
      key={r.id}
    >
      <div>
        <b>{r.job.title}</b>
        <p>
          {r.resumeName} · {new Date(r.date).toLocaleString()}
        </p>
      </div>
      <strong>{r.score}%</strong>
      <ChevronRight />
    </Link>
  ));
  return (
    <div className={"shell " + (dark ? "dark" : "")}>
      <aside>
        <Logo />
        <nav>
          {nav.map(([path, title, Icon]) => (
            <Link
              key={path}
              className={page === path ? "active" : ""}
              to={"/" + path}
            >
              <Icon />
              {title}
            </Link>
          ))}
        </nav>
        <button className="ghost" onClick={() => run("/auth/logout", {}, "/")}>
          <LogOut /> Sign out
        </button>
      </aside>
      <main className="workspace stack">
        <datalist id="catalog">
          {Object.keys(data.catalog).map((n) => (
            <option key={n}>{n}</option>
          ))}
        </datalist>
        <div className="between">
          <h2>{nav.find((n) => n[0] === page)?.[1] || "Overview"}</h2>
          <div className="row">
            <button
              aria-label="Toggle theme"
              className="ghost"
              onClick={() => {
                localStorage.theme = dark ? "light" : "dark";
                toggle(!dark);
              }}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <Link to="/profile">
              <i>{p.name[0].toUpperCase()}</i>
            </Link>
          </div>
        </div>
        {!page && (
          <>
            <div className="banner stack">
              <small>{p.target}</small>
              <h2>Welcome, {p.name.split(" ")[0]}</h2>
              <p>
                {resume
                  ? "Compare your reviewed skills against a job."
                  : "Start with a resume to discover your skill gaps."}
              </p>
              <Link className="btn" to={resume ? "/jobs" : "/resumes"}>
                {resume ? "Explore jobs" : "Upload resume"} <ArrowRight />
              </Link>
            </div>
            <div className="grid3">
              {[
                ["Resumes", resumes.length],
                ["Latest coverage", latest ? latest.score + "%" : "—"],
                ["Saved jobs", p.saved.length],
              ].map(([k, v]) => (
                <article className="card" key={k}>
                  <p>{k}</p>
                  <h2>{v}</h2>
                </article>
              ))}
            </div>
            <h3>Roles to explore</h3>
            {jobCards(
              [...jobs]
                .sort(
                  (a, b) =>
                    Number(b.title === p.target) - Number(a.title === p.target),
                )
                .slice(0, 2),
            )}
          </>
        )}
        {page === "resumes" && (
          <>
            {review && ["Review", "Ready"].includes(review.status) ? (
              <Review
                data={{
                  ...data,
                  jobs: [
                    ...data.jobs,
                    ...external.filter((j) => j.requirements.length),
                  ],
                }}
                key={review.id}
                r={review}
                run={run}
              />
            ) : (
              <form
                className="card stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  run("/resumes", new FormData(e.currentTarget), "/resumes");
                  e.currentTarget.reset();
                }}
              >
                <UploadCloud />
                <h3>Upload a resume</h3>
                <p>
                  Text PDF · Up to 8 MB and 10 pages. Each upload creates a new
                  version.
                </p>
                <input
                  type="file"
                  accept="application/pdf"
                  name="file"
                  required
                />
                {data.aiEnabled ? (
                  <label>
                    <input type="checkbox" name="consent" value="true" /> Send
                    extracted resume text to Google Gemini for skill extraction
                  </label>
                ) : (
                  <p>Local keyword scan enabled. Gemini isn’t configured.</p>
                )}
                <button>Upload PDF</button>
              </form>
            )}
            {resumes.map((r) => (
              <div key={r.id} className="card between">
                <div>
                  <b>{r.name}</b>
                  <p>
                    {new Date(r.date).toLocaleString()} ·{" "}
                    {r.status === "Failed"
                      ? "Unable to read. Upload a text PDF."
                      : r.status + " · " + r.skills.length + " skills"}
                  </p>
                </div>
                <div className="row">
                  <a href={base + "/resumes/" + r.id}>Download</a>
                  {["Ready", "Review"].includes(r.status) && (
                    <Link className="btn" to={"/resumes/" + r.id}>
                      Review
                    </Link>
                  )}
                  <button
                    className="ghost"
                    aria-label="Delete resume"
                    onClick={() =>
                      confirm(
                        "Delete this resume and related reports and roadmaps?",
                      ) &&
                      run("/resumes/" + r.id, undefined, "/resumes", "DELETE")
                    }
                  >
                    <Trash2 />
                  </button>
                </div>
              </div>
            ))}
          </>
        )}
        {["jobs", "saved"].includes(page) && (
          <>
            <div className="card stack">
              <div className="between">
                <h3>Early careers in India</h3>
                <button
                  className="ghost"
                  disabled={feed.isFetching}
                  onClick={() => feed.refetch()}
                >
                  Refresh listings
                </button>
              </div>
              <p role="status">
                {feed.isFetching
                  ? "Checking employer boards…"
                  : feed.isError || !feed.data
                    ? "Employer feed unavailable. Other listings are still available."
                    : !feed.data.total
                      ? "Employer feed disabled."
                      : external.length +
                        " openings across " +
                        (feed.data.total - feed.data.failed) +
                        " of " +
                        feed.data.total +
                        " boards · Checked " +
                        new Date(feed.data.checked).toLocaleString("en-IN") +
                        (feed.data.failed ? " · Some boards unavailable." : "")}
              </p>
              <p>
                Check experience and graduation requirements on the employer’s
                site. Early career roles may require prior experience.
              </p>
              <div className="row" role="group" aria-label="Listing type">
                {["All", "Internship", "Early career", "Other"].map((c) => (
                  <button
                    key={c}
                    aria-pressed={category === c}
                    className={category === c ? "" : "ghost"}
                    onClick={() => setCategory(c)}
                  >
                    {
                      {
                        All: "All listings",
                        Internship: "Internships",
                        "Early career": "Freshers & early careers",
                        Other: "Practice & curated",
                      }[c]
                    }
                  </button>
                ))}
              </div>
              <input
                aria-label="Search jobs"
                placeholder="Search jobs, skills, locations…"
                value={search}
                onChange={(e) => filter(e.target.value)}
              />
            </div>
            {resume && (
              <label>
                Matching with
                <select
                  value={resume.id}
                  onChange={(e) => choose(e.target.value)}
                >
                  {ready.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} · {new Date(r.date).toLocaleString()}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {jobCards(visible)}
          </>
        )}
        {["reports", "roadmap", "analytics"].includes(page) &&
          (!report ? (
            <Link className="card" to="/jobs">
              Match your resume with a job to get started →
            </Link>
          ) : (
            <>
              {page === "reports" && (
                <article className="card stack">
                  <h3>
                    {report.job.title} · {report.job.company}
                  </h3>
                  <p>{report.resumeName}</p>
                  {report.job.category && (
                    <p>
                      Based on skills mentioned in the employer posting.
                      CareerPilot estimates level 2 with equal weights. Check
                      the original requirements before applying.
                    </p>
                  )}
                  <h2>{report.score}% skill coverage</h2>
                  <progress value={report.score} max="100" />
                  <p>
                    Weighted evidence against this job’s requirements.
                    Unassessed skills contribute zero. This score does not
                    predict hiring chances.
                  </p>
                  {report.rows.map((s, i) => (
                    <div key={i} className="between line">
                      <div>
                        <b>
                          {s.name} · {s.current ?? "?"}/{s.level}
                        </b>
                        <p>
                          Weight {s.weight} ·{" "}
                          {s.evidence || "No evidence recorded"}
                        </p>
                      </div>
                      <small className={s.priority ? "amber" : "green"}>
                        {s.status}
                      </small>
                    </div>
                  ))}
                  <Link className="btn" to={"/roadmap/" + report.id}>
                    View roadmap <ArrowRight />
                  </Link>
                </article>
              )}
              {page === "roadmap" && (
                <div className="card stack">
                  <h3>
                    {report.job.title} · {report.resumeName}
                  </h3>
                  {report.score === 100 ? (
                    <p>All requirements covered.</p>
                  ) : !report.tasks.length ? (
                    <>
                      <p>
                        Plan around {p.hours} hours per week. Start with the
                        highest weighted gap.
                      </p>
                      <button
                        onClick={() =>
                          run("/reports/" + report.id, { ai: false })
                        }
                      >
                        Create practice plan
                      </button>
                      {data.aiEnabled && (
                        <button
                          onClick={() =>
                            run("/reports/" + report.id, { ai: true })
                          }
                        >
                          Send gap names to Gemini & create plan
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      <p>
                        {report.method} ·{" "}
                        {report.tasks.filter((t) => t.done).length} of{" "}
                        {report.tasks.length} complete
                      </p>
                      <progress
                        value={report.tasks.filter((t) => t.done).length}
                        max={report.tasks.length}
                      />
                      {report.tasks.map((t, i) => (
                        <article key={i} className="lesson">
                          <label>
                            <input
                              type="checkbox"
                              checked={t.done}
                              onChange={() =>
                                run("/reports/" + report.id, {
                                  index: i,
                                  done: !t.done,
                                })
                              }
                            />{" "}
                            {i + 1}. {t.name} · {t.hours}h{" "}
                            {t.done && "✓ Complete"}
                          </label>
                          <p>{t.task}</p>
                          <div className="study">
                            <b>Study materials</b>
                            {materials(t.name, data.catalog).map(
                              ([title, href]) => (
                                <a
                                  key={href}
                                  href={href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  {title}
                                  <ArrowUpRight aria-hidden="true" />
                                </a>
                              ),
                            )}
                          </div>
                        </article>
                      ))}
                    </>
                  )}
                </div>
              )}
              {page === "analytics" && (
                <div className="card">
                  <h3>Skill coverage by match</h3>
                  <p>Compare reports for the same role to measure progress.</p>
                  <ResponsiveContainer width="100%" height={240}>
                    <LineChart data={[...reports].reverse()}>
                      <XAxis dataKey="job.title" />
                      <YAxis domain={[0, 100]} />
                      <Tooltip />
                      <Line
                        dataKey="score"
                        stroke="var(--accent)"
                        strokeWidth={3}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
              <h3>Match history</h3>
              {history}
            </>
          ))}
        {page === "profile" && (
          <form
            className="card stack"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              run(
                "/profile",
                {
                  ...p,
                  ...Object.fromEntries(f),
                  hours: Number(f.get("hours")),
                },
                "/",
              );
            }}
          >
            <p>
              {p.email} · {p.role}
            </p>
            <label>
              Name
              <input required name="name" defaultValue={p.name} />
            </label>
            <label>
              Target role
              <input required name="target" defaultValue={p.target} />
            </label>
            <label>
              Weekly hours
              <input
                required
                name="hours"
                type="number"
                min={1}
                max={60}
                defaultValue={p.hours}
              />
            </label>
            <button>Save profile</button>
          </form>
        )}
        {page === "admin" && p.role === "admin" && (
          <Admin data={data} run={run} />
        )}
      </main>
    </div>
  );
}
function App() {
  const navigate = useNavigate();
  const [, page, id] = useLocation().pathname.split("/");
  const [msg, message] = useState("");
  const [busy, wait] = useState(false);
  const q = useQuery<Data | null>({
    queryKey: ["workspace"],
    queryFn: () => api("/workspace"),
    retry: 12,
    retryDelay: attempt => Math.min(1000 * (attempt + 1), 3000),
    refetchOnWindowFocus: false,
    refetchInterval: (q) =>
      q.state.data?.resumes.some((r) => r.status === "Processing")
        ? 1500
        : false,
  });
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page, id]);
  const run: Run = async (path, body, next, method) => {
    if (busy) return;
    wait(true);
    message("");
    try {
      const result = await api(path, body, method);
      if (path === "/auth/logout") client.setQueryData(["workspace"], null);
      else await q.refetch();
      if (next) navigate(next.replace(":id", result?.id));
    } catch (e) {
      message((e as Error).message);
    } finally {
      wait(false);
    }
  };
  return (
    <>
      {busy && <div className="busy">Working…</div>}
      {msg && (
        <button role="alert" className="error" onClick={() => message("")}>
          {msg} ×
        </button>
      )}
      {q.isPending ? (
        <main className="auth"><div className="card stack" role="status"><Logo/><p>{q.failureCount ? "Waiting for the CareerPilot server to start. Retrying automatically…" : "Loading your workspace…"}</p></div></main>
      ) : q.isError ? (
        <button onClick={() => q.refetch()}>Connection failed · Retry</button>
      ) : q.data ? (
        <Workspace data={q.data} page={page} id={id} run={run} />
      ) : page ? (
        <Auth
          key={page}
          signup={page === "register"}
          submit={(b) =>
            run("/auth/" + (page === "register" ? "register" : "login"), b, "/")
          }
        />
      ) : (
        <Landing />
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </QueryClientProvider>,
);
