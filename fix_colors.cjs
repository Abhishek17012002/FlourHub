const fs = require('fs');
const path = require('path');

const replacements = [
    { regex: /#e2e8f0/g, replacement: 'var(--text-primary)' },
    { regex: /#94a3b8/g, replacement: 'var(--text-secondary)' },
    { regex: /#475569/g, replacement: 'var(--text-muted)' },
    { regex: /#334155/g, replacement: 'var(--text-muted)' }
];

const contextualReplacements = [
    { regex: /color:\s*'#f8fafc'/g, replacement: "color: 'var(--text-primary)'" },
    { regex: /color:\s*"#f8fafc"/g, replacement: 'color: "var(--text-primary)"' },
    { regex: /color:\s*#f8fafc/g, replacement: 'color: var(--text-primary)' },
    { regex: /background:\s*'#f8fafc'/g, replacement: "background: 'var(--bg-color)'" },
    { regex: /background:\s*"#f8fafc"/g, replacement: 'background: "var(--bg-color)"' },
    { regex: /background:\s*#f8fafc/g, replacement: 'background: var(--bg-color)' },
    { regex: /#f8fafc/g, replacement: 'var(--text-primary)' }
];

function processFile(filePath) {
    if (filePath.endsWith('.svg') || filePath.includes('node_modules')) return;
    if (filePath.endsWith('index.css') || filePath.endsWith('fix_colors.cjs')) return;

    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;

    replacements.forEach(({ regex, replacement }) => {
        content = content.replace(regex, replacement);
    });

    contextualReplacements.forEach(({ regex, replacement }) => {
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
console.log('Cleanup complete.');
