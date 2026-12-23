#!/bin/sh
# macOS bridge for Adobe InDesign via osascript / JXA using bundle ID com.adobe.InDesign.
set -eu

SCRIPT_PATH="${1:-}"
if [ -z "$SCRIPT_PATH" ] || [ ! -f "$SCRIPT_PATH" ]; then
  echo "ExtendScript file not found: $SCRIPT_PATH" >&2
  exit 1
fi

if ! command -v osascript >/dev/null 2>&1; then
  echo "osascript is unavailable. This bridge requires macOS." >&2
  exit 1
fi

osascript -l JavaScript - "$SCRIPT_PATH" <<'EOF'
function run(argv) {
  var path = argv[0];
  var app = Application.currentApplication();
  app.includeStandardAdditions = true;
  var code = app.read(Path(path), { using: 'utf8' });
  code = code.replace(/^#target indesign\r?\n/, '');
  var indesign;
  try {
    indesign = Application('com.adobe.InDesign');
    indesign.activate();
  } catch (e) {
    throw new Error('Could not connect to Adobe InDesign (com.adobe.InDesign). Verify it is installed and has Automation (TCC) permission under System Settings > Privacy & Security. Details: ' + e);
  }
  indesign.doScript(code, { language: 'javascript' });
}
EOF
