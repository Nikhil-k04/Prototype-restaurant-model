import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import net from "node:net";
import { spawn, execFile } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const FRONTEND_DIR = path.join(ROOT_DIR, "frontend");
const BACKEND_DIR = path.join(ROOT_DIR, "backend");

const args = new Set(process.argv.slice(2));
const RUN_FRONTEND = !args.has("--backend-only");
const RUN_BACKEND = !args.has("--frontend-only");

const FRONTEND_PORT = Number(process.env.PORT || process.env.FRONTEND_PORT || 3000);
const BACKEND_PORT = Number(process.env.BACKEND_PORT || 8080);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8"
};

let server = null;
let backendProc = null;
let readinessTimer = null;
let shuttingDown = false;

function logPrefixed(tag, chunk) {
  const text = String(chunk);
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (i === lines.length - 1 && line === "") continue;
    console.log(`[${tag}] ${line}`);
  }
}

function isPortOpen(port, host = "127.0.0.1") {
  return new Promise((resolve) => {
    const tester = net
      .createServer()
      .once("error", () => resolve(false))
      .once("listening", () => {
        tester.close(() => resolve(true));
      })
      .listen(port, host);
  });
}

function resolveFrontendFile(urlPath) {
  const cleanPath = decodeURIComponent((urlPath || "/").split("?")[0]);
  const relPath = cleanPath === "/" ? "index.html" : cleanPath.replace(/^\/+/, "");
  let candidate = path.resolve(FRONTEND_DIR, relPath);

  if (candidate !== FRONTEND_DIR && !candidate.startsWith(FRONTEND_DIR + path.sep)) {
    return null;
  }

  if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
    candidate = path.join(candidate, "index.html");
  } else if (!fs.existsSync(candidate) && !path.extname(candidate)) {
    const withHtml = candidate + ".html";
    if (fs.existsSync(withHtml)) candidate = withHtml;
  }

  if (!fs.existsSync(candidate) || !fs.statSync(candidate).isFile()) {
    return null;
  }
  return candidate;
}

function startFrontendServer() {
  return new Promise((resolve, reject) => {
    server = http.createServer((req, res) => {
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Method Not Allowed");
        return;
      }

      const filePath = resolveFrontendFile(req.url);
      if (!filePath) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not Found");
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
        "Cache-Control": "no-cache"
      });

      if (req.method === "HEAD") {
        res.end();
        return;
      }

      fs.createReadStream(filePath).pipe(res);
    });

    server.on("error", reject);
    server.listen(FRONTEND_PORT, "127.0.0.1", () => {
      logPrefixed("frontend", `Serving ${FRONTEND_DIR} at http://localhost:${FRONTEND_PORT}`);
      resolve();
    });
  });
}

function killBackendTree() {
  if (!backendProc || backendProc.killed || !backendProc.pid) return Promise.resolve();

  return new Promise((resolve) => {
    const pid = backendProc.pid;
    if (process.platform === "win32") {
      execFile("taskkill", ["/PID", String(pid), "/T", "/F"], () => resolve());
    } else {
      try {
        process.kill(-pid, "SIGTERM");
      } catch {
        try {
          backendProc.kill("SIGTERM");
        } catch {
          /* ignore */
        }
      }
      resolve();
    }
  });
}

async function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  if (readinessTimer) {
    clearInterval(readinessTimer);
    readinessTimer = null;
  }

  console.log("\nShutting down servers...");
  await killBackendTree();

  if (server) {
    await new Promise((resolve) => server.close(() => resolve()));
  }
  process.exit(exitCode);
}

function startBackendProcess() {
  const isWin = process.platform === "win32";
  const command = isWin ? "cmd.exe" : "./mvnw";
  const cmdArgs = isWin ? ["/d", "/c", "mvnw.cmd", "spring-boot:run"] : ["spring-boot:run"];

  logPrefixed("backend", `Starting Spring Boot API in ${BACKEND_DIR}...`);
  backendProc = spawn(command, cmdArgs, {
    cwd: BACKEND_DIR,
    detached: !isWin,
    stdio: ["ignore", "pipe", "pipe"]
  });

  backendProc.stdout.on("data", (chunk) => logPrefixed("backend", chunk));
  backendProc.stderr.on("data", (chunk) => logPrefixed("backend", chunk));

  backendProc.on("error", (err) => {
    logPrefixed("backend", `Failed to start backend: ${err.message}`);
    shutdown(1);
  });

  backendProc.on("exit", (code) => {
    if (!shuttingDown) {
      logPrefixed("backend", `Backend exited with code ${code ?? 1}`);
      shutdown(code || 1);
    }
  });
}

function waitForBackendReady() {
  let announced = false;
  const startedAt = Date.now();

  readinessTimer = setInterval(() => {
    if (shuttingDown || announced) return;
    if (Date.now() - startedAt > 120000) {
      clearInterval(readinessTimer);
      readinessTimer = null;
      return;
    }

    const req = http.get(`http://127.0.0.1:${BACKEND_PORT}/api/tables`, (res) => {
      res.resume();
      if (res.statusCode && res.statusCode < 500 && !announced) {
        announced = true;
        clearInterval(readinessTimer);
        readinessTimer = null;
        console.log("");
        console.log("========================================");
        console.log("  Ember & Oak is ready!");
        if (RUN_FRONTEND) console.log(`  Frontend: http://localhost:${FRONTEND_PORT}`);
        if (RUN_BACKEND) console.log(`  Backend:  http://localhost:${BACKEND_PORT}/api`);
        console.log("  Press Ctrl+C to stop.");
        console.log("========================================");
        console.log("");
      }
    });
    req.on("error", () => { /* still booting */ });
    req.setTimeout(800, () => req.destroy());
  }, 1000);
}

async function main() {
  process.on("SIGINT", () => shutdown(0));
  process.on("SIGTERM", () => shutdown(0));

  if (RUN_FRONTEND) {
    if (!fs.existsSync(FRONTEND_DIR)) {
      console.error(`Frontend folder not found: ${FRONTEND_DIR}`);
      process.exit(1);
    }
    const frontFree = await isPortOpen(FRONTEND_PORT);
    if (!frontFree) {
      console.error(`Port ${FRONTEND_PORT} is already in use. Stop the existing process or run with PORT=3001 npm start.`);
      process.exit(1);
    }
    await startFrontendServer();
  }

  if (RUN_BACKEND) {
    if (!fs.existsSync(BACKEND_DIR)) {
      console.error(`Backend folder not found: ${BACKEND_DIR}`);
      await shutdown(1);
      return;
    }
    const backFree = await isPortOpen(BACKEND_PORT);
    if (!backFree) {
      console.error(`Port ${BACKEND_PORT} is already in use (another backend may already be running). Stop it first and retry.`);
      await shutdown(1);
      return;
    }
    startBackendProcess();
    waitForBackendReady();
  }
}

main().catch((err) => {
  console.error(err);
  shutdown(1);
});
