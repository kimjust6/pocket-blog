import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { compile } from '@vue/compiler-dom';
import { transformSync } from 'esbuild';

const require = createRequire(import.meta.url);
const { IMAGE_SIZES } = require('../pb_hooks/pages/utils/constants.js');

const rootDir = process.cwd();
const jsDir = path.join(rootDir, 'pb_public', 'js');

const runtimeSrc = path.join(rootDir, 'node_modules', 'vue', 'dist', 'vue.runtime.global.prod.js');
const runtimeDest = path.join(jsDir, 'vue.runtime.global.prod.js');
fs.copyFileSync(runtimeSrc, runtimeDest);

const templateRegex = /template:\s*`([\s\S]*?)`,/g;

function precompileTemplates(source, filename) {
    let count = 0;
    const output = source.replace(templateRegex, (_match, tpl) => {
        count += 1;
        const { code } = compile(tpl, {
            mode: 'function',
            prefixIdentifiers: true,
            hoistStatic: true,
        });
        return `render: (function () {\n${code}\n})(),`;
    });
    if (count === 0) {
        throw new Error(`Expected Vue templates in ${filename}, found 0`);
    }
    return { output, count };
}

const iconsJson = fs.readFileSync(path.join(rootDir, 'pb_public', 'icons', 'icons.json'), 'utf8');
const globalsBanner = `globalThis.__ICON_DEFS__ = ${iconsJson};\nglobalThis.__IMAGE_SIZES__ = ${JSON.stringify(IMAGE_SIZES)};`;
const apiSrc = fs.readFileSync(path.join(jsDir, 'api.js'), 'utf8');
const composablesSrc = fs.readFileSync(path.join(jsDir, 'composables.js'), 'utf8');
const componentsSrc = precompileTemplates(
    fs.readFileSync(path.join(jsDir, 'components.js'), 'utf8'),
    'components.js'
);
const appSrc = precompileTemplates(
    fs.readFileSync(path.join(jsDir, 'app.js'), 'utf8'),
    'app.js'
);

const combined = [globalsBanner, apiSrc, composablesSrc, componentsSrc.output, appSrc.output].join('\n');
const minified = transformSync(combined, {
    loader: 'js',
    minify: true,
    target: 'es2020',
});

const outPath = path.join(jsDir, 'app.bundle.min.js');
fs.writeFileSync(outPath, minified.code, 'utf8');

const bundleKb = (Buffer.byteLength(minified.code, 'utf8') / 1024).toFixed(1);
const runtimeKb = (fs.statSync(runtimeDest).size / 1024).toFixed(1);
console.log(
    `Built app.bundle.min.js (${bundleKb} KB, ${componentsSrc.count + appSrc.count} pre-compiled templates) + vue.runtime.global.prod.js (${runtimeKb} KB)`
);
