import { readdir, writeFile } from 'node:fs/promises';
import { basename, extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectAssetsDirectory = fileURLToPath(new URL('../src/assets/projects/', import.meta.url));
const manifestPath = fileURLToPath(new URL('../src/app/projects/project-images.generated.ts', import.meta.url));
const supportedExtensions = new Set(['.avif', '.gif', '.jpeg', '.jpg', '.png', '.webp']);

async function findProjectImages(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nestedImages = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = join(directory, entry.name);
      if (entry.isDirectory()) {
        return findProjectImages(entryPath);
      }

      return entry.isFile() && supportedExtensions.has(extname(entry.name).toLowerCase())
        ? [entryPath]
        : [];
    }),
  );

  return nestedImages.flat();
}

function createLabel(filename) {
  const name = basename(filename, extname(filename))
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();

  return name.charAt(0).toUpperCase() + name.slice(1);
}

const imageFiles = await findProjectImages(projectAssetsDirectory);
const images = imageFiles
  .map((imageFile) => {
    const relativePath = relative(projectAssetsDirectory, imageFile)
      .split(sep)
      .map(encodeURIComponent)
      .join('/');

    return {
      path: `assets/projects/${relativePath}`,
      label: createLabel(imageFile),
    };
  })
  .sort((first, second) => (first.path < second.path ? -1 : first.path > second.path ? 1 : 0));

const manifest = [
  'export const PROJECT_IMAGES = [',
  ...images.map(({ path, label }) => `  { path: ${JSON.stringify(path)}, label: ${JSON.stringify(label)} },`),
  '] as const;',
  '',
].join('\n');

await writeFile(manifestPath, manifest, 'utf8');
console.log(`Generated project image list (${images.length} images).`);
