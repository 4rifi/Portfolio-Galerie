#!/bin/sh
set -eu

# Run only against the throwaway PostgreSQL container. No published ports or external services.
cd "$(dirname "$0")/.."
gallery_stack() {
  docker compose -f compose.cloud-check.yml "$@"
}
trap 'gallery_stack down --volumes --rmi local' EXIT
gallery_stack up --build -d db portfolio website preview
for attempt in $(seq 1 60); do
  if gallery_stack exec -T db psql -U gallery -d gallery -c "SELECT 1 FROM gallery_sessions LIMIT 1" >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
gallery_stack exec -T db psql -v ON_ERROR_STOP=1 -U gallery -d gallery <<'SQL'
INSERT INTO gallery_users(id,login) VALUES ('1','Local test owner');
INSERT INTO gallery_sessions(digest,user_id,expires_at)
VALUES ('aZ-7lGSDwDvSKNfm1i3s1DsAaGbC52DmWT3bDr7c3uU','1', (EXTRACT(EPOCH FROM NOW())::BIGINT + 300) * 1000);
SQL
gallery_stack run --rm check
gallery_stack exec -T preview node --input-type=module <<'JS'
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ chromiumSandbox: true });
try {
  const page = await browser.newPage();
  await page.setContent("<title>Gallery</title><h1>Sandbox check</h1>");
  assert.equal(await page.title(), "Gallery");
  assert.ok((await page.screenshot()).length > 100);
} finally {
  await browser.close();
}
JS
