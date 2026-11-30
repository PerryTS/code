#!/bin/sh
# Compact view of build errors: "<importer>  needs <name>  from <module>"
node scripts/build.mjs 2>&1 | grep -E "^\S+:[0-9]+:[0-9]+: ERROR" | sed -E 's#upstream/vscode/src/vs/##g; s#^([^:]+):[0-9]+:[0-9]+: ERROR: No matching export in "([^"]+)" for import "([^"]+)"#\2 :: \3 :: \1#' | sort | uniq
