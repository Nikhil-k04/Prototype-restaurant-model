import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const FRONTEND_DIR = path.join(ROOT_DIR, "frontend");
const BACKEND_DIR = path.join(ROOT_DIR, "backend");
const DIST_DIR = path.join(ROOT_DIR, "dist");
const DIST_FRONTEND_DIR = path.join(DIST_DIR, "frontend");
const DIST_BACKEND_DIR = path.join(DIST_DIR, "backend");

const cliArgs = process.argv.slice(2);
const frontendOnly = cliArgs.includes("--frontend-only");
const apiArg = cliArgs.find((a) => a.startsWith("--api="));
const customApiBaseUrl = (apiArg ? apiArg.slice("--api=".length) : process.env.API_BASE_URL || "").trim();

function resetDir(dirPath) {
  fs.rmSync(dirPath, { recursive: true, force: true });
  fs.mkdirSync(dirPath, { recursive: true });
}

function buildFrontendBundle() {
  if (!fs.existsSync(FRONTEND_DIR)) {
    throw new Error(`Missing frontend directory: ${FRONTEND_DIR}`);
  }

  resetDir(DIST_FRONTEND_DIR);
  fs.cpSync(FRONTEND_DIR, DIST_FRONTEND_DIR, { recursive: true });

  if (customApiBaseUrl) {
    const cleanApiUrl = customApiBaseUrl.replace(/\/+$/, "");
    const configPath = path.join(DIST_FRONTEND_DIR, "config.js");
    const configContent = `/**
 * Ember & Oak — Production Runtime API Configuration
 */
window.EMBER_CONFIG = {
  apiBaseUrl: ${JSON.stringify(cleanApiUrl)}
};
`;
    fs.writeFileSync(configPath, configContent, "utf8");
  }

  let fileCount = 0;
  function countFiles(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) countFiles(full);
      else fileCount += 1;
    }
  }
  countFiles(DIST_FRONTEND_DIR);
  console.log(`[build] Assembled ${fileCount} frontend files in ${DIST_FRONTEND_DIR}`);
  if (customApiBaseUrl) {
    console.log(`[build] Configured dist/frontend/config.js apiBaseUrl -> ${customApiBaseUrl}`);
  }
}

function buildBackendJar() {
  if (!fs.existsSync(BACKEND_DIR)) {
    throw new Error(`Missing backend directory: ${BACKEND_DIR}`);
  }

  const isWin = process.platform === "win32";
  const command = isWin ? "cmd.exe" : "./mvnw";
  const args = isWin ? ["/d", "/c", "mvnw.cmd", "-DskipTests", "package"] : ["-DskipTests", "package"];

  console.log("[build] Packaging Spring Boot backend JAR...");
  const result = spawnSync(command, args, { cwd: BACKEND_DIR, stdio: "inherit" });
  if (result.status !== 0) {
    process.exit(result.status || 1);
  }

  const targetDir = path.join(BACKEND_DIR, "target");
  const jars = fs
    .readdirSync(targetDir)
    .filter((f) => f.endsWith(".jar") && !f.endsWith(".jar.original"));

  if (jars.length === 0) {
    throw new Error(`No packaged Spring Boot JAR found in ${targetDir}`);
  }

  resetDir(DIST_BACKEND_DIR);
  const sourceJar = path.join(targetDir, jars[0]);
  const destJar = path.join(DIST_BACKEND_DIR, "restaurant-booking-api.jar");
  fs.copyFileSync(sourceJar, destJar);
  const mb = (fs.statSync(destJar).size / (1024 * 1024)).toFixed(2);
  console.log(`[build] Copied backend JAR (${mb} MB) to ${destJar}`);
}

function main() {
  fs.mkdirSync(DIST_DIR, { recursive: true });
  buildFrontendBundle();
  if (!frontendOnly) {
    buildBackendJar();
  }
  console.log("");
  console.log("Build assembly complete:");
  console.log(`  - S3-ready frontend: ${DIST_FRONTEND_DIR}`);
  if (!frontendOnly) {
    console.log(`  - Deployable API JAR: ${path.join(DIST_BACKEND_DIR, "restaurant-booking-api.jar")}`);
  }
}

main();
