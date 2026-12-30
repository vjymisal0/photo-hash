'use strict';
let modulePromise;
const load = () => (modulePromise ??= import('./index.js'));
const HEX_PATTERN = /^[0-9a-f]+$/i;

// Keep these helpers the same as in dhash.js: they are synchronous, so they cannot wait for the ESM module.
function hammingDistance(hashA, hashB) {
  if (typeof hashA !== 'string' || typeof hashB !== 'string') throw new TypeError('Hashes must be hex strings');
  if (hashA.length !== hashB.length) throw new Error('Hashes must be the same length to compare');
  if (!HEX_PATTERN.test(hashA) || !HEX_PATTERN.test(hashB)) throw new Error('Hashes must be hex strings');
  let distance = 0;
  for (let i = 0; i < hashA.length; i++) {
    let xor = parseInt(hashA[i], 16) ^ parseInt(hashB[i], 16);
    while (xor) { distance += xor & 1; xor >>= 1; }
  }
  return distance;
}
function countBits(hash) {
  const bits = hash.length * 4;
  const square = Math.floor(Math.sqrt(bits)) ** 2;
  return Math.ceil(square / 4) === hash.length ? square : bits;
}
function similarity(hashA, hashB) { return 1 - hammingDistance(hashA, hashB) / countBits(hashA); }
exports.hammingDistance = hammingDistance;
exports.similarity = similarity;
exports.getImageHash = (...args) => load().then((module) => module.getImageHash(...args));
exports.compareImages = (...args) => load().then((module) => module.compareImages(...args));
exports.isDuplicate = (...args) => load().then((module) => module.isDuplicate(...args));
