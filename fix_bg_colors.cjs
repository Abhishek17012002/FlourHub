const fs = require('fs');
const path = require('path');

const replacements = [
    // Revert the aggressive card-bg mappings
    { regex: /background:\s*var\(--text-color\);/g, replacement: 'background: var(--card-bg);' },

    // Specifically targeting the `stats-icon` background colors that got messed up in previous refactors
    // E.g. rgba(239, 68, 68, 0.15), rgba(251, 191, 36, 0.1) etc.
    { regex: /background:\s*var\(--border-color\);/g, replacement: 'background: rgba(255, 255, 255, 0.08);' },
    // Only revert in specific contexts like buttons/icons if needed, but the main issue is the `product-card` and `stat-card` backgrounds
    // which got mapped to text-color or border-color aggressively.

    // In products.css and dashboard.css, some backgrounds were changed to var(--border-color) by refactor_opacity.cjs
    // Let's restore those to use a proper alpha on text-color for slight contrast, or just var(--card-bg)
    { regex: /background:\s*var\(--border-color\);\n\s*border-radius:\s*2px;/g, replacement: 'background: rgba(150, 150, 150, 0.2);\n    border-radius: 2px;' }, // Stock bar
];

function processFile(filePath) {
    if (!filePath.endsWith('.css')) return;

    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;

    // Resetting aggressive replacements that turned cards/backgrounds dark gray
    // Wait, the screenshot shows the stats cards and the product card have a dark gray background `#64748b` or similar?
    // No, the screenshot shows the `stat-card` and `product-card` have a solid gray background in Light mode.
    // Let's check what `--card-bg` is set to in index.css.
    // In index.css, `--card-bg` is `#f5f5f5`. But in the screenshot, it looks like `#7a7a7a` or something dark.
    // Ah! The `refactor_opacity.cjs` script replaced `rgba(255, 255, 255, 0.4)` and others with `var(--text-color)`.
    // In Light mode, `--text-color` is `#1a1a1a` (dark gray/black).
    // If a background was set to `var(--text-color)`, it becomes black!

    content = content.replace(/background:\s*var\(--text-color\);/g, 'background: var(--card-bg);');
    content = content.replace(/background:\s*var\(--border-color\);/g, 'background: var(--card-bg);');

    // Fix modal overlay that became solid
    content = content.replace(/background:\s*var\(--card-bg\);\n\s*backdrop-filter:\s*blur\(4px\);/g, 'background: rgba(0, 0, 0, 0.7);\n    backdrop-filter: blur(4px);');

    if (content !== original) {
        fs.writeFileSync(filePath, content, 'utf8');
        console.log(`Reverted bad backgrounds in: ${filePath}`);
    }
}

const stylesDir = path.join(__dirname, 'src', 'styles');
const files = fs.readdirSync(stylesDir);
files.forEach(file => {
    processFile(path.join(stylesDir, file));
});
console.log('Background fix complete.');
