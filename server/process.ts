import { extract, scan, enhance, reason } from "./analyze.ts";
import { GoogleGenAI } from "@google/genai";
import { Queue, Worker } from "bullmq";

import { initial, type Catalog } from "../shared/domain.ts";
import { get, put, readPdf, env } from "./store.ts";
export const catalog = async (): Promise<Catalog> =>
  (await get("catalog")) || initial;
export async function withRecovery<T>(
  primary: string,
  backup: string | undefined,
  call: (model: string) => Promise<T>,
  pause: (ms: number) => Promise<void> = (ms) =>
    new Promise((resolve) => setTimeout(resolve, ms)),
) {
  const attempts = [primary, primary, backup || primary];
  for (const [index, model] of attempts.entries()) {
    try {
      return await call(model);
    } catch (error) {
      const status = Number((error as { status?: number })?.status);
      if (![502, 503, 504].includes(status) || index === attempts.length - 1)
        throw error;
      console.warn(
        "Gemini transient error",
        status,
        "retrying with",
        attempts[index + 1],
      );
      await pause(1000 * 2 ** index + Math.floor(Math.random() * 400));
    }
  }
  throw Error("No Gemini response");
}
export async function generate(
  prompt: string,
  onSuccess?: (model: string) => void,
) {
  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  return withRecovery(
    env.GEMINI_MODEL!,
    env.GEMINI_FALLBACK_MODEL,
    async (model) => {
      const result = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          httpOptions: { timeout: 30000, retryOptions: { attempts: 1 } },
        },
      });
      const output = JSON.parse(result.text || "null");
      onSuccess?.(model);
      return output;
    },
  );
}
export const aiEnabled = !!(env.GEMINI_API_KEY && env.GEMINI_MODEL);
async function processResume(key: string) {
  const resume = await get(key);
  if (!resume || resume.status !== "Processing") return;
  try {
    const text = await extract(await readPdf(resume.id));
    const map = await catalog();
    resume.skills = scan(text, map);
    resume.method = "Keyword scan";
    if (aiEnabled && resume.consent)
      try {
        const { skills, tips } = await enhance(text, map, (prompt) =>
          generate(prompt, (model) => {
            resume.aiModel = model;
          }),
        );
        resume.tips = tips;
        const merged = new Map(skills.map((s) => [s.name.toLowerCase(), s]));
        for (const s of resume.skills) merged.set(s.name.toLowerCase(), s);
        resume.skills = [...merged.values()].slice(0, 100);
        resume.method = skills.length
          ? "Gemini + keyword scan · " +
            resume.aiModel +
            " · " +
            skills.length +
            " verified AI skills"
          : "Keyword scan · no verified Gemini skills";
      } catch (e) {
        resume.method = "Keyword scan · Gemini unavailable (" + reason(e) + ")";
      }
    resume.status = "Review";
  } catch {
    resume.status = "Failed";
  }
  if ((await get(key))?.status === "Processing") await put(key, resume);
}
const connection = { url: env.REDIS_URL };
const queue = env.REDIS_URL ? new Queue("resumes", { connection }) : null;
export async function enqueue(key: string) {
  if (queue)
    await queue.add("parse", { key }, { attempts: 3, removeOnComplete: 100 });
  else
    setImmediate(() =>
      processResume(key).catch(() => console.error("Resume worker failed")),
    );
}
if (process.argv[1]?.endsWith("process.ts") && queue)
  new Worker("resumes", (job) => processResume(job.data.key), { connection });
