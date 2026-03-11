const fs = require('fs');
const path = require('path');

const corrections = [
    { regex: /color:\s*'var\(--bg-color\)'/g, replacement: "color: 'var(--text-primary)'" },
    { regex: /color:\s*"var\(--bg-color\)"/g, replacement: 'color: "var(--text-primary)"' },
    { regex: /color:\s*var\(--bg-color\)/g, replacement: 'color: var(--text-primary)' }
];

function processFile(filePath) {
    if (filePath.endsWith('.svg') || filePath.includes('node_modules')) return;
    if (filePath.endsWith('index.css')) return;

    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;

    corrections.forEach(({ regex, replacement }) => {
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

walkDir(path.join(__dirname, 'src'));
console.log('Corrections complete.');
