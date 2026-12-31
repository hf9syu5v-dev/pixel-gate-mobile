import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const androidResXmlDir = path.join(root, 'android', 'app', 'src', 'main', 'res', 'xml');
const manifestPath = path.join(root, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
const srcNetworkConfig = path.join(root, 'android-patches', 'network_security_config.xml');

if (!fs.existsSync(manifestPath)) {
  console.error('Missing android/app/src/main/AndroidManifest.xml. Run "npx cap add android" first.');
  process.exit(1);
}

fs.mkdirSync(androidResXmlDir, { recursive: true });
fs.copyFileSync(srcNetworkConfig, path.join(androidResXmlDir, 'network_security_config.xml'));

let manifest = fs.readFileSync(manifestPath, 'utf8');

if (!manifest.includes('android:networkSecurityConfig')) {
  manifest = manifest.replace(
    '<application',
    '<application\n        android:networkSecurityConfig="@xml/network_security_config"\n        android:usesCleartextTraffic="true"'
  );
}

const queriesBlock = `
    <queries>
        <package android:name="io.nekohasekai.sfa" />
        <intent>
            <action android:name="android.intent.action.VIEW" />
            <data android:scheme="sing-box" />
        </intent>
    </queries>`;

if (!manifest.includes('io.nekohasekai.sfa')) {
  manifest = manifest.replace('</manifest>', `${queriesBlock}\n</manifest>`);
}

fs.writeFileSync(manifestPath, manifest, 'utf8');
console.log('Applied Pixel Gate Android network_security_config.xml and sing-box <queries> intent filter.');
