import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");
const logFile = "/tmp/tapy-deploy.log";

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  fs.appendFileSync(logFile, line);
  console.log(msg);
}

try {
  fs.writeFileSync(logFile, "=== Starting Tapy Deployment ===\n");
  log("Step 1: Removing temporary API test routes and stale .next...");
  const tempTestDir = path.join(projectRoot, "src/app/api/exec-test");
  if (fs.existsSync(tempTestDir)) {
    fs.rmSync(tempTestDir, { recursive: true, force: true });
  }
  const nextDir = path.join(projectRoot, ".next");
  if (fs.existsSync(nextDir)) {
    fs.rmSync(nextDir, { recursive: true, force: true });
  }

  log("Step 2: Running next build...");
  const buildOutput = execSync("npm run build", {
    cwd: projectRoot,
    encoding: "utf8",
    env: { ...process.env, PATH: `${process.env.PATH}:/opt/homebrew/bin:/usr/local/bin` }
  });
  log("Build Output:\n" + buildOutput);

  log("Step 3: Deploying to Cloudflare Pages via wrangler...");
  const deployOutput = execSync("npx wrangler pages deploy out --project-name tapy --branch master", {
    cwd: projectRoot,
    encoding: "utf8",
    env: { ...process.env, PATH: `${process.env.PATH}:/opt/homebrew/bin:/usr/local/bin` }
  });
  log("Deploy Output:\n" + deployOutput);

  log("=== Deployment Complete Successfully! ===");
} catch (error) {
  log("Deployment failed:\n" + (error?.stderr?.toString() || error?.message || String(error)));
  if (error?.stdout) {
    log("Stdout:\n" + error.stdout.toString());
  }
  process.exit(1);
}
