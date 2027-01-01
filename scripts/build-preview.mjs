import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { cp, mkdtemp, readFile, readdir, rm, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const experiment = join(root, "experiments/cinematic-earth");
const prefix = "preview/cinematic";
const scratch = await mkdtemp(join(tmpdir(), "keshav-parallel-preview-"));

async function run(script, args, cwd) {
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, ...args], { cwd, stdio: "inherit" });
    child.once("error", reject);
    child.once("exit", (code) => code === 0 ? resolve() : reject(new Error(`Build exited with ${code}: ${script}`)));
  });
}

async function manifest(directory, base = "") {
  const result = {};
  for (const entry of await readdir(join(directory, base), { withFileTypes: true })) {
    const name = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isSymbolicLink()) throw new Error(`Unexpected symlink in artifact: ${name}`);
    if (entry.isDirectory()) Object.assign(result, await manifest(directory, name));
    else result[name] = createHash("sha256").update(await readFile(join(directory, name))).digest("hex");
  }
  return result;
}

try {
  // Build the existing website without changing its builder or its sources.
  // Only these public-site inputs enter the temporary build workspace.
  for (const name of ["build.mjs", "src", "public"])
    await cp(join(root, name), join(scratch, name), { recursive: true });
  await run(join(scratch, "build.mjs"), [], scratch);
  const site = join(scratch, "dist");
  const baseline = await manifest(site);
  if (Object.keys(baseline).some((name) => name === prefix || name.startsWith(`${prefix}/`)))
    throw new Error(`The preview path is already occupied by the existing website: ${prefix}`);

  // Build directly with the nested public base, including texture and credits URLs.
  await run(join(experiment, "node_modules/vite/bin/vite.js"), [
    "build", "--base", `/${prefix}/`, "--outDir", join(site, prefix),
  ], experiment);
  const combined = await manifest(site);
  for (const [name, hash] of Object.entries(baseline))
    if (combined[name] !== hash) throw new Error(`Existing website output changed: ${name}`);
  for (const name of Object.keys(combined))
    if (!(name in baseline) && !name.startsWith(`${prefix}/`))
      throw new Error(`Preview output escaped its path: ${name}`);

  for (const name of ["index.html", "credits.html"]) {
    const html = await readFile(join(site, prefix, name), "utf8");
    if (!/<meta\s+name="robots"\s+content="noindex,nofollow"\s*\/?>/.test(html))
      throw new Error(`Preview page is missing noindex: ${name}`);
  }
  // Publish only built artifacts locally; private docs and source are never copied.
  const output = join(root, "dist");
  await rm(output, { recursive: true, force: true });
  await cp(site, output, { recursive: true });
  const report = join(experiment, ".build/parallel-build.json");
  await mkdir(dirname(report), { recursive: true });
  await writeFile(report, JSON.stringify({ prefix: `/${prefix}/`, baseline, combined }, null, 2));
  console.log(`Built current homepage + /${prefix}/. Preserved all ${Object.keys(baseline).length} existing output files byte-for-byte.`);
} finally {
  await rm(scratch, { recursive: true, force: true });
}
