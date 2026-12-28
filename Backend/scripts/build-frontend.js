// Hostinger publishes only the Backend root. On a fresh Git deploy the
// sibling ../frontend folder is present during build, so build it into
// Backend/public. On a redeploy from a previous deployment source only
// Backend (with the already-built public/) is present — ../frontend is
// absent and must not fail the build (ENOENT broke env-var restarts).
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const backendDir = path.join(__dirname, "..");
const frontendDir = path.join(backendDir, "..", "frontend");
const publicIndex = path.join(backendDir, "public", "index.html");

if (fs.existsSync(path.join(frontendDir, "package.json"))) {
  console.log("Building frontend into Backend/public ...");
  execSync("npm --prefix ../frontend install --include=dev", { cwd: backendDir, stdio: "inherit" });
  execSync("npm --prefix ../frontend run build -- --outDir ../Backend/public --emptyOutDir", { cwd: backendDir, stdio: "inherit" });
} else if (fs.existsSync(publicIndex)) {
  console.log("No ../frontend in deploy source; keeping existing Backend/public build.");
} else {
  console.warn("WARNING: no ../frontend and no Backend/public — API only, website will not be served. Redeploy from GitHub so the frontend can build.");
}
