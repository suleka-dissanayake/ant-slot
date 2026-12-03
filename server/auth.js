import crypto from "node:crypto";
const SECRET = process.env.JWT_SECRET || "antslot-demo-secret-change-me";
export const hash = (pw, salt = crypto.randomBytes(8).toString("hex")) => `${salt}:${crypto.scryptSync(pw, salt, 32).toString("hex")}`;
export const verify = (pw, h) => { const [salt] = h.split(":"); return crypto.timingSafeEqual(Buffer.from(hash(pw, salt)), Buffer.from(h)); };
export const sign = (payload) => { const b = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + 8 * 3600e3 })).toString("base64url"); return `${b}.${crypto.createHmac("sha256", SECRET).update(b).digest("base64url")}`; };
export function check(token = "") {
  const [b, s] = token.split("."); if (!b || !s) return null;
  if (crypto.createHmac("sha256", SECRET).update(b).digest("base64url") !== s) return null;
  const p = JSON.parse(Buffer.from(b, "base64url").toString()); return p.exp > Date.now() ? p : null;
}
export const DEMO_USERS = [
  { email: "planner@antslot.demo", name: "Nimali Perera", role: "planner", password: "demo1234" },
  { email: "supervisor@antslot.demo", name: "Kasun Silva", role: "supervisor", password: "demo1234" },
];
