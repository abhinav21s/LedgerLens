import { parse as parseYaml } from "yaml";
import { build } from "esbuild";
import {
  mkdir,
  copyFile,
  readFile,
  writeFile,
  readdir,
} from "node:fs/promises";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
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
  const dest = "dist/ledgerlens-skill";
  await mkdir(dest + "/scripts", { recursive: true });
  for (const name of [
    "SKILL.md",
    "references/supported-formats.md",
    "references/transaction-schema.md",
    "references/validation-rules.md",
    "references/confidence-scoring.md",
    "examples/statement.txt",
    "examples/statement.csv",
  ]) {
    await mkdir(dest + "/" + name.split("/").slice(0, -1).join("/"), {
      recursive: true,
    });
    await copyFile("skill/" + name, dest + "/" + name);
  }
  const skill = await readFile(dest + "/SKILL.md", "utf8");
  const frontmatter = parseYaml(skill.split(/^---\s*$/m)[1]);
  if (
    frontmatter?.name !== "ledgerlens" ||
    typeof frontmatter.description !== "string" ||
    frontmatter.version !== "2.0.0"
  )
    throw Error("Invalid skill metadata");
  for (const mode of ["parser", "analytics", "export"])
    await build({
      ...base,
      entryPoints: ["tools/cli.mjs"],
      outfile: dest + "/scripts/" + mode + ".cjs",
      define: { MODE: JSON.stringify(mode) },
      minifySyntax: false,
    });
  const result = require("../packages/parser").parseStatement(
    await readFile(dest + "/examples/statement.txt", "utf8"),
  );
  await writeFile(
    dest + "/examples/parsed-output.json",
    JSON.stringify(result, null, 2) + "\n",
  );
  await writeFile(
    dest + "/examples/report.md",
    require("../packages/parser/dist/export").exportResult(result, "markdown") +
      "\n",
  );
}
