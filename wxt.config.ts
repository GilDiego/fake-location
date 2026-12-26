import { fileURLToPath } from 'node:url';
import { defineConfig } from 'wxt';
import { COUNTRIES } from './src/lib/countries.ts';

export default defineConfig({
  srcDir: 'src',
  webExt: { disabled: true },
  hooks: {
    // One tiny file per country: registered before spoof.js, it tells that script which country to fake.
    'build:publicAssets': (_wxt, files) => {
      for (const { code } of COUNTRIES) {
        files.push({ relativeDest: `c/${code}.js`, contents: `globalThis.__fakeCountry='${code}';` });
        // Bundled images: Windows has no flag emoji.
        const flag = new URL(`./node_modules/country-flag-icons/3x2/${code}.svg`, import.meta.url);
        files.push({ relativeDest: `flags/${code}.svg`, absoluteSrc: fileURLToPath(flag) });
      }
    },
  },
  manifest: {
    name: '__MSG_extName__',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    permissions: ['storage', 'scripting', 'declarativeNetRequestWithHostAccess'],
    host_permissions: ['<all_urls>'],
  },
});
