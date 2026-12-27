import { z } from "zod";
export const skill = z.object({
  name: z.string().trim().min(1).max(60),
  level: z.number().int().min(0).max(4).nullable(),
  evidence: z.string().max(600),
});
export const requirement = z.object({
  name: skill.shape.name,
  level: z.number().int().min(1).max(4),
  weight: z.number().int().min(1).max(5),
});
export type Skill = z.infer<typeof skill>;
export type Requirement = z.infer<typeof requirement>;
export type Job = {
  id: string;
  title: string;
  company: string;
  location: string;
  source: string;
  url?: string;
  sourceId?: string;
  fetchedAt?: number;
  category?: "Internship" | "Early career";
  requirements: Requirement[];
  description: string;
};
export type Catalog = Record<string, string[]>;
export const initial: Catalog = {
  React: ["ReactJS", "React.js"],
  "Node.js": ["nodejs", "node"],
  MongoDB: ["mongo"],
  JavaScript: ["js"],
  TypeScript: ["ts"],
  Docker: [],
  Git: [],
  SQL: [],
  Python: [],
  AWS: [],
  CSS: ["CSS3"],
  HTML: ["HTML5"],
  "Next.js": ["NextJS"],
  "Tailwind CSS": ["Tailwind"],
  Bootstrap: [],
  Sass: [],
  "Material UI": ["MUI"],
  GitHub: [],
  "VS Code": ["Visual Studio Code"],
  "Chrome DevTools": [],
  JSON: [],
  Axios: [],
  "Fetch API": [],
  "Responsive Design": ["responsive layouts"],
  "DOM Manipulation": [],
  Debugging: [],
  SEO: [],
  "Local Storage": ["localStorage"],
  Accessibility: [],
  Figma: [],
  Excel: [],
  Express: ["Express.js"],
  Testing: ["jest", "vitest"],
  "REST API": ["REST APIs"],
  "Power BI": ["PowerBI"],
};
export function canonical(name: string, map: Catalog) {
  return (
    Object.keys(map).find((k) =>
      [k, ...map[k]].some((a) => a.toLowerCase() === name.trim().toLowerCase()),
    ) ?? name.trim()
  );
}
export function match(skills: Skill[], job: Job, map: Catalog) {
  if (!job.requirements.length) throw Error("No requirements");
  const rows = job.requirements
    .map((r) => {
      const s = skills.find(
        (s) =>
          canonical(s.name, map).toLowerCase() ===
          canonical(r.name, map).toLowerCase(),
      );
      const current = s ? s.level : 0;
      const gap = Math.max(0, 1 - (current ?? 0) / r.level);
      return {
        ...r,
        current,
        evidence: s?.evidence ?? "",
        priority: gap * r.weight,
        status:
          current === null
            ? "Not assessed"
            : !current
              ? "Missing"
              : gap
                ? "Partial"
                : "Matched",
      };
    })
    .sort((a, b) => b.priority - a.priority);
  const score =
    Math.round(
      1000 *
        (1 -
          rows.reduce((a, r) => a + r.priority, 0) /
            rows.reduce((a, r) => a + r.weight, 0)),
    ) / 10;
  return { score, rows, version: 1 };
}
export const demos: Job[] = [
  [
    "Frontend Developer",
    "Pixelworks",
    "Bengaluru",
    "React,JavaScript,CSS,Git,Testing",
  ],
  [
    "Full Stack Developer",
    "Orbital",
    "Remote",
    "React,Node.js,MongoDB,Docker,AWS",
  ],
  ["Data Analyst", "Metric Lab", "Pune", "SQL,Python,Excel,Power BI"],
  [
    "Backend Developer",
    "Cloudway",
    "Hyderabad",
    "Node.js,Express,REST API,MongoDB,Testing",
  ],
  ["UI Developer", "Studio North", "Remote", "HTML,CSS,Figma,JavaScript"],
].map(([title, company, location, list], i) => ({
  title,
  company,
  location,
  id: "demo" + i,
  source: "Demo",
  description:
    "Practice matching your resume against this example role. This is not a live vacancy.",
  requirements: list
    .split(",")
    .map((name, j) => ({ name, level: j < 2 ? 3 : 2, weight: j < 2 ? 3 : 1 })),
}));
