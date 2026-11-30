import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const versionName = (process.env.APP_VERSION || pkg.version || '1.0.0').replace(/^v/i, '');

function toVersionCode(semver) {
  const [maj = 1, min = 0, pat = 0] = semver
    .split('-')[0]
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  return maj * 10000 + min * 100 + pat;
}

const versionCode = toVersionCode(versionName);
const buildGradlePath = path.join(rootDir, 'android', 'app', 'build.gradle');

if (!fs.existsSync(buildGradlePath)) {
  console.error('android/app/build.gradle not found. Run `npx cap add android` first.');
  process.exit(1);
}

let gradle = fs.readFileSync(buildGradlePath, 'utf8');

gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
gradle = gradle.replace(/versionName\s+"[^"]+"/, `versionName "${versionName}"`);

// Inject signingConfig inside buildTypes -> release BEFORE adding signingConfigs block
if (!gradle.includes('signingConfig signingConfigs.release')) {
  gradle = gradle.replace(
    /(buildTypes\s*\{\s*release\s*\{)/,
    `$1\n            signingConfig signingConfigs.release`
  );
}

if (!gradle.includes('signingConfigs')) {
  const signingBlock = `
    signingConfigs {
        release {
            def ksPath = System.getenv("ANDROID_KEYSTORE_PATH")
            if (ksPath != null && !ksPath.isEmpty()) {
                storeFile file(ksPath)
                storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias System.getenv("ANDROID_KEY_ALIAS")
                keyPassword System.getenv("ANDROID_KEY_PASSWORD")
            }
        }
    }
`;
  gradle = gradle.replace('buildTypes {', `${signingBlock}\n    buildTypes {`);
}

fs.writeFileSync(buildGradlePath, gradle, 'utf8');
console.log(`Configured Android build.gradle: versionName=${versionName}, versionCode=${versionCode}`);
