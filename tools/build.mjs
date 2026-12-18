import { parse as parseYaml } from "yaml";
import { build } from "esbuild";
import {
  mkdir,
  copyFile,
  readFile,
  writeFile,
  readdir,
} from "node:fs/promises";
import { execFileSync } from "node:child_process";
const base = {
  platform: "node",
  target: "node22",
  format: "cjs",
  bundle: true,
  legalComments: "none",
};
if (process.argv[2] === "backend") {
  await mkdir("backend/lib", { recursive: true });
  await build({
    ...base,
    entryPoints: ["packages/parser/src/index.ts"],
    outfile: "backend/lib/parser.js",
  });
  for (const name of await readdir("packages/parser/dist"))
    if (name.endsWith(".d.ts") && name !== "export.d.ts")
      await copyFile(
        "packages/parser/dist/" + name,
        "backend/lib/" + (name === "index.d.ts" ? "parser.d.ts" : name),
      );
} else {
  const dest = "skill";
  await mkdir(dest + "/scripts", { recursive: true });
  const skill = await readFile(dest + "/SKILL.md", "utf8");
  const frontmatter = parseYaml(skill.split(/^---\s*$/m)[1]);
  if (
    frontmatter?.name !== "ledgerlens" ||
    typeof frontmatter.description !== "string" ||
    frontmatter.version !== "2.0.0"
  )
    throw Error("Invalid skill metadata");
  for (const mode of ["parser", "analytics", "export"]) {
    const bundle = await build({
      metafile: true,
      ...base,
      entryPoints: ["tools/cli.mjs"],
      outfile: dest + "/scripts/" + mode + ".cjs",
      define: { MODE: JSON.stringify(mode) },
      minifySyntax: false,
    });
    for (const output of Object.values(bundle.metafile.outputs)) {
      for (const dependency of output.imports) {
        if (!["node:fs", "node:util"].includes(dependency.path))
          throw Error("Unexpected runtime dependency: " + dependency.path);
      }
    }
  }
  const result = execFileSync(
    process.execPath,
    [
      "scripts/parser.cjs",
      "--input",
      "examples/sample.txt",
      "--format",
      "json",
    ],
    { cwd: dest, encoding: "utf8" },
  );
  await writeFile(dest + "/examples/expected-output.json", result);
  await writeFile(
    dest + "/examples/sample-report.md",
    execFileSync(
      process.execPath,
      ["scripts/export.cjs", "--stdin", "--format", "markdown"],
      { cwd: dest, input: result, encoding: "utf8" },
    ),
  );
}
