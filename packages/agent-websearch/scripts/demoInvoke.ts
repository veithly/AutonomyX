import "./setupEnv";
import { startServer } from "../src/server.js";

const port = Number(process.env.PORT || "8787");

async function main() {
  // Start the server locally for the demo
  const server = startServer();

  const payload = {
    query: "Provide a three-sentence summary of typical OpenAI GPT-4o-mini use cases with cited sources.",
    useSearch: true,
    maxResults: 4,
  };

  const resp = await fetch(`http://localhost:${port}/invoke`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });

  const json = await resp.json();
  console.log("Status:", resp.status);
  console.log(JSON.stringify(json, null, 2));

  server.close();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
