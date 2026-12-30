# Changelog

## 1.1.0

- Stricter checks: `isDuplicate` now needs a `threshold` from 0 to 1, `hashSize` must be a whole number, 1 or more, and `options` must be an object. A wrong type rejects with a `TypeError` and a number out of range with a `RangeError`. Before, a `null` threshold called every pair a duplicate, and `NaN`, `90` or an options object in its place never found one.
- `similarity` and `hammingDistance` throw when a hash is not a hex string. Before, `similarity('zz', '00')` was 1 and two empty strings gave `NaN`.
- Fixed: `similarity` was too high for an odd `hashSize`, because the zeros that pad the last hex digit counted as matching bits. Exact opposites scored 0.25 with `hashSize: 3` and now score 0. Hashes, and scores for an even `hashSize` such as the default 8, do not change.
- Fixed: a very large `hashSize` could end the process because it ran out of memory.
- README: the package needs Node.js 20.9 or later, not 18. New notes explain flat pictures and EXIF orientation.
- Set the package homepage to https://photo-hash.vijaymisal.tech.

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
