import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const DIST_FRONTEND_DIR = path.join(ROOT_DIR, "dist", "frontend");

const cliArgs = process.argv.slice(2);
const bucketArg = cliArgs.find((a) => a.startsWith("--bucket="));
const bucket = (bucketArg ? bucketArg.slice("--bucket=".length) : process.env.S3_BUCKET || "ember-and-oak").trim();
const apiArg = cliArgs.find((a) => a.startsWith("--api="));

const buildArgs = [path.join(ROOT_DIR, "scripts", "build.mjs"), "--frontend-only"];
if (apiArg) buildArgs.push(apiArg);

const buildRes = spawnSync(process.execPath, buildArgs, { cwd: ROOT_DIR, stdio: "inherit" });
if (buildRes.status !== 0) {
  process.exit(buildRes.status || 1);
}

function findAwsCli() {
  const checker = process.platform === "win32" ? "where.exe" : "which";
  const probe = spawnSync(checker, ["aws"], { stdio: "ignore" });
  if (probe.status === 0) return "aws";

  if (process.platform === "win32") {
    const winDefault = path.join(process.env.ProgramFiles || "C:\\Program Files", "Amazon", "AWSCLIV2", "aws.exe");
    if (fs.existsSync(winDefault)) return winDefault;
  }
  return null;
}

const awsBin = findAwsCli();
if (!awsBin) {
  console.error("AWS CLI not found. Install it or open a new terminal after installing AWS CLI v2.");
  process.exit(1);
}

console.log(`[deploy] Syncing ${DIST_FRONTEND_DIR} -> s3://${bucket} ...`);
const syncRes = spawnSync(awsBin, ["s3", "sync", DIST_FRONTEND_DIR, `s3://${bucket}`, "--delete"], {
  cwd: ROOT_DIR,
  stdio: "inherit"
});

if (syncRes.status !== 0) {
  console.error("\n[deploy] Upload failed. Check that the bucket exists, your region matches, and credentials are set via `aws configure` (or pass `-- --bucket=YOUR-BUCKET-NAME`).");
  process.exit(syncRes.status || 1);
}

console.log(`\n[deploy] Uploaded dist/frontend to s3://${bucket}`);
