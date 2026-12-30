"""Pack the unpacked extension into a zip whose root folder contains manifest.json."""

from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED


def main() -> None:
    root = Path(__file__).resolve().parents[1]
    source = root / "extension"
    out_dir = root / "dist"
    out_dir.mkdir(parents=True, exist_ok=True)
    archive = out_dir / "dsh-pet-browser-extension-1.0.0.zip"
    files = sorted(path for path in source.rglob("*") if path.is_file())
    with ZipFile(archive, "w", ZIP_DEFLATED) as zf:
        for path in files:
            arcname = Path("dsh-pet-browser-extension") / path.relative_to(source)
            zf.write(path, arcname.as_posix())
    with ZipFile(archive) as zf:
        bad = zf.testzip()
        if bad is not None:
            raise SystemExit(f"corrupt zip entry: {bad}")
        names = zf.namelist()
        if "dsh-pet-browser-extension/manifest.json" not in names:
            raise SystemExit("manifest.json missing from zip")
    print(f"created={archive}")
    print(f"files={len(files)}")


if __name__ == "__main__":
    main()
