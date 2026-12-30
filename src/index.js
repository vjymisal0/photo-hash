import { loadImageBuffer } from './loadImage.js';
import { computeDHash, hammingDistance, similarity as similarityOf } from './dhash.js';

export { hammingDistance };

const DEFAULT_HASH_SIZE = 8;

function checkOptions(options) {
  if (options === null || typeof options !== 'object') {
    throw new TypeError('options must be an object');
  }
  const { hashSize } = options;
  if (hashSize === undefined || hashSize === null) return;
  if (typeof hashSize !== 'number') {
    throw new TypeError(`options.hashSize must be a number, got ${typeof hashSize}`);
  }
  if (!Number.isInteger(hashSize) || hashSize < 1) {
    throw new RangeError(`options.hashSize must be a whole number, 1 or more, got ${hashSize}`);
  }
}

function checkThreshold(threshold) {
  if (typeof threshold !== 'number') {
    throw new TypeError(`threshold must be a number, got ${threshold === null ? 'null' : typeof threshold}`);
  }
  if (!(threshold >= 0 && threshold <= 1)) {
    throw new RangeError(`threshold must be between 0 and 1, got ${threshold}`);
  }
}

/**
 * Computes a difference hash (dHash) for an image as a hex string.
 * Same-content images (resized, recompressed, minor edits) produce hashes
 * with a small hamming distance; unrelated images produce large distances.
 * @param {string | Buffer | Uint8Array} input - File path, http(s) URL, or image bytes.
 * @param {{ hashSize?: number }} [options] - Grid size; hash has hashSize^2 bits. Default 8 (64 bits).
 * @returns {Promise<string>}
 */
export async function getImageHash(input, options = {}) {
  checkOptions(options);
  const buffer = await loadImageBuffer(input);
  return computeDHash(buffer, options.hashSize ?? DEFAULT_HASH_SIZE);
}

/**
 * Converts two hashes into a 0-1 similarity score (1 = identical).
 * @param {string} hashA
 * @param {string} hashB
 * @returns {number}
 */
export function similarity(hashA, hashB) {
  return similarityOf(hashA, hashB);
}

/**
 * Hashes and compares two images directly.
 * @param {string | Buffer | Uint8Array} inputA
 * @param {string | Buffer | Uint8Array} inputB
 * @param {{ hashSize?: number }} [options]
 * @returns {Promise<{ hashA: string, hashB: string, hammingDistance: number, similarity: number }>}
 */
export async function compareImages(inputA, inputB, options = {}) {
  const [hashA, hashB] = await Promise.all([getImageHash(inputA, options), getImageHash(inputB, options)]);
  return {
    hashA,
    hashB,
    hammingDistance: hammingDistance(hashA, hashB),
    similarity: similarityOf(hashA, hashB, (options.hashSize ?? DEFAULT_HASH_SIZE) ** 2),
  };
}

/**
 * Determines whether two images are likely the same photo (allowing for
 * resizing, recompression, or minor edits). Not robust to rotation,
 * mirroring, or heavy cropping - see the README.
 * @param {string | Buffer | Uint8Array} inputA
 * @param {string | Buffer | Uint8Array} inputB
 * @param {number} [threshold=0.9] - Minimum similarity (0-1) to count as a duplicate.
 * @param {{ hashSize?: number }} [options]
 * @returns {Promise<boolean>}
 */
export async function isDuplicate(inputA, inputB, threshold = 0.9, options = {}) {
  checkThreshold(threshold);
  const result = await compareImages(inputA, inputB, options);
  return result.similarity >= threshold;
}
