const fs = require('fs');
const path = require('path');

const replacements = [
    // Dashboard Variables
    { regex: /rgba\(255,\s*255,\s*255,\s*0\.03\)/g, replacement: 'var(--card-bg)' },
    { regex: /rgba\(255,\s*255,\s*255,\s*0\.2\)/g, replacement: 'var(--text-color)' },
    { regex: /rgba\(255,\s*255,\s*255,\s*0\.35\)/g, replacement: 'var(--text-color)' },
    { regex: /rgba\(255,\s*255,\s*255,\s*0\.4\)/g, replacement: 'var(--text-color)' },
    { regex: /rgba\(255,\s*255,\s*255,\s*0\.45\)/g, replacement: 'var(--text-color)' },
    { regex: /rgba\(255,\s*255,\s*255,\s*0\.5\)/g, replacement: 'var(--text-color)' },
    { regex: /rgba\(255,\s*255,\s*255,\s*0\.55\)/g, replacement: 'var(--text-color)' },
    { regex: /rgba\(255,\s*255,\s*255,\s*0\.6\)/g, replacement: 'var(--text-color)' },
    { regex: /rgba\(255,\s*255,\s*255,\s*0\.7\)/g, replacement: 'var(--text-color)' },

    // Auth & Misc Hardcoded Colors -> BG
    { regex: /rgba\(0,\s*0,\s*0,\s*0\.2\)/g, replacement: 'var(--border-color)' },
    { regex: /rgba\(0,\s*0,\s*0,\s*0\.3\)/g, replacement: 'var(--border-color)' },

    // Borders
    { regex: /rgba\(255,\s*255,\s*255,\s*0\.08\)/g, replacement: 'var(--border-color)' },
    { regex: /rgba\(255,\s*255,\s*255,\s*0\.1\)/g, replacement: 'var(--border-color)' },
    { regex: /rgba\(255,\s*255,\s*255,\s*0\.15\)/g, replacement: 'var(--border-color)' },
    { regex: /rgba\(255,\s*255,\s*255,\s*0\.05\)/g, replacement: 'var(--card-bg)' }
];

function processFile(filePath) {
    if (filePath.endsWith('.svg') || filePath.includes('node_modules')) return;
    if (filePath.endsWith('index.css')) return;

    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;

    replacements.forEach(({ regex, replacement }) => {
        content = content.replace(regex, replacement);
    });

    if (content !== original) {
        fs.writeFileSync(filePath, content, 'utf8');
        console.log(`Updated: ${filePath}`);
    }
}

function walkDir(dir) {
    const files = fs.readdirSync(dir);
    files.forEach(file => {
        const filePath = path.join(dir, file);
        if (fs.statSync(filePath).isDirectory()) {
            if (file !== 'node_modules' && file !== '.git' && file !== 'dist') {
                walkDir(filePath);
            }
        } else {
            if (file.endsWith('.jsx') || file.endsWith('.css') || file.endsWith('.js')) {
                processFile(filePath);
            }
        }
    });
}

const srcDir = path.join(__dirname, 'src');
walkDir(srcDir);
console.log('Opacity Bulk Refactor complete.');
