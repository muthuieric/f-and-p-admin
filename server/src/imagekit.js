import ImageKit from 'imagekit';
import { ApiError } from './lib/errors.js';

let client;

export async function uploadSignature(file, trackingNumber) {
  if (!process.env.IMAGEKIT_PRIVATE_KEY) throw new ApiError(503, 'UPLOADS_NOT_CONFIGURED', 'Signature uploads are not available right now.');
  client ??= new ImageKit({
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
    urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT,
  });
  try {
    const { url } = await client.upload({ file, fileName: `${trackingNumber}-signature.png`, folder: '/signatures' });
    return url;
  } catch (cause) {
    throw Object.assign(new ApiError(502, 'UPLOAD_FAILED', 'The signature could not be uploaded. Please try again.'), { cause });
  }
}
