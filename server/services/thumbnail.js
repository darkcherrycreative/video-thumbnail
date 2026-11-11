'use strict';

const { createHash } = require('node:crypto');
const dns = require('node:dns').promises;
const fs = require('node:fs');
const https = require('node:https');
const os = require('node:os');
const path = require('node:path');
const { pipeline } = require('node:stream/promises');
const { Transform } = require('node:stream');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { isIP } = require('node:net');

const execFileAsync = promisify(execFile);
const FILE_UID = 'plugin::upload.file';
const MAX_SOURCE_SIZE = 5 * 1024 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 30_000;

const isPublicAddress = (address) => {
  if (isIP(address) === 4) {
    const octets = address.split('.').map(Number);
    const [first, second] = octets;
    return !(
      first === 0 ||
      first === 10 ||
      first === 127 ||
      first >= 224 ||
      (first === 169 && second === 254) ||
      (first === 172 && second >= 16 && second <= 31) ||
      (first === 192 && second === 168) ||
      (first === 100 && second >= 64 && second <= 127)
    );
  }

  if (isIP(address) === 6) {
    const firstHextet = Number.parseInt(address.split(':')[0] || '0', 16);
    return firstHextet >= 0x2000 && firstHextet <= 0x3fff;
  }

  return false;
};

const getPublicAddress = async (hostname) => {
  const addresses = await dns.lookup(hostname, { all: true, verbatim: true });
  if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) {
    throw new Error('The video source must resolve only to public IP addresses.');
  }

  return addresses[0];
};

const downloadRemoteVideo = async (url, destination) => {
  const source = new URL(url);
  if (source.protocol !== 'https:' || source.username || source.password) {
    throw new Error('Remote video sources must use HTTPS and cannot contain credentials.');
  }

  const address = await getPublicAddress(source.hostname);

  await new Promise((resolve, reject) => {
    const request = https.get(
      source,
      {
        lookup(hostname, options, callback) {
          if (options.all) {
            callback(null, [{ address: address.address, family: address.family }]);
            return;
          }
          callback(null, address.address, address.family);
        },
      },
      (response) => {
        if (response.statusCode !== 200) {
          response.resume();
          reject(new Error(`The video source returned HTTP ${response.statusCode}.`));
          return;
        }

        let received = 0;
        const sizeGuard = new Transform({
          transform(chunk, encoding, callback) {
            received += chunk.length;
            callback(
              received > MAX_SOURCE_SIZE
                ? new Error('The remote video exceeds the 5 GB source limit.')
                : null,
              chunk
            );
          },
        });

        pipeline(response, sizeGuard, fs.createWriteStream(destination)).then(resolve, reject);
      }
    );

    request.setTimeout(REQUEST_TIMEOUT_MS, () => {
      request.destroy(new Error('Timed out while downloading the video source.'));
    });
    request.once('error', reject);
  });
};

module.exports = ({ strapi }) => {
  const activeGenerations = new Map();

  const resolveSource = async (file, destination) => {
    if (file.provider === 'local') {
      const source = path.resolve(
        strapi.dirs.static.public,
        'uploads',
        `${file.hash}${file.ext || ''}`
      );
      const uploadsDirectory = path.resolve(strapi.dirs.static.public, 'uploads');
      if (!source.startsWith(`${uploadsDirectory}${path.sep}`)) {
        throw new Error('The video file has an invalid storage path.');
      }

      await fs.promises.access(source, fs.constants.R_OK);
      return source;
    }

    const signedFile = await strapi.plugin('upload').service('file').signFileUrls(file);
    await downloadRemoteVideo(signedFile.url, destination);
    return destination;
  };

  const generate = async (id) => {
    const key = String(id);
    if (activeGenerations.has(key)) {
      return activeGenerations.get(key);
    }

    const generation = (async () => {
      const file = await strapi.db.query(FILE_UID).findOne({ where: { id } });
      if (!file) {
        throw new Error(`Video file ${id} was not found.`);
      }
      if (!file.mime?.startsWith('video/')) {
        throw new Error(`File ${id} is not a video.`);
      }

      const workingDirectory = await fs.promises.mkdtemp(
        path.join(os.tmpdir(), 'strapi-video-thumbnail-')
      );
      const sourcePath = path.join(workingDirectory, 'source-video');
      const thumbnailPath = path.join(workingDirectory, 'thumbnail.jpg');

      try {
        const inputPath = await resolveSource(file, sourcePath);
        const ffmpegPath = process.env.FFMPEG_PATH || 'ffmpeg';

        await execFileAsync(
          ffmpegPath,
          [
            '-hide_banner',
            '-loglevel',
            'error',
            '-ss',
            '1',
            '-i',
            inputPath,
            '-frames:v',
            '1',
            '-vf',
            'scale=640:-2:force_original_aspect_ratio=decrease',
            '-y',
            thumbnailPath,
          ],
          {
            timeout: REQUEST_TIMEOUT_MS,
            windowsHide: true,
            maxBuffer: 1024 * 1024,
          }
        );

        const thumbnail = {
          name: `${file.name}-thumbnail.jpg`,
          hash: createHash('sha256').update(key).digest('hex'),
          ext: '.jpg',
          mime: 'image/jpeg',
          size: (await fs.promises.stat(thumbnailPath)).size / 1024,
          getStream: () => fs.createReadStream(thumbnailPath),
        };
        await strapi.plugin('upload').service('provider').upload(thumbnail);

        const updated = await strapi.db.query(FILE_UID).update({
          where: { id: file.id },
          data: { thumbnail: thumbnail.url },
        });

        return updated;
      } finally {
        await fs.promises.rm(workingDirectory, { recursive: true, force: true });
      }
    })();

    activeGenerations.set(key, generation);
    try {
      return await generation;
    } finally {
      activeGenerations.delete(key);
    }
  };

  return { generate };
};
