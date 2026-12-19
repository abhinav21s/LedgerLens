"""Build a deterministic allowlisted ZIP and run the workflow from its contents."""
import re
import subprocess
import tempfile
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path("skill")
Path("dist").mkdir(exist_ok=True)
archive = Path("dist") / "ledgerlens-skill-v2.0.0.zip"
allowed = {"SKILL.md", "LISTING.md", *("scripts/"+x+".cjs" for x in ("parser","analytics","export")),
           *("references/"+x+".md" for x in ("supported-formats","validation-rules","confidence-scoring","transaction-schema")),
           *("examples/"+x for x in ("statement.txt","statement.csv","sample.txt","sample.csv","expected-output.json","sample-report.md"))}
actual = {p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file()}
if not allowed.issubset(actual):
    raise ValueError("Required skill files are missing")
# Local test inputs may sit beside SKILL.md. Only manifest entries are read.
skill = (root/"SKILL.md").read_text("utf8")
front = skill.split("---", 2)
if len(front) != 3 or front[0] or not re.search(r"^name: ledgerlens$",front[1],re.M) or not re.search(r"^description: \S",front[1],re.M):
    raise ValueError("Invalid skill frontmatter")
for link in re.findall(r"\]\(([^)]+)\)",skill):
    if link not in allowed:
        raise ValueError("Missing reference")
tmp = archive.with_suffix(".tmp")
with ZipFile(tmp, "w") as z:
    for name in sorted(allowed):
        content = (root/name).read_text("utf8")
        if re.search(r"-----BEGIN .*PRIVATE KEY|postgres(?:ql)?://[^/\s]+:[^/\s]+@|ghp_[A-Za-z0-9]{30,}",content):
            raise ValueError("Potential secret in "+name)
        z.writestr(ZipInfo(name), content.encode(), compress_type=ZIP_DEFLATED)
with tempfile.TemporaryDirectory() as d, ZipFile(tmp) as z:
    if set(z.namelist()) != allowed or z.testzip() or tmp.stat().st_size > 50_000_000:
        raise ValueError("Invalid archive")
    z.extractall(d)
    subprocess.run(["node","tools/test-skill.mjs",d], check=True)
tmp.replace(archive)
print(archive, archive.stat().st_size, "bytes")
