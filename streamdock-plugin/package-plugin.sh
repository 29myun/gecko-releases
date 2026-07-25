#!/bin/sh
# Package the plugin into dist/ for distribution to MiraBox / users.
set -eu
cd "$(dirname "$0")"

PLUGIN=com.geckostreamdeck.gecko.sdPlugin
OUT=dist/com.geckostreamdeck.gecko.streamDockPlugin

mkdir -p dist
rm -f "$OUT"

python3 - "$PLUGIN" "$OUT" <<'EOF'
import os, sys, zipfile
plugin, out = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for root, _, files in os.walk(plugin):
        for f in sorted(files):
            p = os.path.join(root, f)
            z.write(p, p)
print(f"wrote {out}")
EOF
