const {
  QRCodeStyling,
} = require('qr-code-styling-node/lib/qr-code-styling.common');
const nodeCanvas = require('canvas');
const Jimp = require('jimp');
const fs = require('fs');

async function generateQrcode(qrstyleData, randomNumber) {
  const qrCodeImage = new QRCodeStyling({
    ...qrstyleData,
    nodeCanvas,
  });

  try {
    const qrBuffer = await qrCodeImage.getRawData('png');
    const qrImage = await Jimp.read(qrBuffer);
    const overlayImage = await Jimp.read('powerby.png');

    // Resize and overlay the image
    overlayImage.resize(550, 550);
    qrImage.composite(overlayImage, 0, 0);

    // Write the final Image
    await qrImage.writeAsync(`${randomNumber}.png`);
  } catch (error) {
    console.error('Error while generating QR code', error);
    throw error;
  }
}

async function generateAndEncodeQrCode(qrstyleData) {
  const randomNumber = Math.floor(Math.random() * 1000000);
  await generateQrcode(qrstyleData, randomNumber);

  const imagePath = `${randomNumber}.png`;
  const imageAsBase64 = `data:image/png;base64,${fs.readFileSync(
    imagePath,
    'base64'
  )}`;

  // if (fs.existsSync(imagePath)) {
  //   fs.unlink(imagePath, (err) => {
  //     if (err) {
  //       console.error('Error while deleting QR code image', err);
  //     }
  //   });
  // }
  return imageAsBase64;
}

module.exports = {
  generateAndEncodeQrCode,
};
