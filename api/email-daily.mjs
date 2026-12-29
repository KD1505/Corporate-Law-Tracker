// Runs once a day from vercel.json. Does nothing until engine/uk/email/config.mjs is opened.
import fs from "node:fs";
import { emailService } from "../engine/uk/email/service.mjs";
const at = p => new URL("../" + p, import.meta.url), read = p => JSON.parse(fs.readFileSync(at(p), "utf8")), weekly = "engine/uk/follow/weekly/";
export const GET = request => emailService({ env: process.env, updates: read("uk/updates.json"), data: read("uk/data.json"), issues: fs.readdirSync(at(weekly)).filter(f => f.endsWith(".json")).map(f => read(weekly + f)) }).daily(request);
