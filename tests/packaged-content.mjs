// Exercise dynamic imports from the actual packaged app, independent of the source tree.
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { access } from 'node:fs/promises';

const root = path.resolve(process.argv[2]);
const load = async name => {
  const file = path.join(root, 'src', name + '.mjs');
  await assert.doesNotReject(access(file), `Missing runtime module in ${root}: ${name}`);
  return import(pathToFileURL(file).href);
};

const { imageExtension } = await load('image-assets');
const { prepareShareBundle } = await load('share-bundle');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl18YoAAAAASUVORK5CYII=', 'base64');
assert.equal(imageExtension(png), '.png');
const plan = await prepareShareBundle({ type: 'markdown', suggestedName: '同步.md', content: '# Hello' });
assert.deepEqual(plan.entries, [{ name: '同步.md', content: '# Hello' }]);
console.log('Packaged image and sharing modules passed.');
