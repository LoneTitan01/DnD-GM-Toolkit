import { pathToFileURL } from 'node:url';

/** True when the module at metaUrl is the script node was started with. */
export function isMain(metaUrl) {
  return process.argv[1] !== undefined && pathToFileURL(process.argv[1]).href === metaUrl;
}
