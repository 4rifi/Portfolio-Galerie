#!/bin/sh
set -eu

# Run only against the throwaway PostgreSQL container. No published ports or external services.
cd "$(dirname "$0")/.."
# Playwright's Docker profile permits the user namespaces used by Chromium's sandbox.
GALLERY_SECCOMP_FILE=$(mktemp)
export GALLERY_SECCOMP_FILE
trap 'rm -f "$GALLERY_SECCOMP_FILE"' EXIT
curl --fail --silent --show-error --location --max-time 30 \
  https://raw.githubusercontent.com/microsoft/playwright/v1.64.1/utils/docker/seccomp_profile.json \
  --output "$GALLERY_SECCOMP_FILE"
node --input-type=module <<'JS'
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
assert.equal(createHash("sha256").update(readFileSync(process.env.GALLERY_SECCOMP_FILE)).digest("hex"),
  "cc3e61cabda6bbc1e53e54d27ba4d55a9d3be829b6dd1a596f4a7b31b1cc7849");
JS
gallery_stack() {
  docker compose -f compose.cloud-check.yml "$@"
}
trap 'gallery_stack down --volumes --rmi local; rm -f "$GALLERY_SECCOMP_FILE"' EXIT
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
