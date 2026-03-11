const fs = require('fs');
const path = require('path');

const replacements = [
    // This targets instances where background colors or borders were set explicitly to a dark transparent gray/white
    // which makes them look thick and gray on a white background.

    // Instead of `rgba(255, 255, 255, ...)` mapping to `var(--border-color)` or `var(--card-bg)`, 
    // we want to ensure these are pure structural CSS variables without opacity to adapt correctly.
    { regex: /background:\s*var\(--card-bg\);/g, replacement: 'background: var(--card-bg);' },

    // Replace hardcoded grays/whites causing the issue in the screenshot
    { regex: /background:\s*#64748b;/g, replacement: 'background: var(--card-bg);' },
    { regex: /background:\s*rgba\(100,\s*116,\s*139,\s*0\.1\);/g, replacement: 'background: var(--card-bg);' },

    // Search bars and inputs
    { regex: /background:\s*var\(--text-color\);/g, replacement: 'background: var(--card-bg);' }
];

function processFile(filePath) {
    if (!filePath.endsWith('.css')) return;

    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;

    replacements.forEach(({ regex, replacement }) => {
        content = content.replace(regex, replacement);
    });

    if (content !== original) {
        fs.writeFileSync(filePath, content, 'utf8');
        console.log(`Fixed card bg in: ${filePath}`);
    }
}

const stylesDir = path.join(__dirname, 'src', 'styles');
const files = fs.readdirSync(stylesDir);
files.forEach(file => {
    processFile(path.join(stylesDir, file));
});
console.log('Gray card fix complete.');
