#!/usr/bin/env bash
# Create the GitHub release for the pushed vX.Y.Z tag.
# Notes come from the matching CHANGELOG.md section; without one, GitHub generates them.
set -euo pipefail

tag="${GITHUB_REF_NAME:?}"
version="${tag#v}"

if gh release view "$tag" >/dev/null 2>&1; then
  echo "Release $tag already exists"
  exit 0
fi

name=$(node -p "require('./package.json').name")
notes=""
if [ -f CHANGELOG.md ]; then
  notes=$(awk -v v="$version" '
    /^## / { if (found) exit; h = $2; gsub(/\[/, "", h); gsub(/\]/, "", h); sub(/^v/, "", h); if (h == v) { found = 1; next } }
    found' CHANGELOG.md | sed '/./,$!d')
fi

footer=$(printf '\n\n### Install\n\n```sh\nnpm install %s@%s\n```\n\n📦 [%s@%s on npm](https://www.npmjs.com/package/%s/v/%s)' \
  "$name" "$version" "$name" "$version" "$name" "$version")

if [ -n "$notes" ]; then
  gh release create "$tag" --verify-tag --title "$tag" --notes "${notes}${footer}"
else
  gh release create "$tag" --verify-tag --title "$tag" --generate-notes --notes "$footer"
fi
