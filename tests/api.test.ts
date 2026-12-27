import { test, expect } from "vitest";
import request from "supertest";
import { pdf } from "./sample";
import { match, initial, demos } from "../shared/domain";
process.env.DATA_DIR = ".local/test-" + Date.now();
for (const k of [
  "MONGODB_URI",
  "REDIS_URL",
  "STORAGE_BUCKET",
  "GEMINI_API_KEY",
])
  delete process.env[k];
const { app } = await import("../server/api");
test("aliases, unknown and weighted partial skill", () => {
  const m = match(
    [
      { name: "ReactJS", level: 3, evidence: "app" },
      { name: "js", level: null, evidence: "js" },
    ],
    demos[0],
    initial,
  );
  expect(m.score).toBe(33.3);
  expect(m.rows.some((r) => r.status === "Not assessed")).toBe(true);
});
test("student lifecycle and ownership", async () => {
  const a = request.agent(app),
    b = request.agent(app);
  const path = "/api/v1";
  const post = (url: string, body: any) =>
    a
      .post(path + url)
      .set("X-CareerPilot", "1")
      .send(body);
  await a.get(path + "/workspace").expect(401);
  for (const [i, s] of [a, b].entries())
    await s
      .post(path + "/auth/register")
      .set("X-CareerPilot", "1")
      .send({ email: i + "@test.org", name: "Alex", password: "test-password" })
      .expect(200);
  await post("/admin/jobs", {}).expect(403);
  await a
    .post(path + "/resumes")
    .set("X-CareerPilot", "1")
    .attach("file", Buffer.from("fake"), "fake.pdf")
    .expect(400);
  const r = await a
    .post(path + "/resumes")
    .set("X-CareerPilot", "1")
    .attach("file", pdf(), "alex.pdf")
    .expect(202);
  const url = "/resumes/" + r.body.id;
  await b.get(path + url).expect(404);
  await b
    .post(path + url + "/audit")
    .set("X-CareerPilot", "1")
    .send({ jobId: "demo0" })
    .expect(404);
  const audit = await post(url + "/audit", { jobId: "demo0" }).expect(200);
  expect(audit.body.missing).toEqual(["CSS", "Testing"]);
  let resume;
  for (let i = 0; i < 60; i++) {
    resume = (await a.get(path + "/workspace")).body.resumes[0];
    if (resume.status !== "Processing") break;
    await new Promise((r) => setTimeout(r, 100));
  }
  expect(resume.status).toBe("Review");
  expect(resume.skills.map((s: any) => s.name)).toContain("React");
  await post(url, {
    skills: resume.skills.map((s: any) => ({ ...s, level: 3 })),
  }).expect(200);
  const report = await post(url + "/match", { jobId: "demo0" }).expect(200);
  expect(report.body.score).toBe(77.8);
  const rid = "/reports/" + report.body.id;
  await post(rid, {}).expect(200);
  await post(rid, { index: 0, done: true }).expect(200);
  await post("/auth/refresh", {}).expect(200);
  expect((await a.get(path + "/workspace")).body.reports[0].tasks[0].done).toBe(
    true,
  );
  await a
    .delete(path + url)
    .set("X-CareerPilot", "1")
    .expect(200);
  expect((await a.get(path + "/workspace")).body.reports).toEqual([]);
  await post("/auth/logout", {}).expect(200);
  await a.get(path + "/workspace").expect(401);
}, 20000);
test("only verified evidence survives Gemini parsing and Git is distinct from GitHub", async () => {
  const { scan, enhance, reason } = await import("../server/analyze");
  const text = "GitHub profile\nTools: Git, GitHub\nCreated React components.";
  expect(scan(text, initial).find((s) => s.name === "Git")?.evidence).toBe(
    "Tools: Git, GitHub",
  );
  const result = await enhance(text, initial, async () => ({
    skills: [
      { name: "React", evidence: "Created React components." },
      { name: "AWS", evidence: "Created React components." },
      { name: "Git", evidence: "GitHub profile" },
    ],
    tips: ["Describe one component."],
  }));
  expect(result.skills.map((s) => s.name)).toEqual(["React"]);
  expect(result.tips).toHaveLength(1);
  expect(reason({ status: 503 })).toBe("service busy");
});
test("retry 503 once then use configured backup, never retry bad keys", async () => {
  const { withRecovery } = await import("../server/process");
  const calls: string[] = [];
  const pause = async () => {};
  const answer = await withRecovery(
    "primary",
    "backup",
    async (model) => {
      calls.push(model);
      if (model === "primary") throw { status: 503 };
      return "ok";
    },
    pause,
  );
  expect(answer).toBe("ok");
  expect(calls).toEqual(["primary", "primary", "backup"]);
  let count = 0;
  await expect(
    withRecovery(
      "primary",
      "backup",
      async () => {
        count++;
        throw { status: 403 };
      },
      pause,
    ),
  ).rejects.toMatchObject({ status: 403 });
  expect(count).toBe(1);
});
test("study materials cover every default skill and respect aliases", async () => {
  const { materials } = await import("../src/materials");
  for (const skill of Object.keys(initial))
    expect(materials(skill)[0][1]).toMatch(/^https:\/\/(?!.*terms=)/);
  expect(materials("ReactJS")).toEqual(materials("React"));
  expect(materials("A&B")[0][1]).toContain("A%26B");
});
test("India feed rejects ambiguous titles, non-Indian locations and unsafe links", async () => {
  const { normalize } = await import("../server/india");
  const row = {
    id: 17,
    title: "Frontend Intern",
    location: { name: "Bengaluru" },
    company_name: "Firm",
    content: "&lt;p&gt;React and Git&lt;/p&gt;",
    absolute_url: "https://example.org/jobs/17",
  };
  const job = normalize("firm", row, 1);
  expect(job?.category).toBe("Internship");
  expect(job?.requirements.map((s) => s.name)).toEqual(["React", "Git"]);
  expect(
    normalize("firm", { ...row, title: "Engineer (Early Careers)" }, 2)
      ?.category,
  ).toBe("Early career");
  for (const change of [
    { title: "Internal Coordinator" },
    { title: "Senior engineer" },
    { location: { name: "Indiana" } },
    { absolute_url: "javascript:void(0)" },
  ])
    expect(normalize("firm", { ...row, ...change }, 1)).toBeNull();
});
