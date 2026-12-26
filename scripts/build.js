import { mkdir, copyFile, cp } from 'node:fs/promises';

const output = new URL('../public/', import.meta.url);
await mkdir(output, { recursive: true });
for (const file of ['index.html', 'admin.html', 'admin.js', 'content.json']) {
  await copyFile(new URL(`../${file}`, import.meta.url), new URL(file, output));
}
await cp(new URL('../images/', import.meta.url), new URL('images/', output), { recursive: true, filter: (source) => !source.endsWith('.gitkeep') });
console.log('Public website files prepared.');
