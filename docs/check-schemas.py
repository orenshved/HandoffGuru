"""Independent optional standards check. Requires jsonschema and referencing."""
import json
from pathlib import Path

from jsonschema import Draft202012Validator
from referencing import Registry, Resource

root = Path(__file__).resolve().parents[1]
schema_dir = root / "universal-project-handoff/references/schemas/v1"
schemas = {
    p.name.removesuffix(".schema.json"): json.loads(p.read_bytes())
    for p in schema_dir.glob("*.schema.json")
}
registry = Registry().with_resources(
    (s["$id"], Resource.from_contents(s)) for s in schemas.values()
)
for definition in schemas.values():
    Draft202012Validator.check_schema(definition)


def validate(name, data):
    Draft202012Validator(schemas[name], registry=registry).validate(data)


briefs = sorted((root / "examples/briefs").glob("*.json"))
packages = sorted((root / "examples/packages").iterdir())
for brief in briefs:
    validate("brief", json.loads(brief.read_bytes()))
for folder in packages:
    manifest = json.loads((folder / "manifest.json").read_bytes())
    schema_name = {"1.0": "manifest-1.0", "1.1": "manifest", "1.2": "manifest"}[manifest["formatVersion"]]
    validate(schema_name, manifest)
    validate("ledger", json.loads((folder / "records/ledger.json").read_bytes()))
print(f"Validated {len(schemas)} schemas, {len(briefs)} briefs, "
      f"{len(packages)} manifests and {len(packages)} ledgers.")
