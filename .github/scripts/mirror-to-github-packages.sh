#!/usr/bin/env bash
# Mirror the package.json version, once it is live on npm, to GitHub Packages as @vjymisal0/<name>.
# GitHub Packages only accepts names scoped to the repository owner, so unscoped packages get the scope here.
# Needs NODE_AUTH_TOKEN with packages:write (the workflow's GITHUB_TOKEN).
set -euo pipefail

name=$(node -p "require('./package.json').name")
version=$(node -p "require('./package.json').version")
scoped="@vjymisal0/${name#@vjymisal0/}"

npmrc="${RUNNER_TEMP:-/tmp}/github-packages.npmrc"
public_npmrc="${RUNNER_TEMP:-/tmp}/public-npm.npmrc"
: > "$public_npmrc"

if ! npm view "$name@$version" version --userconfig "$public_npmrc" --registry https://registry.npmjs.org >/dev/null 2>&1; then
  echo "$name@$version is not on npm yet; skipping"
  exit 0
fi

printf '@vjymisal0:registry=https://npm.pkg.github.com\n//npm.pkg.github.com/:_authToken=%s\n' "${NODE_AUTH_TOKEN:?}" > "$npmrc"

if npm view "$scoped@$version" version --userconfig "$npmrc" >/dev/null 2>&1; then
  echo "$scoped@$version is already on GitHub Packages"
  exit 0
fi

npm pkg set name="$scoped"
npm pkg delete publishConfig
npm publish --userconfig "$npmrc" --registry https://npm.pkg.github.com --ignore-scripts
echo "Published $scoped@$version to GitHub Packages"
