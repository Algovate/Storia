async function checkEndpoint(baseUrl, endpoint) {
  const url = `${baseUrl}${endpoint}`;

  try {
    const response = await fetch(url, { method: "GET" });
    const status = response.status;

    if (status === 200) {
      return { endpoint, ok: true, status, note: "OK" };
    }

    if (status === 401) {
      return {
        endpoint,
        ok: true,
        status,
        note: "Route exists, but request is unauthenticated (expected for protected API routes).",
      };
    }

    if (status === 404) {
      return {
        endpoint,
        ok: false,
        status,
        note: "Not found. This often means you're hitting the wrong server/port or only running dev:ws.",
      };
    }

    return {
      endpoint,
      ok: false,
      status,
      note: `Unexpected status ${status}.`,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      endpoint,
      ok: false,
      note: `Request failed: ${message}`,
    };
  }
}

async function main() {
  const host = process.env.CHECK_HOST || "127.0.0.1";
  const port = process.env.CHECK_PORT || process.env.PORT || "3000";
  const baseUrl = `http://${host}:${port}`;

  console.log(`[check:api-models] Base URL: ${baseUrl}`);

  const checks = await Promise.all([
    checkEndpoint(baseUrl, "/api/health"),
    checkEndpoint(baseUrl, "/api/models?type=image"),
  ]);

  for (const result of checks) {
    const statusLabel = result.status ? ` ${result.status}` : "";
    const state = result.ok ? "PASS" : "FAIL";
    console.log(`[${state}] ${result.endpoint}${statusLabel} - ${result.note}`);
  }

  const health = checks.find((c) => c.endpoint === "/api/health");
  const models = checks.find((c) => c.endpoint === "/api/models?type=image");

  if (!health?.ok && !models?.ok) {
    console.log(
      "Diagnosis: Next app is likely not serving this port. Start with `npm run dev` and re-run this check."
    );
    process.exit(1);
  }

  if (health?.ok && models?.status === 404) {
    console.log(
      "Diagnosis: /api/models is missing on the server responding to this port. Verify the same workspace is running and restart dev server."
    );
    process.exit(1);
  }

  if (models?.status === 401) {
    console.log("Diagnosis: /api/models route exists; 401 is auth middleware for unauthenticated CLI requests.");
    process.exit(0);
  }

  if (!models?.ok) {
    process.exit(1);
  }
}

main();
