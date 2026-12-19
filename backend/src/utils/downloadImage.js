const fs = require('fs');
const https = require('https');

const downloadImage = (url, destPath) =>
  new Promise((resolve, reject) => {
    const file = fs.createWriteStream(destPath);
    https
      .get(url, (response) => {
        response.pipe(file);
        file.on('finish', () => {
          file.close(() => {
            resolve(); // Resolve the promise when the download is complete
          });
        });
      })
      .on('error', (err) => {
        fs.unlink(destPath, () => {
          reject(err); // Reject the promise if an error occurs
        });
      });
  });

module.exports = downloadImage;
