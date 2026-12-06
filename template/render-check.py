#!/usr/bin/env python3
"""Renders this template like `cargo generate` does (for CI and local checks without cargo-generate).

    python3 template/render-check.py <out-dir> [--app demo] [--local]

--local points the Kronos dependencies at this checkout (crates via path, kronos-ui via the
packed tarball) so the result builds before a KronosUI release.
"""
import argparse
import fnmatch
import os
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent
EXCLUDE = ["deploy/charts/*/templates/**", "web/static/**"]
IGNORE = {"render-check.py", "cargo-generate.toml"}


def render(text: str, v: dict) -> str:
    text = text.replace("{{app | upcase}}", v["app"].upper())
    for key in ("app_title", "description", "app"):
        text = text.replace("{{" + key + "}}", v[key])
    text = re.sub(r"\{% raw %\}|\{% endraw %\}", "", text)
    leftover = re.search(r"\{\{\s*app|\{%", text)
    if leftover:
        raise SystemExit(f"unrendered placeholder near: {text[leftover.start():leftover.start() + 40]!r}")
    return text


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("out")
    ap.add_argument("--app", default="demo")
    ap.add_argument("--local", action="store_true")
    a = ap.parse_args()
    v = {"app": a.app, "app_title": a.app.capitalize(), "description": "A Kronos platform application"}
    out = Path(a.out).resolve()
    if out.exists():
        shutil.rmtree(out)

    for src in sorted(p for p in ROOT.rglob("*") if p.is_file()):
        rel = src.relative_to(ROOT).as_posix()
        if rel in IGNORE or "/node_modules/" in f"/{rel}" or rel.startswith("target/"):
            continue
        dst = out / render(rel, v)
        dst.parent.mkdir(parents=True, exist_ok=True)
        if any(fnmatch.fnmatch(rel, pat) for pat in EXCLUDE):
            shutil.copy2(src, dst)
        else:
            dst.write_text(render(src.read_text(), v))

    if a.local:
        kronos = ROOT.parent
        cargo = out / "Cargo.toml"
        cargo.write_text(re.sub(
            r'(kronos-[a-z]+) = \{ git = "[^"]+", tag = "[^"]+" \}',
            lambda m: f'{m.group(1)} = {{ path = "{kronos}/crates/{m.group(1)}" }}',
            cargo.read_text(),
        ))
        pkg = out / "web/package.json"
        tgz = kronos / "packages/ui/.local-pkgs/aelytud-kronos-ui-0.1.0.tgz"
        pkg.write_text(pkg.read_text().replace('"https://github.com/Aelytud/KronosUI/releases/download/v0.1.0/aelytud-kronos-ui-0.1.0.tgz"', f'"file:{tgz}"'))
    print(f"rendered {a.app} into {out}")


if __name__ == "__main__":
    main()
