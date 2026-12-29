import ImageKit from 'imagekit';
import { ApiError } from './lib/errors.js';

let client;
const HOUR = 3_600_000;

const endpoint = () => process.env.IMAGEKIT_URL_ENDPOINT?.replace(/\/+$/, '');
const imagekit = () =>
  (client ??= new ImageKit({
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
    urlEndpoint: endpoint(),
  }));

async function upload(file, name, folder, what) {
  if (!process.env.IMAGEKIT_PRIVATE_KEY || !endpoint()) throw new ApiError(503, 'UPLOADS_NOT_CONFIGURED', `${what} uploads are not available right now.`);
  try {
    // Private: the bare link opens nothing, only a signed one does
    const { filePath } = await imagekit().upload({ file, fileName: name, folder, isPrivateFile: true, useUniqueFileName: true });
    return `${endpoint()}${filePath}`;
  } catch (cause) {
    throw Object.assign(new ApiError(502, 'UPLOAD_FAILED', `The ${what.toLowerCase()} could not be uploaded. Please try again.`), { cause });
  }
}

export const uploadSignature = (file, trackingNumber) => upload(file, `${trackingNumber}-signature.png`, '/signatures', 'Signature');
export const uploadPhoto = (file, trackingNumber) => upload(file, `${trackingNumber}-photo.jpg`, '/delivery-photos', 'Photo');

/**
 * Turns a stored link into one that works for one to two hours. It stays the
 * same within the hour, so browsers can still reuse an unchanged answer.
 */
export function signLink(url, now = Date.now()) {
  if (!process.env.IMAGEKIT_PRIVATE_KEY || !endpoint() || !url.startsWith(`${endpoint()}/`)) return url;
  const until = (Math.floor(now / HOUR) + 2) * HOUR;
  // The library adds this to its own clock, in whole seconds
  return imagekit().url({ src: url.split('?')[0], signed: true, expireSeconds: until / 1000 - Math.floor(now / 1000) });
}

const PROOF = new Set(['signatureUrl', 'photoUrl']);
/** Used for every JSON answer, so no route can forget it. */
export const signProofLinks = (key, value) => (PROOF.has(key) && typeof value === 'string' ? signLink(value) : value);
