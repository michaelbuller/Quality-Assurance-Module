const fs = require('fs');
const path = require('path');

const uiComponentsDir = path.join(__dirname, 'components', 'ui');

// Read all files in the UI components directory
fs.readdir(uiComponentsDir, (err, files) => {
  if (err) {
    console.error('Error reading directory:', err);
    return;
  }

  // Process each file
  files.forEach(file => {
    if (file.endsWith('.tsx') || file.endsWith('.ts')) {
      const filePath = path.join(uiComponentsDir, file);
      
      // Read file content
      fs.readFile(filePath, 'utf8', (err, data) => {
        if (err) {
          console.error(`Error reading file ${file}:`, err);
          return;
        }

        // Replace versioned imports with standard imports
        let updatedContent = data;
        
        // Fix common versioned imports
        updatedContent = updatedContent.replace(/from ["']([^"'@]+)@[\d\.]+["']/g, 'from "$1"');
        updatedContent = updatedContent.replace(/from ["'](@[^"']+)@[\d\.]+["']/g, 'from "$1"');
        
        // Write updated content back to file
        fs.writeFile(filePath, updatedContent, 'utf8', err => {
          if (err) {
            console.error(`Error writing file ${file}:`, err);
            return;
          }
          console.log(`Fixed imports in ${file}`);
        });
      });
    }
  });
});
