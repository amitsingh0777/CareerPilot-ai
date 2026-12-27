import { z } from "zod";
import { initial, type Job } from "../shared/domain.ts";
import { scan } from "./analyze.ts";
const boards = [
  "superapp",
  "enterpret",
  "cloudsek",
  "greenlandinvestmentmanagement",
  "karya",
  "instawork",
  "rubrik",
  "rzr",
  "zinnia",
  "alphasenseindia",
];
const feed = z.object({
  id: z.number().int().positive(),
  title: z.string(),
  location: z.object({ name: z.string() }),
  company_name: z.string().min(1),
  absolute_url: z.url(),
  content: z.string(),
});
const india =
  /\b(india|bengaluru|bangalore|gurugram|gurgaon|hyderabad|noida|mumbai|pune|chennai|delhi|kolkata|ahmedabad|kochi|bhopal|indore|jaipur|coimbatore|chandigarh|vadodara)\b/i;
function plain(s: string) {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}
const keywords = {
  ...initial,
  Java: [],
  "C++": [],
  Angular: [],
  "Machine Learning": ["ML"],
  Linux: [],
  Kubernetes: [],
  Tableau: [],
  "Data Analysis": [],
  "Data Structures": [],
  Algorithms: [],
  Communication: [],
  "Problem Solving": ["problem-solving"],
};
export function normalize(
  board: string,
  input: unknown,
  now: number,
): Job | null {
  const result = feed.safeParse(input);
  if (!result.success) return null;
  const j = result.data,
    location = j.location.name.trim(),
    title = j.title.trim();
  if (
    !india.test(location) ||
    !j.absolute_url.startsWith("https://") ||
    /\b(senior|sr|lead|principal|staff|manager|director)\b/i.test(title)
  )
    return null;
  const body = plain(j.content.slice(0, 100000));
  const internship = /\b(interns?|internships?)\b/i.test(title);
  if (
    !internship &&
    !/\b(freshers?|early careers?|graduate trainee|graduate engineer|entry[- ]level|new grads?|new graduate|apprentice|trainee|junior)\b/i.test(
      title,
    ) &&
    !/\b(freshers? (?:are )?(?:welcome|eligible)|0\s*(?:-|–|to)\s*[12] years?|no prior experience required)\b/i.test(
      body,
    )
  )
    return null;
  const sourceId = board + "-" + j.id;
  const requirements = scan(title + "\n" + body, keywords).map((s) => ({
    name: s.name,
    level: 2,
    weight: 1,
  }));
  return {
    id: "gh-" + sourceId,
    sourceId,
    source: "Greenhouse",
    company: j.company_name,
    title,
    location,
    url: j.absolute_url,
    fetchedAt: now,
    category: internship ? "Internship" : "Early career",
    requirements,
    description:
      body.length > 220
        ? body.slice(0, 217).replace(/\s+\S*$/, "") + "…"
        : body,
  };
}
export type IndiaFeed = {
  jobs: Job[];
  failed: number;
  total: number;
  checked: number;
};
let cache: IndiaFeed | undefined;
let pending: Promise<IndiaFeed> | undefined;
async function sync() {
  const checked = Date.now();
  const results = await Promise.allSettled(
    boards.map(async (board) => {
      const response = await fetch(
        "https://boards-api.greenhouse.io/v1/boards/" +
          board +
          "/jobs?content=true",
        { signal: AbortSignal.timeout(10000) },
      );
      if (!response.ok) throw Error("Provider unavailable");
      const { jobs } = z
        .object({ jobs: z.array(z.unknown()) })
        .parse(await response.json());
      return jobs
        .map((j) => normalize(board, j, checked))
        .filter((j): j is Job => !!j);
    }),
  );
  const unique = new Map<string, Job>();
  for (const result of results)
    if (result.status === "fulfilled")
      for (const job of result.value) unique.set(job.url!.split("#")[0], job);
  return {
    jobs: [...unique.values()],
    checked,
    total: boards.length,
    failed: results.filter((r) => r.status === "rejected").length,
  };
}
export async function indiaFeed(): Promise<IndiaFeed> {
  if (process.env.INDIA_JOBS === "off")
    return { jobs: [], failed: 0, total: 0, checked: 0 };
  if (cache && Date.now() - cache.checked < (cache.failed ? 120000 : 900000))
    return cache;
  pending ??= sync()
    .then((result) => (cache = result))
    .finally(() => {
      pending = undefined;
    });
  return pending;
}
