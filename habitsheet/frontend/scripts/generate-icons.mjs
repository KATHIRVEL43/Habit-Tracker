import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const resourcesDir = path.join(rootDir, 'resources');
const publicDir = path.join(rootDir, 'public');

fs.mkdirSync(publicDir, { recursive: true });

async function generate() {
  const iconSvg = fs.readFileSync(path.join(resourcesDir, 'icon.svg'));
  const fgSvg = fs.readFileSync(path.join(resourcesDir, 'icon-foreground.svg'));

  await sharp(iconSvg).resize(1024, 1024).png().toFile(path.join(resourcesDir, 'icon.png'));
  await sharp(iconSvg).resize(1024, 1024).png().toFile(path.join(resourcesDir, 'icon-only.png'));
  await sharp(fgSvg).resize(1024, 1024).png().toFile(path.join(resourcesDir, 'icon-foreground.png'));

  await sharp({
    create: {
      width: 1024,
      height: 1024,
      channels: 4,
      background: '#FAF4F7',
    },
  })
    .png()
    .toFile(path.join(resourcesDir, 'icon-background.png'));

  await sharp(iconSvg).resize(192, 192).png().toFile(path.join(publicDir, 'icon-192.png'));
  await sharp(iconSvg).resize(512, 512).png().toFile(path.join(publicDir, 'icon-512.png'));

  console.log('Generated PNG icons in resources/ and public/ successfully.');
}

generate().catch((err) => {
  console.error('Failed to generate icons:', err);
  process.exit(1);
});
