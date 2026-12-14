import { t } from './i18n.mjs';
import path from 'node:path';
import { isMap } from 'node:util/types';
import { encodeImagePath, imageDestinations, rewriteImageDestinations } from './markdown-image-paths.mjs';
export { imageDestinations, rewriteImageDestinations };

export function rebaseImages(content, oldBase, newBase, options = {}) {
  const { platform = process.platform, pathApi = path, rebased = new Map() } = isMap(options) ? { rebased: options } : options;
  const comparePath = value => platform === 'win32' ? value.toLowerCase() : value;
  if (comparePath(pathApi.resolve(oldBase)) === comparePath(pathApi.resolve(newBase))) return content;
  for (const href of imageDestinations(content)) {
    if (!href || /^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('//')) continue;
    let source;
    try { source = decodeURIComponent(href); } catch { throw new Error(t('图片路径包含无效编码，请先检查图片链接。')); }
    const relative = pathApi.relative(newBase, pathApi.resolve(oldBase, source)).split(pathApi.sep).join('/');
    const destination = encodeImagePath(relative);
    if (destination !== href) rebased.set(href, destination);
  }
  return rewriteImageDestinations(content, rebased);
}
