const { default: pngToIco } = require('png-to-ico');
const fs = require('fs');
const path = require('path');

async function convertIcon() {
  const inputPath = path.join(__dirname, '..', 'icon.png');
  const outputPath = path.join(__dirname, 'build-resources', 'icon.ico');
  
  console.log('Converting PNG to ICO...');
  const buf = await pngToIco(inputPath);
  fs.writeFileSync(outputPath, buf);
  console.log('Icon converted successfully!');
}

convertIcon().catch(err => {
  console.error('Error converting icon:', err);
  process.exit(1);
});
