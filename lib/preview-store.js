import { readFile, rename, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { sampleContent, validateContent } from './content.js';

const file = new URL('../.preview-content.json', import.meta.url);
let initialState;
let writes = Promise.resolve();

// Only the local, unconfigured preview calls this module. Existing files are never reset.
export async function readPreviewState() {
  try {
    const state = JSON.parse(await readFile(file, 'utf8'));
    if (!Number.isInteger(state.revision) || validateContent(state.content)) throw new Error('Invalid local preview content');
    return state;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    initialState ||= sampleContent().then((content) => ({ content, revision: 0 }));
    return initialState;
  }
}

export async function savePreviewState(content, revision) {
  const save = writes.then(async () => {
    const current = await readPreviewState();
    if (current.revision !== revision) return null;
    const next = { content, revision: revision + 1 };
    const temporary = new URL(`../.preview-content-${randomUUID()}.tmp`, import.meta.url);
    await writeFile(temporary, JSON.stringify(next, null, 2), { flag: 'wx', mode: 0o600 });
    await rename(temporary, file);
    return next.revision;
  });
  writes = save.catch(() => {});
  return save;
}
