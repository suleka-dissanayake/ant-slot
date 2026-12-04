// npm run seed : demo users + the reproducible benchmark (from `npm run benchmark`) into MongoDB.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { connect } from "./db.js";
import { DEMO_USERS, hash } from "./auth.js";
export async function seed(db) {
  await db.collection("users").deleteMany({});
  await db.collection("users").insertMany(DEMO_USERS.map(({ password, ...u }) => ({ ...u, passwordHash: hash(password), createdAt: new Date() })));
  const f = new URL("../src/data/benchmark.json", import.meta.url);
  if (fs.existsSync(f)) { await db.collection("benchmarks").deleteMany({}); await db.collection("benchmarks").insertOne({ ...JSON.parse(fs.readFileSync(f, "utf8")), seededAt: new Date() }); }
  return { users: DEMO_USERS.length, benchmark: fs.existsSync(f) };
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) { const { db, close } = await connect(); console.log("seeded", await seed(db)); await close(); }
