import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";

// Pin the exact existing production config: mzactive-marketplace-api, DB
// mzactive-marketplace (0820b884-2c1b-4374-9cc0-a8e8bb776d64), and hourly cron.
// Any production target/configuration change requires a separate review.
const PRODUCTION_CONFIG_SHA256 = "2d00dd6461a378c0aeb375b0a94ece218923c8d5abe4cb0f4b5a1401606b278d";
const FULL_GIT_SHA = /^[0-9a-f]{40}$/;

export function productionGate(config, env, git) {
  const approved = env.MZACTIVE_PRODUCTION_COMMIT;
  if (env.MZACTIVE_PRODUCTION_RELEASE !== "approved" || !FULL_GIT_SHA.test(approved || "")) {
    return "Production deployment blocked. Explicit release approval and its exact full Git SHA are required.";
  }
  if (createHash("sha256").update(config.replace(/\r\n/g, "\n")).digest("hex") !== PRODUCTION_CONFIG_SHA256) {
    return "Production deployment blocked. The Worker or D1 configuration differs from the reviewed production config.";
  }
  try {
    if (git(["rev-parse", "--verify", "HEAD^{commit}"]).trim() !== approved) {
      return "Production deployment blocked. The checkout HEAD does not match the approved release.";
    }
    // Inspect the whole repo, not only backend/, and reject untracked files.
    if (git(["status", "--porcelain=v1", "--untracked-files=all", "--ignore-submodules=none"]).trim()) {
      return "Production deployment blocked. The approved checkout is not clean.";
    }
  } catch {
    return "Production deployment blocked. The approved Git checkout could not be verified.";
  }
  return null;
}

function main(mode) {
  if (!["preview", "production"].includes(mode)) {
    console.error("Usage: cloudflare-preflight.mjs preview|production");
    return 2;
  }
  const root = path.resolve(process.cwd());
  const file = path.join(root, mode === "preview" ? "wrangler.preview.toml" : "wrangler.production.toml");
  if (!fs.existsSync(file)) {
    console.error(`Missing config: ${file}`);
    return 2;
  }
  const config = fs.readFileSync(file, "utf8");
  const placeholder = mode === "preview"
    ? "REPLACE_WITH_PREVIEW_D1_DATABASE_ID"
    : "REPLACE_WITH_PRODUCTION_D1_DATABASE_ID";
  if (config.includes(placeholder)) {
    console.error(`${mode} deployment blocked: D1 database ID is not configured.`);
    return 2;
  }
  if (!config.includes('crons = ["0 * * * *"]')) {
    console.error(`${mode} deployment blocked: scheduled cron is missing.`);
    return 2;
  }
  if (mode === "production") {
    const git = args => execFileSync("git", ["--no-optional-locks", ...args], {
      cwd: root, encoding: "utf8", timeout: 5000, stdio: ["ignore", "pipe", "pipe"],
    });
    const blocked = productionGate(config, process.env, git);
    if (blocked) {
      console.error(blocked);
      return 2;
    }
    console.log(`Production config preflight passed for approved commit ${process.env.MZACTIVE_PRODUCTION_COMMIT}. No deployment performed.`);
  } else console.log("Preview config preflight passed.");
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv[2]);
}
