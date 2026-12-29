// Sign-up, confirmation, choices and stopping. Refuses everything until engine/uk/email/config.mjs is opened.
import fs from "node:fs";
import { emailService } from "../engine/uk/email/service.mjs";
const service = emailService({ env: process.env, updates: JSON.parse(fs.readFileSync(new URL("../uk/updates.json", import.meta.url), "utf8")) });
export const GET = () => service.status();
export const POST = request => service.post(request);
