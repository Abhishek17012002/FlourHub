const fs = require('fs');
const path = require('path');

const filesToFix = [
    path.join(__dirname, 'src', 'styles', 'dashboard.css'),
    path.join(__dirname, 'src', 'styles', 'products.css'),
    path.join(__dirname, 'src', 'styles', 'landing.css'),
    path.join(__dirname, 'src', 'styles', 'checkout.css'),
    path.join(__dirname, 'src', 'styles', 'auth.css'),
];

filesToFix.forEach(filePath => {
    if (fs.existsSync(filePath)) {
        let content = fs.readFileSync(filePath, 'utf8');

        // This regex targets rgba(255, 255, 255, <opacity>) used as a background
        // where it should really just be var(--card-bg) or a softer adaptive color based on text
        content = content.replace(/background:\s*rgba\(255,\s*255,\s*255,\s*0\.06\);/g, 'background: var(--card-bg);');
        content = content.replace(/background:\s*rgba\(255,\s*255,\s*255,\s*0\.04\);/g, 'background: var(--card-bg);');
        content = content.replace(/background:\s*rgba\(255,\s*255,\s*255,\s*0\.03\);/g, 'background: var(--card-bg);');
        content = content.replace(/background:\s*rgba\(255,\s*255,\s*255,\s*0\.02\);/g, 'background: var(--card-bg);');
        content = content.replace(/background:\s*rgba\(255,\s*255,\s*255,\s*0\.05\);/g, 'background: var(--card-bg);');
        
        content = content.replace(/border: 1px solid rgba\(255,\s*255,\s*255,\s*0\.06\);/g, 'border: 1px solid var(--border-color);');
        content = content.replace(/border:\s*1px solid rgba\(255,\s*255,\s*255,\s*0\.06\);/g, 'border: 1px solid var(--border-color);');
        content = content.replace(/border-color:\s*rgba\(255,\s*255,\s*255,\s*0\.1[0-9]\);/g, 'border-color: var(--border-color);');
        content = content.replace(/border-color:\s*rgba\(255,\s*255,\s*255,\s*0\.2[0-9]\);/g, 'border-color: var(--border-color);');
        content = content.replace(/border-top:\s*1px solid rgba\(255,\s*255,\s*255,\s*0\.0[0-9]\);/g, 'border-top: 1px solid var(--border-color);');
        content = content.replace(/border-bottom:\s*1px solid rgba\(255,\s*255,\s*255,\s*0\.0[0-9]\);/g, 'border-bottom: 1px solid var(--border-color);');
        content = content.replace(/border:\s*1px solid rgba\(255,\s*255,\s*255,\s*0\.[0-9]+\);/g, 'border: 1px solid var(--border-color);');
        content = content.replace(/border:\s*1\.5px solid rgba\(255,\s*255,\s*255,\s*0\.[0-9]+\);/g, 'border: 1.5px solid var(--border-color);');
        
        // Fix text colors specifically
        content = content.replace(/color:\s*rgba\(255,\s*255,\s*255,\s*0\.85\);/g, 'color: var(--text-color);\n    opacity: 0.85;');
        content = content.replace(/color:\s*rgba\(255,\s*255,\s*255,\s*0\.3\);/g, 'color: var(--text-color);\n    opacity: 0.3;');
        content = content.replace(/color:\s*rgba\(255,\s*255,\s*255,\s*0\.22\);/g, 'color: var(--text-color);\n    opacity: 0.4;');
        content = content.replace(/color:\s*rgba\(255,\s*255,\s*255,\s*0\.28\);/g, 'color: var(--text-color);\n    opacity: 0.5;');

        fs.writeFileSync(filePath, content, 'utf8');
        console.log(`Replaced hardcoded rgba in: ${filePath}`);
    }
});
