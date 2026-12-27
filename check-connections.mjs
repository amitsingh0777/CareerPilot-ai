import mongoose from "mongoose";
import { GoogleGenAI } from "@google/genai";

const { MONGODB_URI, GEMINI_API_KEY, GEMINI_MODEL } = process.env;
const target = process.argv[2];
if (target === "atlas") {
  if (!MONGODB_URI?.startsWith("mongodb+srv://")) {
    console.error("Set MONGODB_URI to your Atlas SRV connection string in .env.");
    process.exitCode = 1;
  } else {
    try {
      await mongoose.connect(MONGODB_URI, {serverSelectionTimeoutMS: 10000});
      await mongoose.connection.db.collection("records").findOne({}, {projection:{_id:1}});
      console.log("Atlas connected. Database:", mongoose.connection.name);
    } catch (e) {
      console.error(e.code === 18 || e.code === 8000 ? "Check database username and password." : "Atlas check failed. Check URI, database access, IP list and network.", e.name);
      process.exitCode = 1;
    } finally {
      await mongoose.disconnect();
    }
  }
} else if (target === "gemini") {
  if (!GEMINI_API_KEY || !GEMINI_MODEL) {
    console.error("Set GEMINI_API_KEY and GEMINI_MODEL in .env.");
    process.exitCode = 1;
  } else {
    try {
      const ai = new GoogleGenAI({apiKey:GEMINI_API_KEY});
      const result = await ai.models.generateContent({
        model:GEMINI_MODEL, contents:'Return only this JSON object: {"ok":true}',
        config:{responseMimeType:"application/json",httpOptions:{timeout:30000}}
      });
      if (JSON.parse(result.text).ok !== true) throw Error();
      console.log("Gemini connected. JSON response verified.");
    } catch (e) {
      console.error("Gemini check failed.", Number(e.status) || "Check network and model JSON support.");
      process.exitCode = 1;
    }
  }
} else {
  console.error("Choose atlas or gemini.");
  process.exitCode = 1;
}
