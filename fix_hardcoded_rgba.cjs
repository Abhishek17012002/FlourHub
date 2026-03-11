const fs = require('fs');
const path = require('path');

const filesToFix = [
    path.join(__dirname, 'src', 'styles', 'dashboard.css'),
    path.join(__dirname, 'src', 'styles', 'products.css'),
    path.join(__dirname, 'src', 'styles', 'landing.css'),
];

filesToFix.forEach(filePath => {
    if (fs.existsSync(filePath)) {
        let content = fs.readFileSync(filePath, 'utf8');

        // This regex targets rgba(255, 255, 255, <opacity>) used as a background
        // where it should really just be var(--card-bg) or a softer adaptive color based on text
        content = content.replace(/background:\s*rgba\(255,\s*255,\s*255,\s*0\.06\);/g, 'background: var(--card-bg);');
        content = content.replace(/background:\s*rgba\(255,\s*255,\s*255,\s*0\.03\);/g, 'background: var(--card-bg);');
        content = content.replace(/border: 1px solid rgba\(255,\s*255,\s*255,\s*0\.06\);/g, 'border: 1px solid var(--border-color);');
        content = content.replace(/border:\s*1px solid rgba\(255,\s*255,\s*255,\s*0\.06\);/g, 'border: 1px solid var(--border-color);');

        fs.writeFileSync(filePath, content, 'utf8');
        console.log(`Replaced hardcoded rgba in: ${filePath}`);
    }
});
