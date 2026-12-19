const cloudinary = require('cloudinary').v2;
const {
  CLOUDINARY_NAME,
  CLOUDINARY_KEY,
  CLOUDINARY_SECRET,
} = require('../config');

cloudinary.config({
  cloud_name: CLOUDINARY_NAME,
  api_key: CLOUDINARY_KEY,
  api_secret: CLOUDINARY_SECRET,
});

const extractPublicIdFromUrl = (imageUrl) => {
  const parts = imageUrl.split('/');
  const publicIdWithExtension = parts[parts.length - 1];
  const publicId = publicIdWithExtension.split('.')[0];
  return publicId;
};

const deleteCloudinaryImage = async (imageUrl) => {
  try {
    if (
      imageUrl ===
      'https://res.cloudinary.com/dziyri2ge/image/upload/v1733291723/qr-logo_mwasoz_rovk45.png'
    ) {
      //   console.log('protected image');
      return 'protected image.';
    }
    // Extract the public ID from the image URL
    const publicId = extractPublicIdFromUrl(imageUrl);

    const result = await cloudinary.uploader.destroy(publicId);

    if (result.result !== 'ok') {
      throw new Error(`Failed to delete image: ${result.result}`);
    }

    // console.log('Image deleted successfully');
  } catch (err) {
    console.error('Error deleting image from Cloudinary:', err);
    throw err;
  }
};

module.exports = {
  deleteCloudinaryImage,
};
