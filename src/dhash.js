import sharp from 'sharp';

const HEX_DIGITS = '0123456789abcdef';
const HEX_PATTERN = /^[0-9a-f]+$/i;

/**
 * Computes a difference hash (dHash) for an image: shrinks it to a tiny
 * grayscale grid and encodes whether each pixel is brighter than its
 * right-hand neighbor as a bit. Robust to resizing, recompression, and
 * minor color/brightness shifts - not to cropping or rotation.
 * @param {Buffer} imageBuffer
 * @param {number} hashSize - Grid is (hashSize+1) x hashSize; hash has hashSize^2 bits. Default 8 (64 bits).
 * @returns {Promise<string>} Hex-encoded hash.
 */
export async function computeDHash(imageBuffer, hashSize = 8) {
  const width = hashSize + 1;
  const height = hashSize;

  const { data } = await sharp(imageBuffer)
    .greyscale()
    .resize(width, height, { fit: 'fill' })
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Digits are joined in chunks, so a large hashSize does not fill the heap with single characters.
  const totalBits = hashSize ** 2;
  let hex = '';
  let digits = [];
  let digit = 0;
  for (let i = 0; i < totalBits; i++) {
    const at = Math.floor(i / hashSize) * width + (i % hashSize);
    if (data[at] > data[at + 1]) digit |= 8 >> (i % 4);
    if (i % 4 === 3 || i === totalBits - 1) {
      digits.push(HEX_DIGITS[digit]);
      digit = 0;
    }
    if (digits.length === 4096) {
      hex += digits.join('');
      digits = [];
    }
  }
  return hex + digits.join('');
}

/**
 * Number of bits in a hash. An odd hashSize leaves the last hex digit padded with
 * zeros (25 bits in 7 digits), and those zeros are not part of the hash.
 * @param {string} hash
 * @returns {number}
 */
function countBits(hash) {
  const bits = hash.length * 4;
  const square = Math.floor(Math.sqrt(bits)) ** 2;
  return Math.ceil(square / 4) === hash.length ? square : bits;
}

/**
 * Counts the number of differing bits between two same-length hex hashes.
 * @param {string} hashA
 * @param {string} hashB
 * @returns {number}
 */
export function hammingDistance(hashA, hashB) {
  if (typeof hashA !== 'string' || typeof hashB !== 'string') {
    throw new TypeError('Hashes must be hex strings');
  }
  if (hashA.length !== hashB.length) {
    throw new Error('Hashes must be the same length to compare');
  }
  if (!HEX_PATTERN.test(hashA) || !HEX_PATTERN.test(hashB)) {
    throw new Error('Hashes must be hex strings');
  }

  let distance = 0;
  for (let i = 0; i < hashA.length; i++) {
    let xor = parseInt(hashA[i], 16) ^ parseInt(hashB[i], 16);
    while (xor) {
      distance += xor & 1;
      xor >>= 1;
    }
  }
  return distance;
}

/**
 * Converts a hamming distance between two hashes into a 0-1 similarity
 * score, where 1 means identical hashes.
 * @param {string} hashA
 * @param {string} hashB
 * @param {number} [totalBits] - Bits in each hash. Worked out from the length when left out.
 * @returns {number}
 */
export function similarity(hashA, hashB, totalBits) {
  const distance = hammingDistance(hashA, hashB);
  totalBits ??= countBits(hashA);
  return 1 - distance / totalBits;
}
