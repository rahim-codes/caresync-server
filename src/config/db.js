import { MongoClient, ServerApiVersion } from "mongodb";
import { env } from "./env.js";

let client = null;
let dbInstance = null;

export async function connectDB() {
  if (dbInstance) return dbInstance;

  client = new MongoClient(env.mongodbUri, {
    serverApi: {
      version: ServerApiVersion.v1,
      strict: true,
      deprecationErrors: true,
    },
    maxPoolSize: 20,
  });

  await client.connect();
  await client.db("admin").command({ ping: 1 });

  dbInstance = client.db(env.dbName);
  console.log(`Connected to MongoDB Atlas (${env.dbName})`);
  return dbInstance;
}

export function getDB() {
  if (!dbInstance) {
    throw new Error("Database not initialized. Call connectDB() first.");
  }
  return dbInstance;
}

export async function closeDB() {
  if (client) {
    await client.close();
    client = null;
    dbInstance = null;
  }
}
