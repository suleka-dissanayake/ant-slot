// MongoDB connection. Real MongoDB by default; USE_MOCK_DB=1 uses the in-memory mongo-mock (tests only).
export async function connect() {
  const url = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/antslot";
  if (process.env.USE_MOCK_DB === "1") {
    const mod = await import("mongo-mock"); const MC = (mod.default || mod).MongoClient;
    const db = await new Promise((res, rej) => MC.connect("mongodb://mock/antslot", (e, d) => (e ? rej(e) : res(d)))); return { db, close: async () => {} };
  }
  const { MongoClient } = await import("mongodb"); const client = new MongoClient(url, { serverSelectionTimeoutMS: 5000 }); await client.connect();
  return { db: client.db(), close: () => client.close() };
}
