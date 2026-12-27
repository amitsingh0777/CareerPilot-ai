import { indiaFeed } from "./india.ts";
import { audit, extract, enhance, reason } from "./analyze.ts";
import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import multer from "multer";
import { randomUUID, createHash, randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import argon2 from "argon2";
import { z } from "zod";
import pino from "pino";
import {
  get,
  put,
  remove,
  list,
  secret,
  env,
  saveFile,
  deleteFile,
  readPdf,
} from "./store.ts";
import { aiEnabled, generate, catalog, enqueue } from "./process.ts";
import {
  match,
  skill,
  requirement,
  demos,
  canonical,
  type Job,
} from "../shared/domain.ts";
const log = pino();
export const app = express();
const api = express.Router();
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: { "upgrade-insecure-requests": null },
    },
  }),
  express.json({ limit: "128kb" }),
);
app.use("/api/v1", api);
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const label = z.string().trim().min(1).max(100);
const auth = z.object({
  email: z.email().max(254).toLowerCase(),
  password: z.string().min(8).max(128),
  name: label.optional(),
});
const cookies = (req: express.Request, key: string) =>
  req.headers.cookie
    ?.split("; ")
    .find((s) => s.startsWith(key + "="))
    ?.slice(key.length + 1) || "";
const opts = {
  httpOnly: true,
  sameSite: "strict" as const,
  secure: env.NODE_ENV === "production",
  path: "/api/v1",
};
async function session(res: express.Response, id: string) {
  const token = randomBytes(32).toString("hex");
  const sid = hash(token);
  const maxAge = 30 * 86400000;
  await put("session:" + sid, { id, expires: Date.now() + maxAge });
  res
    .cookie("refresh", token, { ...opts, maxAge })
    .cookie("access", jwt.sign({ id, sid }, secret, { expiresIn: "15m" }), {
      ...opts,
      maxAge: 900000,
    })
    .json({ ok: true });
}
api.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (req.method !== "GET" && req.get("X-CareerPilot") !== "1")
    return res.sendStatus(403);
  next();
});
api.get("/health", async (_, res) =>
  res.json({ ok: !!(await catalog()), aiEnabled }),
);
api.use("/auth", rateLimit({ windowMs: 60000, limit: 25 }));
api.post("/auth/:action", async (req, res) => {
  const action = req.params.action;
  const sid = "session:" + hash(cookies(req, "refresh"));
  if (action === "logout" || action === "refresh") {
    const s = await get(sid);
    await remove(sid);
    if (action === "logout")
      return res
        .clearCookie("refresh", opts)
        .clearCookie("access", opts)
        .json({ ok: true });
    if (!s || s.expires < Date.now()) return res.sendStatus(401);
    return session(res, s.id);
  }
  const { email, password, name } = auth.parse(req.body);
  const id = hash(email);
  const user = await get("user:" + id);
  if (action === "register") {
    if (user)
      return res.status(409).json({ error: "Email already registered" });
    await put(
      "user:" + id,
      {
        email,
        name: label.parse(name),
        password: await argon2.hash(password),
        role: "student",
        hours: 5,
        target: "Frontend Developer",
        saved: [],
      },
      true,
    );
  } else if (
    action !== "login" ||
    !user ||
    !(await argon2.verify(user.password, password))
  )
    return res.status(401).json({ error: "Check email and password" });
  await session(res, id);
});
api.use(async (req, res, next) => {
  try {
    const { id, sid } = jwt.verify(
      cookies(req, "access"),
      secret,
    ) as jwt.JwtPayload;
    if ((await get("session:" + sid))?.id !== id) return res.sendStatus(401);
    res.locals.id = id;
    res.locals.user = await get("user:" + id);
  } catch {
    return res.sendStatus(401);
  }
  next();
});
const jobs = async (): Promise<Job[]> => [...(await list("job:")), ...demos];
api.get("/jobs/india", async (_, res) => res.json(await indiaFeed()));
async function findJob(id: unknown) {
  const items =
    typeof id === "string" && id.startsWith("gh-")
      ? (await indiaFeed()).jobs
      : await jobs();
  return items.find((j) => j.id === id);
}
api.get("/workspace", async (_, res) => {
  const { id, user } = res.locals;
  const { password, ...profile } = user;
  res.json({
    profile,
    aiEnabled,
    jobs: await jobs(),
    catalog: await catalog(),
    resumes: (await list("resume:" + id + ":")).sort((a, b) => b.date - a.date),
    reports: (await list("report:" + id + ":")).sort((a, b) => b.date - a.date),
  });
});
api.post("/profile", async (req, res) => {
  const data = z
    .object({
      name: label,
      target: label,
      hours: z.number().int().min(1).max(60),
      saved: z.array(label).max(500),
    })
    .parse(req.body);
  await put("user:" + res.locals.id, { ...res.locals.user, ...data });
  res.json({ ok: true });
});
const upload = multer({
  limits: { fileSize: 8 * 1024 * 1024, files: 1, fields: 1 },
});
api.post(
  "/resumes",
  rateLimit({ windowMs: 60000, limit: 10 }),
  upload.single("file"),
  async (req, res) => {
    const f = req.file;
    if (
      !f ||
      !f.originalname.toLowerCase().endsWith(".pdf") ||
      f.mimetype !== "application/pdf" ||
      !f.buffer.subarray(0, 5).equals(Buffer.from("%PDF-"))
    )
      return res.status(400).json({ error: "Choose a valid PDF" });
    const id = randomUUID();
    const key = "resume:" + res.locals.id + ":" + id;
    await saveFile(id, f.buffer);
    await put(key, {
      id,
      name: f.originalname,
      date: Date.now(),
      status: "Processing",
      skills: [],
      consent: req.body.consent === "true",
    });
    await enqueue(key);
    res.status(202).json({ id });
  },
);
api.use("/resumes/:rid", async (req, res, next) => {
  const key = "resume:" + res.locals.id + ":" + z.uuid().parse(req.params.rid);
  const resume = await get(key);
  if (!resume) return res.sendStatus(404);
  Object.assign(res.locals, { key, resume });
  next();
});
api.get("/resumes/:rid", async (_, res) =>
  res
    .type("pdf")
    .attachment("resume.pdf")
    .send(Buffer.from(await readPdf(res.locals.resume.id))),
);
api.post(
  "/resumes/:rid/audit",
  rateLimit({ windowMs: 60000, limit: 12 }),
  async (req, res) => {
    const job = await findJob(req.body.jobId);
    if (!job) return res.sendStatus(404);
    const map = await catalog();
    const text = await extract(await readPdf(res.locals.resume.id));
    const result = audit(text, job, map);
    if (req.body.ai === true && aiEnabled) {
      try {
        let modelUsed = "";
        const { tips } = await enhance(text, map, (prompt) =>
          generate(prompt, (model) => {
            modelUsed = model;
          }),
        );
        return res.json({
          ...result,
          tips,
          modelUsed,
          warning: tips.length ? "" : "No usable Gemini suggestions.",
        });
      } catch (e) {
        return res.json({
          ...result,
          warning: "Gemini unavailable · " + reason(e),
        });
      }
    }
    res.json(result);
  },
);
api.delete("/resumes/:rid", async (_, res) => {
  const { key, resume, id } = res.locals;
  await deleteFile(resume.id);
  await remove(key);
  for (const r of await list("report:" + id + ":"))
    if (r.resumeId === resume.id) await remove("report:" + id + ":" + r.id);
  res.json({ ok: true });
});
api.post("/resumes/:rid", async (req, res) => {
  const { key, resume } = res.locals;
  if (!["Review", "Ready"].includes(resume.status)) return res.sendStatus(409);
  const map = await catalog();
  const skills = z
    .array(skill)
    .min(1)
    .max(100)
    .parse(req.body.skills)
    .map((s) => ({ ...s, name: canonical(s.name, map) }));
  if (
    new Set(skills.map((s) => s.name.toLowerCase())).size !== skills.length ||
    skills.some((s) => s.level && !s.evidence.trim())
  )
    return res.status(400).json({
      error: "Merge duplicate skills and add evidence for rated skills.",
    });
  await put(key, { ...resume, skills, status: "Ready" });
  res.json({ ok: true });
});
api.post("/resumes/:rid/match", async (req, res) => {
  const { resume, id } = res.locals;
  const job = await findJob(req.body.jobId);
  if (job && !job.requirements.length)
    return res.status(400).json({ error: "No skills available to score." });
  if (!job || resume.status !== "Ready")
    return res
      .status(400)
      .json({ error: "Review your resume and select an available role." });
  const report = {
    id: randomUUID(),
    date: Date.now(),
    resumeId: resume.id,
    resumeName: resume.name,
    job,
    ...match(resume.skills, job, await catalog()),
    tasks: [],
  };
  await put("report:" + id + ":" + report.id, report);
  res.json(report);
});
api.post(
  "/reports/:id",
  rateLimit({ windowMs: 60000, limit: 15 }),
  async (req, res) => {
    const key = "report:" + res.locals.id + ":" + z.uuid().parse(req.params.id);
    const r = await get(key);
    if (!r) return res.sendStatus(404);
    if (req.body.index !== undefined) {
      const t = r.tasks[z.number().int().nonnegative().parse(req.body.index)];
      if (!t) return res.sendStatus(400);
      t.done = z.boolean().parse(req.body.done);
    } else if (!r.tasks.length) {
      const gaps: string[] = r.rows
        .filter((s: any) => s.priority > 0)
        .map((s: any) => s.name);
      const hours = res.locals.user.hours;
      r.method = "Practice template";
      r.tasks = gaps.map((name, i) => ({
        name,
        done: false,
        task:
          "Build a small " +
          name +
          " feature for a " +
          r.job.title +
          " portfolio project. Document two decisions and demonstrate it with a passing test or worked example.",
        hours: Math.min(4, hours),
      }));
      if (aiEnabled && req.body.ai === true && gaps.length)
        try {
          const tasks = z
            .array(
              z.object({
                task: z.string().min(10).max(500),
                hours: z.number().int().min(1).max(hours),
              }),
            )
            .length(gaps.length)
            .parse(
              await generate(
                "Return a JSON array of {task,hours} with one concrete learning exercise and measurable completion criterion per skill in order. Maximum " +
                  hours +
                  " hours each. Skills: " +
                  JSON.stringify(gaps),
              ),
            );
          r.tasks = r.tasks.map((t: any, i: number) => ({ ...t, ...tasks[i] }));
          r.method = "Gemini";
        } catch {
          r.method = "Practice template · AI unavailable";
        }
    }
    if (!(await get(key))) return res.sendStatus(404);
    await put(key, r);
    res.json(r);
  },
);
api.use("/admin", (_, res, next) =>
  res.locals.user.role === "admin" ? next() : res.sendStatus(403),
);
api.get("/admin/greenhouse", async (_, res) => {
  const board = env.GREENHOUSE_BOARD;
  if (!board || !env.GREENHOUSE_COMPANY || !/^[\w-]+$/.test(board))
    return res.status(400).json({
      error:
        "Set GREENHOUSE_BOARD and GREENHOUSE_COMPANY for an approved employer board.",
    });
  const response = await fetch(
    "https://boards-api.greenhouse.io/v1/boards/" + board + "/jobs",
    { signal: AbortSignal.timeout(12000) },
  );
  if (!response.ok)
    return res.status(502).json({ error: "Employer board unavailable" });
  const feed = z
    .object({
      jobs: z.array(
        z.object({
          id: z.number(),
          title: z.string(),
          absolute_url: z.url(),
          location: z.object({ name: z.string() }),
        }),
      ),
    })
    .parse(await response.json());
  const entries = feed.jobs
    .filter((j) => j.absolute_url.startsWith("https://"))
    .slice(0, 100)
    .map((j) => ({
      title: j.title,
      company: env.GREENHOUSE_COMPANY,
      location: j.location.name,
      url: j.absolute_url,
      sourceId: board + "-" + j.id,
      fetchedAt: Date.now(),
    }));
  await put("greenhouse", entries);
  res.json(entries);
});
api.post("/admin/jobs", async (req, res) => {
  const j = z
    .object({
      title: label,
      company: label,
      location: label,
      description: z.string().trim().min(1).max(5000),
      requirements: z.array(requirement).min(1).max(40),
      id: z.uuid().optional(),
    })
    .parse(req.body);
  const entry = req.body.sourceId
    ? (await get("greenhouse"))?.find(
        (v: any) => v.sourceId === req.body.sourceId,
      )
    : null;
  if (req.body.sourceId && !entry)
    return res.status(409).json({ error: "Reload the employer board." });
  const existing = entry
    ? (await jobs()).find((v: any) => v.sourceId === entry.sourceId)
    : null;
  const id = existing?.id || j.id || randomUUID();
  await put("job:" + id, {
    ...j,
    ...entry,
    id,
    source: entry ? "Greenhouse" : "Admin",
  });
  res.json({ id });
});
api.delete("/admin/jobs/:id", async (req, res) => {
  await remove("job:" + z.uuid().parse(req.params.id));
  res.json({ ok: true });
});
api.post("/admin/skills", async (req, res) => {
  const { name, aliases } = z
    .object({
      name: skill.shape.name,
      aliases: z.array(skill.shape.name).max(20),
    })
    .parse(req.body);
  await put("catalog", { ...(await catalog()), [name]: aliases });
  res.json({ ok: true });
});
app.use("/api", (_, res) => res.sendStatus(404));
app.use(express.static("dist"));
app.get("/{*path}", (_, res) => res.sendFile("index.html", { root: "dist" }));
app.use(((err, req, res, next) => {
  if (
    err instanceof z.ZodError ||
    err instanceof multer.MulterError ||
    err instanceof SyntaxError
  )
    return res
      .status(400)
      .json({ error: "Check the form fields and file limits." });
  log.error({ type: err.name }, "Request failed");
  res
    .status(500)
    .json({ error: "Operation failed. Check server configuration." });
}) as express.ErrorRequestHandler);
if (process.argv[1]?.endsWith("api.ts")) {
  if (env.ADMIN_EMAIL) {
    const key = "user:" + hash(env.ADMIN_EMAIL.toLowerCase());
    const u = await get(key);
    if (!u && !env.ADMIN_PASSWORD)
      throw Error("Set ADMIN_PASSWORD to create a new admin");
    if (!u)
      await put(
        key,
        {
          name: "Admin",
          email: env.ADMIN_EMAIL,
          role: "admin",
          saved: [],
          hours: 5,
          target: "Frontend Developer",
          password: await argon2.hash(
            auth.shape.password.parse(env.ADMIN_PASSWORD),
          ),
        },
        true,
      );
  }
  app.listen(Number(env.PORT || 5000), env.HOST || "127.0.0.1", () =>
    log.info("CareerPilot API ready"),
  );
}
