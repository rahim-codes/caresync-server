import app from "./app.js";
import { closeDB } from "./config/db.js";
import { env } from "./config/env.js";

const server = app.listen(env.port, () => {
  console.log(`CareSync API listening on http://localhost:${env.port}`);
});

async function shutdown() {
  server.close();
  await closeDB();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
