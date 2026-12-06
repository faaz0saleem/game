/**
 * Resolves manifest-relative clip paths to built asset URLs. Vite emits each
 * MP3 with a content hash under the relative base, so the same build plays at
 * the app root, in a subdirectory or as the single-file portal build (where
 * clips are inlined). Replacing a take changes its hash, which also changes
 * the service worker's cache version — players get the new take.
 */
import { MANIFEST_PATH } from './manifest';

const BUILT = import.meta.glob('../../voice-addon/clips/*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** Join a manifest-relative path onto the manifest's folder, resolving ./ and ../ */
export function resolveRelative(manifestPath: string, file: string): string {
  const parts = manifestPath.split('/').slice(0, -1);
  for (const seg of file.split('/')) {
    if (seg === '.' || seg === '') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  return parts.join('/');
}

const BY_PATH = new Map(Object.entries(BUILT).map(([k, url]) => [k.replace(/^(\.\.\/)+/, ''), url]));

export function clipUrl(file: string): string | null {
  return BY_PATH.get(resolveRelative(MANIFEST_PATH, file)) ?? null;
}
