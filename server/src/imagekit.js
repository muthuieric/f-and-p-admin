import ImageKit from 'imagekit';
import { ApiError } from './lib/errors.js';

let client;

async function upload(file, name, folder, what) {
  if (!process.env.IMAGEKIT_PRIVATE_KEY) throw new ApiError(503, 'UPLOADS_NOT_CONFIGURED', `${what} uploads are not available right now.`);
  client ??= new ImageKit({
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
    urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT,
  });
  try {
    const { url } = await client.upload({ file, fileName: name, folder });
    return url;
  } catch (cause) {
    throw Object.assign(new ApiError(502, 'UPLOAD_FAILED', `The ${what.toLowerCase()} could not be uploaded. Please try again.`), { cause });
  }
}

export const uploadSignature = (file, trackingNumber) => upload(file, `${trackingNumber}-signature.png`, '/signatures', 'Signature');
export const uploadPhoto = (file, trackingNumber) => upload(file, `${trackingNumber}-photo.jpg`, '/delivery-photos', 'Photo');
