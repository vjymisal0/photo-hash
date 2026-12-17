# Changelog

## 1.0.10

- Raise `engines.node` to `>=20.9.0`. The `sharp` 0.35 dependency already required Node 20.9.0, so Node 18 never worked; the field now says so.
- Update sharp to 0.35.6.
- README follows the package standard: default badge style, License and Support sections.

## 1.0.9

- Set the npm `author` field to Vijay Misal (https://github.com/vjymisal0).

## 1.0.6

- Security: bumped `sharp` to 0.35.5 to fix CVE-2026-96889 (GHSA-wq5f-xc86-pv6w) in its bundled librsvg.

## 1.0.5

- Upgraded Sharp to include current security fixes.

## 1.0.4

- Expanded API documentation and documented limitations.

## 1.0.3

- Added CommonJS compatibility without changing the ESM API.

## 1.0.0

- Documented package metadata and release baseline.
