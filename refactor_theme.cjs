const fs = require('fs');
const path = require('path');

const replacements = [
    // Dashboard Variables
    { regex: /var\(--bg-alt\)/g, replacement: 'var(--bg-color)' },
    { regex: /var\(--bg-card\)/g, replacement: 'var(--card-bg)' },
    { regex: /var\(--bg-sidebar\)/g, replacement: 'var(--nav-bg)' },
    { regex: /var\(--text-primary\)/g, replacement: 'var(--text-color)' },
    { regex: /var\(--text-secondary\)/g, replacement: 'var(--text-color)' },
    { regex: /var\(--text-muted\)/g, replacement: 'var(--text-color)' },

    // Landing Variables
    { regex: /var\(--landing-bg\)/g, replacement: 'var(--bg-color)' },
    { regex: /var\(--landing-surface\)/g, replacement: 'var(--card-bg)' },
    { regex: /var\(--landing-border\)/g, replacement: 'var(--border-color)' },
    { regex: /var\(--landing-text-main\)/g, replacement: 'var(--text-color)' },
    { regex: /var\(--landing-text-muted\)/g, replacement: 'var(--text-color)' },
    { regex: /var\(--landing-text-dark\)/g, replacement: 'var(--bg-color)' },

    // Auth & Misc Hardcoded Colors -> BG
    { regex: /background:\s*#060c1f;?/g, replacement: 'background: var(--bg-color);' },
    { regex: /background-color:\s*#14161a;?/g, replacement: 'background-color: var(--bg-color);' },
    { regex: /background:\s*#000000;?/g, replacement: 'background: var(--bg-color);' },
    { regex: /background:\s*#ffffff;?/g, replacement: 'background: var(--bg-color);' },
    { regex: /background-color:\s*#ffffff;?/g, replacement: 'background-color: var(--bg-color);' },
    { regex: /background:\s*rgba\(15,\s*23,\s*42,\s*0\.7\);?/g, replacement: 'background: var(--card-bg);' },
    { regex: /background:\s*rgba\(15,\s*23,\s*42,\s*0\.8\);?/g, replacement: 'background: var(--card-bg);' },
    { regex: /background:\s*rgba\(15,\s*23,\s*42,\s*0\.6\);?/g, replacement: 'background: var(--card-bg);' },
    { regex: /background:\s*rgba\(10,\s*16,\s*30,\s*0\.95\);?/g, replacement: 'background: var(--nav-bg);' },
    { regex: /background:\s*rgba\(20,\s*22,\s*26,\s*0\.85\);?/g, replacement: 'background: var(--nav-bg);' },
    { regex: /background:\s*rgba\(13,\s*22,\s*50,\s*0\.85\);?/g, replacement: 'background: var(--card-bg);' },

    // Auth & Misc Hardcoded Colors -> Text
    { regex: /color:\s*#f0f6ff;?/g, replacement: 'color: var(--text-color);' },
    { regex: /color:\s*#4a6080;?/g, replacement: 'color: var(--text-color);' },
    { regex: /color:\s*#5577a0;?/g, replacement: 'color: var(--text-color);' },
    { regex: /color:\s*#e8f0ff;?/g, replacement: 'color: var(--text-color);' },
    { regex: /color:\s*#fff;?/g, replacement: 'color: var(--text-color);' },
    { regex: /color:\s*white;?/g, replacement: 'color: var(--text-color);' },
    { regex: /color:\s*#000;?/g, replacement: 'color: var(--text-color);' },
    { regex: /color:\s*black;?/g, replacement: 'color: var(--text-color);' },
    { regex: /color:\s*#111827;?/g, replacement: 'color: var(--text-color);' },
    { regex: /color:\s*#f3f4f6;?/g, replacement: 'color: var(--text-color);' },
    { regex: /color:\s*#9ca3af;?/g, replacement: 'color: var(--text-color);' },


    // Specific borders
    { regex: /border-color:\s*rgba\(255,\s*255,\s*255,\s*0\.06\);?/g, replacement: 'border-color: var(--border-color);' },
    { regex: /border-color:\s*rgba\(255,\s*255,\s*255,\s*0\.07\);?/g, replacement: 'border-color: var(--border-color);' }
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
console.log('CSS Bulk Refactor complete.');
