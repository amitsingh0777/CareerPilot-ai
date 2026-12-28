import mongoose from "mongoose";
import { rootCertificates } from "node:tls";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { unlink, writeFile, readFile } from "node:fs/promises";
export const env = process.env;
const root = env.DATA_DIR || ".local";
mkdirSync(root, { recursive: true });
if (
  env.NODE_ENV === "production" &&
  (!env.JWT_SECRET || 
    !env.MONGODB_URI || 
    !env.STORAGE_BUCKET)
  )
  throw Error("Missing production configuration");
if (!env.JWT_SECRET && !existsSync(root + "/key"))
  writeFileSync(root + "/key", randomBytes(48).toString("hex"), {
    mode: 0o600,
  });
export const secret = env.JWT_SECRET || readFileSync(root + "/key", "utf8");
const db = env.MONGODB_URI ? null : new DatabaseSync(root + "/app.sqlite");
if (db)
  db.exec(
    "CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY, value TEXT)",
  );
else await mongoose.connect(env.MONGODB_URI!, {
  // Keep Atlas on Node's bundled trust roots independently of external HTTP feeds.
  ca: [...rootCertificates],
  family: 4,
  connectTimeoutMS: 5000,
});
const Model = mongoose.model(
  "Record",
  new mongoose.Schema({ _id: String, value: mongoose.Schema.Types.Mixed }),
);
export async function get(id: string): Promise<any> {
  if (db)
    return JSON.parse(
      String(
        db.prepare("SELECT value FROM records WHERE id=?").get(id)?.value ??
          "null",
      ),
    );
  return (await Model.findById(id).lean())?.value;
}
export async function put(id: string, value: any, create = false) {
  if (db)
    db.prepare(
      (create ? "INSERT" : "INSERT OR REPLACE") + " INTO records VALUES (?,?)",
    ).run(id, JSON.stringify(value));
  else if (create) await Model.create({ _id: id, value });
  else
    await Model.updateOne({ _id: id }, { $set: { value } }, { upsert: true });
}
export async function remove(id: string) {
  if (db) db.prepare("DELETE FROM records WHERE id=?").run(id);
  else await Model.deleteOne({ _id: id });
}
export async function list(prefix: string): Promise<any[]> {
  if (db)
    return db
      .prepare("SELECT value FROM records WHERE id GLOB ?")
      .all(prefix + "*")
      .map((r) => JSON.parse(String(r.value)));
  return (await Model.find({ _id: { $regex: "^" + prefix } }).lean()).map(
    (r) => r.value,
  );
}
const s3 = env.STORAGE_BUCKET
  ? new S3Client({
      region: env.AWS_REGION,
      endpoint: env.STORAGE_ENDPOINT,
      forcePathStyle: true,

      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",

      credentials: {
        accessKeyId: env.AWS_ACCESS_KEY_ID!,
        secretAccessKey: env.AWS_SECRET_ACCESS_KEY!,
      },
    })
  : null;
const params = (id: string) => ({
  Bucket: env.STORAGE_BUCKET,
  Key: id + ".pdf",
});
export const saveFile = async (id: string, b: Buffer) =>
  s3
    ? s3.send(
        new PutObjectCommand({
          ...params(id),
          Body: b,
          ContentType: "application/pdf",
        }),
      )
    : writeFile(root + "/" + id + ".pdf", b);
export const readPdf = async (id: string) =>
  s3
    ? (
        await s3.send(new GetObjectCommand(params(id)))
      ).Body!.transformToByteArray()
    : new Uint8Array(await readFile(root + "/" + id + ".pdf"));
export const deleteFile = async (id: string) =>
  s3
    ? s3.send(new DeleteObjectCommand(params(id)))
    : unlink(root + "/" + id + ".pdf");
