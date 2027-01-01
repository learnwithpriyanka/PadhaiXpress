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

// Images in frontend/public that no page references (verified by
// searching frontend/src + index.html on 2027-01-02). Vite copies
// public/ verbatim, so these ~10 MB — including a 7 MB frontImage.jpg
// nothing loads — were shipped in every deploy. They stay in the
// repo (nothing is deleted from source); they are only pruned from
// the built output. If a page starts using one, remove it here.
const UNREFERENCED_PUBLIC_FILES = [
  "media/image/frontImage.jpg",
  "media/image/notes.jpg",
  "media/image/ayush.jpg",
  "media/image/image.webp",
  "media/image/loginpageimg.jpg",
  "media/image/sayani.jpg",
  "media/image/contactt.jpg",
  "media/image/abhishek.jpg",
  "media/image/newlogo.png",
  "media/image/cont.jpg",
  "media/image/klLogo.jpg",
  "media/image/padhai.jpg",
  "media/image/workbook1.png",
  "media/image/logo.jpg",
  "media/image/workbook.jpg",
  "media/image/cycle.webp",
  "media/image/work.jpg",
  "media/image/newcon.avif",
  "media/image/logo.svg",
  "logo.svg",
];
function pruneUnreferencedPublicFiles() {
  const outDir = path.join(backendDir, "public");
  let prunedBytes = 0;
  for (const rel of UNREFERENCED_PUBLIC_FILES) {
    const file = path.join(outDir, rel);
    try {
      prunedBytes += fs.statSync(file).size;
      fs.unlinkSync(file);
    } catch { /* not in this build — fine */ }
  }
  if (prunedBytes > 0) {
    console.log(`Pruned ${(prunedBytes / 1048576).toFixed(1)} MB of unreferenced public images from deploy output.`);
  }
}

if (fs.existsSync(path.join(frontendDir, "package.json"))) {
  console.log("Building frontend into Backend/public ...");
  execSync("npm --prefix ../frontend install --include=dev", { cwd: backendDir, stdio: "inherit" });
  execSync("npm --prefix ../frontend run build -- --outDir ../Backend/public --emptyOutDir", { cwd: backendDir, stdio: "inherit" });
  pruneUnreferencedPublicFiles();
} else if (fs.existsSync(publicIndex)) {
  console.log("No ../frontend in deploy source; keeping existing Backend/public build.");
} else {
  console.warn("WARNING: no ../frontend and no Backend/public — API only, website will not be served. Redeploy from GitHub so the frontend can build.");
}
