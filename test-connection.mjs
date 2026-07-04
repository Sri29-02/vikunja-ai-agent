// Quick connectivity test for the Vikunja API.
// Run with:  node --env-file=.env test-connection.mjs
//
// Verifies the token works by listing your projects.

const API_URL = process.env.VIKUNJA_API_URL ?? "http://localhost:3456/api/v1";
const TOKEN = process.env.VIKUNJA_TOKEN;

if (!TOKEN) {
  console.error("✗ VIKUNJA_TOKEN is empty. Paste your token into .env and try again.");
  process.exit(1);
}

async function main() {
  let res;
  try {
    res = await fetch(`${API_URL}/projects`, {
      headers: { Authorization: `Bearer ${TOKEN}` },
    });
  } catch (err) {
    console.error(`✗ Could not reach ${API_URL} — is Vikunja running? (docker compose up -d)`);
    console.error(`  ${err.message}`);
    process.exit(1);
  }

  if (!res.ok) {
    const body = await res.text();
    console.error(`✗ API returned ${res.status} ${res.statusText}`);
    console.error(`  ${body}`);
    if (res.status === 401) console.error("  → The token is likely invalid or expired.");
    process.exit(1);
  }

  const projects = await res.json();

  if (!Array.isArray(projects) || projects.length === 0) {
    console.log("✓ Connected, but no projects found yet.");
    return;
  }

  console.log(`✓ Connected. Found ${projects.length} project(s):\n`);
  for (const p of projects) {
    console.log(`  #${p.id}  ${p.title}`);
  }
}

main();
