const express = require('express');
const multer = require('multer');

const router = express.Router();
const { verifyApp } = require('../../middlewares/auth');
const micrositeController = require('../../controllers/v4/micrositeController');

// const storage = multer.memoryStorage();
// Set storage engine
const storage = multer.diskStorage({
  // eslint-disable-next-line no-restricted-syntax
  destination(req, file, cb) {
    // Define where to store the uploaded files
    cb(null, 'uploads/');
  },
  // eslint-disable-next-line no-restricted-syntax
  filename(req, file, cb) {
    // Define how the files should be named
    let extension;
    switch (file.mimetype) {
      case 'image/jpeg':
        extension = 'jpg';
        break;
      case 'audio/mpeg':
        extension = 'mp3';
        break;
      default:
        extension = 'mp4';
        break;
    }
    cb(null, `${Date.now()}.${extension}`);
  },
});

// Initialize Multer
const upload = multer({
  storage,
  // Optionally set limits for the size of the uploaded files
  limits: { fileSize: 100000000 }, // For example, 100MB limit
});

router
  .route('/create/subscribe')
  /**
   * @api {post} /microsite/create/subscribe
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} parentId Microsite parent id (required)
   * @apiParam {String} micrositeId Microsite id (required)
   * @apiParam {String} name Subscriber name (required)
   * @apiParam {String} jobTitle Subscriber job title (required)
   * @apiParam {String} mobileNo Subscriber mobile no. (required)
   * @apiParam {String} email Subscriber email (required)
   * @apiparam {String} walletAddress Subscriber wallet address (required)
   *
   * @apiExample
   *    url: http://localhost:8080/microsite/subscribe
   *
   *    body:
        {
            "parentId": "633d2fca278c85616e1e8684",
            "micrositeId" : "63392f90bfe14f652b4c66b4",
            "name" : "Jane Doe",
            "jobTitle": "Software Engineer",
            "mobileNo" : "0168612793",
            "email" : "jane.doe@example.com",
            "walletAddress" : "https://paypal.com"
        }
   * @apiSuccessExample
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Subscriber created",
   *     "data": Object
   *   }
   */
  .post(micrositeController.createSubscriber);
router.route('/isRedeemLinkValid').post(micrositeController.isRedeemLinkValid);
// Auth user
router.use(verifyApp);

/****************** === Microsite === ****************/

router
  .route('/')
  /**
   *@api {post} /user/microsite/     Create Microsite
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} Authorization Bearer token
   * @apiParam {String} parentId User Id (required)
   * @apiParam {String} name Microstite name (required) (Minimum 3 & Maximum 25)
   * @apiParam {String} bio Microstite bio (required) (Minimum 2 & Maximum 50)
   * @apiParam {String} profilePic Microsite profile picture (required)
   * @apiParam {String} backgroundImg Microsite background image (required)
   * @apiParam {String} gatedAccess Gated Access is true or false (required)
   * @apiParam {String} gatedInfo Microsite Gated information (required)
   *
   * @apiExample
   *    url: {{URL}}/microsite/
   *
   *    body:
        {
            "parentId": "{{userID}}",
            "name" : "Jane Doe",
            "bio": "Software Engineer",
            "profilePic": "https://cloudinary.com",
            "backgroundImg": "https://cloudinary.com",
            "gatedAccess" : false,
            "gatedInfo" : {}
        }
   *
   * @apiSuccessExample {json} Success Response:
   *   HTTP/1.1 200 OK
      {
          "redisCache": true,
          "state": "success",
          "message": "Successfully create microsite",
         "data": Object
      }
   */
  .post(micrositeController.createMicrosite)
  /**
   *@api {put} /user/microsite/     Edit Microsite
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} Authorization Bearer token
   * @apiParam {String} _id Microsite Id (required)
   * @apiParam {String} name Microstite name (required) (Minimum 3 & Maximum 25)
   * @apiParam {String} bio Microstite bio (required) (Minimum 2 & Maximum 50)
   * @apiParam {String} brandImg Microstite brandImg (required)
   * @apiParam {String} username Microstite username (required)
   * @apiParam {String} profilePic Microsite profile picture (required)
   * @apiParam {String} backgroundImg Microsite background image (required)
   * @apiParam {String} gatedAccess Gated Access is true or false (required)
   * @apiParam {String} gatedInfo Microsite Gated information (required)
   *
   * @apiExample
   *    url: {{URL}}/microsite/
   *
   *    body:
        {
            "_id": "{{micrositeID}}",
            "name" : "jane doe",
            "bio": "bio2",
            "brandImg": "https://cloudinary.com",
            "username": "rakib7",
            "profilePic": "https://cloudinary.com",
            "backgroundImg": "https://cloudinary.com",
            "gatedAccess" : false,
            "gatedInfo" : {}
        }
   *
   * @apiSuccessExample {json} Success Response:
   *   HTTP/1.1 200 OK
      {
          "redisCache": true,
          "state": "success",
          "message": "Info updated",
         "data": Object
      }
   */
  .put(micrositeController.updateMicrosite)
  .delete(micrositeController.deleteMicrosite);

router
  .route('/socialSmall')
  /**
   * @api {post} /microsite/socialSmall
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} micrositeId Microsite id (required)
   * @apiParam {String} name Social name (required)
   * @apiParam {String} value Social input value (required)
   * @apiParam {String} url Social default url (required)
   * @apiParam {String} iconName Social icon name (required)
   * @apiparam {String} iconPath Custom social icon cloudinary url
   *
   * @apiExample
   *    url: http://localhost:8080/microsite/socialSmall
   *
   *    body:
        {
          "micrositeId" : "6337d7d385493c838377c676",
          "name": "facebook",
          "value" : "https://facebook.com/janedoe",
          "url": "https://facebook.com",
          "iconName" : "facebook.png",
          "iconPath" : "https://cloudinary.com/"
        }
   * @apiSuccessExample
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Create social small icon",
   *     "data": Object
   *   }
   */
  .post(micrositeController.createSocialSmall)
  /**
   * @api {put} /microsite/socialSmall
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} _id social id (required)
   * @apiParam {String} name Social name (required)
   * @apiParam {String} value Social input value (required)
   * @apiParam {String} url Social default url (required)
   * @apiParam {String} iconName Social icon name (required)
   * @apiparam {String} iconPath Custom social icon cloudinary url
   *
   * @apiExample
   *    url: http://localhost:8080/microsite/socialSmall
   *
   *    body:
        {
          "_id" : "6337d7d385493c838377c676",
          "name": "facebook",
          "value" : "https://facebook.com/janedoe",
          "url": "https://facebook.com",
          "iconName" : "facebook.png",
          "iconPath" : "https://cloudinary.com/"
        }
   * @apiSuccessExample
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Social Small updated",
   *     "data": Object
   *   }
   */
  .put(micrositeController.updateSocialSmall)
  /**
   * @api {delete} /microsite/socialSmall
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} _id social id (required)
   *
   * @apiExample
   *    url: http://localhost:8080/microsite/socialSmall
   *
   *    body:
        {
          "_id" : "6337d7d385493c838377c676",
        }
   * @apiSuccessExample
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Social Small deleted",
   *     "data": Object
   *   }
   */
  .delete(micrositeController.deleteSocialSmall);

router
  .route('/socialLarge')
  /**
   * @api {post} /microsite/create/socialLarge
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} micrositeId Microsite id (required)
   * @apiParam {String} name Social name (required)
   * @apiParam {String} value Social input value (required)
   * @apiParam {String} url Social default url (required)
   * @apiParam {String} iconName Social icon name (required)
   * @apiparam {String} iconPath Custom social icon cloudinary url
   *
   * @apiExample
   *    url: http://localhost:8080/microsite/create/socialLarge
   *
   *    body:
        {
          "micrositeId" : "6337d7d385493c838377c676",
          "name": "facebook",
          "value" : "https://facebook.com/janedoe",
          "url": "https://facebook.com",
          "iconName" : "facebook.png",
          "iconPath" : "https://cloudinary.com/"
        }
   * @apiSuccessExample
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Successfully create social large icon",
   *     "data": Object
   *   }
   */
  .post(micrositeController.createSocialLarge)
  /**
   * @api {put} /microsite/socialLarge
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} _id social id (required)
   * @apiParam {String} name Social name (required)
   * @apiParam {String} value Social input value (required)
   * @apiParam {String} url Social default url (required)
   * @apiParam {String} iconName Social icon name (required)
   * @apiparam {String} iconPath Custom social icon cloudinary url
   *
   * @apiExample
   *    url: http://localhost:8080/microsite/socialLarge
   *
   *    body:
        {
          "_id" : "6337d7d385493c838377c676",
          "name": "facebook",
          "value" : "https://facebook.com/janedoe",
          "url": "https://facebook.com",
          "iconName" : "facebook.png",
          "iconPath" : "https://cloudinary.com/"
        }
   * @apiSuccessExample
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Social Large updated",
   *     "data": Object
   *   }
   */
  .put(micrositeController.updateSocialLarge)
  /**
   * @api {delete} /microsite/socialLarge
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} _id social id (required)
   *
   * @apiExample
   *    url: http://localhost:8080/microsite/socialLarge
   *
   *    body:
        {
          "_id" : "6337d7d385493c838377c676",
        }
   * @apiSuccessExample
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Social Large deleted",
   *     "data": Object
   *   }
   */
  .delete(micrositeController.deleteSocialLarge);

router
  .route('/infobar')
  /**
   * @api {post} /microsite/infobar
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} micrositeId Microsite id (required)
   * @apiParam {String} title Info bar name (required)
   * @apiParam {String} link Info bar link (required)
   * @apiParam {String} description Info bar description (required)
   * @apiParam {String} imageUrl Info bar imageUrl (required)
   *
   * @apiExample
   *    url: http://localhost:8080/microsite/create/infobar
   *
   *    body:
        {
            "micrositeId" : "63392f90bfe14f652b4c66b4",
            "title" : "Linked",
            "link": "https://linkedin.com",
            "description" : "fa",
            "imageUrl" : "https://cloudinary.com/"
        }
   * @apiSuccessExample
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Infobar created",
   *     "data": Object
   *   }
   */
  .post(micrositeController.createInfoBar)
  /**
   * @api {put} /microsite/infobar
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} _id infobar id (required)
   * @apiParam {String} title Info bar name (required)
   * @apiParam {String} link Info bar link (required)
   * @apiParam {String} description Info bar description (required)
   * @apiParam {String} imageUrl Info bar imageUrl (required)
   *
   * @apiExample
   *    url: http://localhost:8080/microsite/infobar
   *
   *    body:
        {
          "_id" : "63392f90bfe14f652b4c66b4",
          "title" : "Linked",
          "link": "https://linkedin.com",
          "description" : "fa",
          "imageUrl" : "https://cloudinary.com/"
        }
   * @apiSuccessExample
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Info bar updated",
   *     "data": Object
   *   }
   */
  .put(micrositeController.updateInfoBar)
  /**
   * @api {delete} /microsite/infobar
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} _id infobar id (required)
   *
   * @apiExample
   *    url: http://localhost:8080/microsite/infobar
   *
   *    body:
        {
          "_id" : "63392f90bfe14f652b4c66b4",
        }
   * @apiSuccessExample
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Info bar deleted",
   *     "data": Object
   *   }
   */
  .delete(micrositeController.deleteInfoBar);

router
  .route('/contact')
  /**
   * @api {post} /microsite/contact
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} micrositeId Microsite id (required)
   * @apiParam {String} name Contact person name (required)
   * @apiParam {String} mobileNo Contact person mobile no. (required)
   * @apiParam {String} email Contact person email (required)
   * @apiParam {String} address Contact person address (required)
   * @apiparam {String} websiteUrl Contact person website url (required)
   *
   * @apiExample
   *    url: http://localhost:8080/microsite/contact
   *
   *    body:
        {
            "micrositeId" : "63392f90bfe14f652b4c66b4",
            "name" : "Jane Doe",
            "mobileNo": "01686121793",
            "email" : "jane.doe@example.com",
            "address" : "Dh",
            "websiteUrl" : "https://swopme.co"
        }
   * @apiSuccessExample
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Contact created",
   *     "data": Object
   *   }
   */
  .post(micrositeController.createContact)
  /**
   * @api {put} /microsite/contact
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} _id Contact id (required)
   * @apiParam {String} name Contact person name (required)
   * @apiParam {String} mobileNo Contact person mobile no. (required)
   * @apiParam {String} email Contact person email (required)
   * @apiParam {String} address Contact person address (required)
   * @apiparam {String} websiteUrl Contact person website url (required)
   *
   * @apiExample
   *    url: http://localhost:8080/microsite/contact
   *
   *    body:
        {
            "_id" : "63392f90bfe14f652b4c66b4",
            "name" : "Jane Doe",
            "mobileNo": "01686121793",
            "email" : "jane.doe@example.com",
            "address" : "Dh",
            "websiteUrl" : "https://swopme.co"
        }
   * @apiSuccessExample
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Contact created",
   *     "data": Object
   *   }
   */
  .put(micrositeController.updateContact)
  /**
   * @api {delete} /microsite/contact
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} _id Contact id (required)
   *
   * @apiExample
   *    url: http://localhost:8080/microsite/contact
   *
   *    body:
        {
            "_id" : "63392f90bfe14f652b4c66b4",
        }
   * @apiSuccessExample
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Contact deleted",
   *     "data": Object
   *   }
   */
  .delete(micrositeController.deleteContact);

router
  .route('/product')
  /**
   * @api {post} /microsite/product
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} micrositeId Microsite id (required)
   * @apiParam {String} title Product title (required)
   * @apiParam {String} price Product price (required)
   * @apiParam {String} description Product description (required)
   * @apiParam {String} imageUrl Product image url (required)
   * @apiparam {String} paymentUrl Product payment url (required)
   *
   * @apiExample
   *    url: http://localhost:8080/microsite/product
   *
   *    body:
        {
            "micrositeId" : "63392f90bfe14f652b4c66b4",
            "title" : "Swop Black NFC",
            "price": "20",
            "description" : "Black NFC for instant sharing",
            "imageUrl" : "https://cloudinary.com",
            "paymentUrl" : "https://paypal.com"
        }
   * @apiSuccessExample
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Product created",
   *     "data": Object
   *   }
   */
  .post(micrositeController.createProduct)
  /**
   * @api {put} /microsite/product
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} _id Product id (required)
   * @apiParam {String} title Product title (required)
   * @apiParam {String} price Product price (required)
   * @apiParam {String} description Product description (required)
   * @apiParam {String} imageUrl Product image url (required)
   * @apiparam {String} paymentUrl Product payment url (required)
   *
   * @apiExample
   *    url: http://localhost:8080/microsite/product
   *
   *    body:
        {
            "_id" : "63392f90bfe14f652b4c66b4",
            "title" : "Swop Black NFC",
            "price": "20",
            "description" : "Black NFC for instant sharing",
            "imageUrl" : "https://cloudinary.com",
            "paymentUrl" : "https://paypal.com"
        }
   * @apiSuccessExample
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Product created",
   *     "data": Object
   *   }
   */
  .put(micrositeController.updateProduct)
  /**
   * @api {delete} /microsite/product
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} _id Product id (required)
   *
   * @apiExample
   *    url: http://localhost:8080/microsite/product
   *
   *    body:
        {
            "_id" : "63392f90bfe14f652b4c66b4",
        }
   * @apiSuccessExample
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Product created",
   *     "data": Object
   *   }
   */
  .delete(micrositeController.deleteProduct);

router
  .route('/embed')
  /**
   * @api {post} /microsite/video
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} micrositeId Microsite id (required)
   * @apiParam {String} videoUrl youtube video url (required)
   *
   * @apiExample
   *    url: http://localhost:8080/microsite/video
   *
   *    body:
        {
            "micrositeId" : "63392f90bfe14f652b4c66b4",
            "videoUrl" : "https://youtube.com"
        }
   * @apiSuccessExample
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Embeded video created",
   *     "data": Object
   *   }
   */
  .post(micrositeController.createEmbed)
  /**
   * @api {put} /microsite/video
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} _id Embed video id (required)
   * @apiParam {String} videoUrl youtube video url (required)
   *
   * @apiExample
   *    url: http://localhost:8080/microsite/video
   *
   *    body:
        {
            "_id" : "63392f90bfe14f652b4c66b4",
            "videoUrl" : "https://youtube.com"
        }
   * @apiSuccessExample
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Update video url",
   *     "data": Object
   *   }
   */
  .put(micrositeController.updateEmbed)
  /**
   * @api {delete} /microsite/video
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} _id Embed video id (required)
   *
   * @apiExample
   *    url: http://localhost:8080/microsite/video
   *
   *    body:
        {
            "_id" : "63392f90bfe14f652b4c66b4",
        }
   * @apiSuccessExample
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Delete video url",
   *     "data": Object
   *   }
   */
  .delete(micrositeController.deleteEmbed);

router
  .route('/tap')
  /**
   * @api {post} /microsite/tap
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} parentId Microsite parent id (required)
   * @apiParam {String} micrositeId Microsite id (required)
   * @apiParam {Boolean} isSocial any social is bypassed or not (required)
   * @apiParam {String} socialTypes if isSocial true what is the social types (required)
   * @apiParam {String} socialId if isSocial true what is the social Id (required)
   *
   * @apiExample
   *    url: http://localhost:8080/microsite/tap
   *
   *    body:
        {
            "parentId": "633d2fca278c85616e1e8684",
            "micrositeId" : "63392f90bfe14f652b4c66b4",
            "isSocial" : false,
            "socialTypes": "",
            "socialId" : null,
        }
   * @apiSuccessExample
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Tap counter updated",
   *     "data": Object
   *   }
   */
  .post(micrositeController.tapCounter);

router
  .route('/bypassOnOff')
  /**
   * @api {post} /microsite/bypassOnOff
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} micrositeId Microsite id (required)
   * @apiParam {String} socialTypes if isSocial true what is the social types (required)
   * @apiParam {String} socialId if isSocial true what is the social Id (required)
   * @apiParam {Boolean} status Social active status (required)
   *
   * @apiExample
   *    url: http://localhost:8080/microsite/bypassOnOff
   *
   *    body:
        {
            "parentId": "633d2fca278c85616e1e8684",
            "micrositeId" : "63392f90bfe14f652b4c66b4",
            "socialTypes": "embedVideo",
            "socialId" : "633d2fca278c85616e1e8684",
            "status" : true,
        }
   * @apiSuccessExample
   *   HTTP/1.1 200 OK
   *   {
   *     "state": "success",
   *     "message": "Bypass updated",
   *     "data": Object
   *   }
   */
  .post(micrositeController.bypassOnOff);

router.route('/pkpassUrl').post(micrositeController.addPKPass);
router.route('/customQrCode').post(micrositeController.createQrCode);
router.route('/getQrCode/:id').get(micrositeController.getQrCode);
router.route('/checkUsername').post(micrositeController.checkUsername);
router.route('/updateUsername').post(micrositeController.updateUsername);
router.route('/activateQrCode').post(micrositeController.activateQrCode);
router.route('/customIconQr').post(micrositeController.customIconQr);
router.route('/activateNFC').post(micrositeController.activateNFC);
router
  .route('/createPkPass/:id')
  /**
   * @api {get} /microsite/createPkPass/:id
   * @apiVersion 1.0.0
   * @apiHeader {String} Content-Type application/json
   * @apiHeader {String} auth-token User access token
   * @apiParam {String} id Microsite id (required)
   * @apiExample
   *   url: http://localhost:8080/microsite/createPkPass/63392f90bfe14f652b4c66b4
   * @apiSuccessExample
   *  HTTP/1.1 200 OK
   * {
   * "state": "success",
   * "message": "PKPass created",
   * "data": {
   * "url": "https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=63392f90bfe14f652b4c66b4"
   * }
   * }
   * @apiErrorExample
   * HTTP/1.1 404 Not Found
   * {
   * "state": "error",
   * "message": "Microsite not found",
   * "data": {}
   * }
   *
   */
  .get(micrositeController.createPkPass);

router
  .route('/addParentMicrositeSocial')
  .post(micrositeController.addParentMicrositeSocial);

router
  .route('/blog')
  .post(micrositeController.createBlog)
  .put(micrositeController.updateBlog)
  .delete(micrositeController.deleteBlog);

router
  .route('/ens')
  .post(micrositeController.createEnsDomain)
  .put(micrositeController.updateEnsDomain)
  .delete(micrositeController.deleteEnsDomain);

router
  .route('/audio')
  .post(micrositeController.createAudio)
  .put(micrositeController.updateAudio)
  .delete(micrositeController.deleteAudio);

router
  .route('/video')
  .post(upload.single('file'), micrositeController.createVideo)
  .put(upload.single('file'), micrositeController.updateVideo)
  .delete(micrositeController.deleteVideo);

router
  .route('/redeemLink')
  .post(micrositeController.createRedeemLink)
  .put(micrositeController.updateRedeemLink)
  .delete(micrositeController.deleteRedeemLink);

router
  .route('/referral')
  .post(micrositeController.createReferral)
  .put(micrositeController.updateReferral)
  .delete(micrositeController.deleteReferral);

router.route('/getChatList').post(micrositeController.getChatList);
router.route('/walletChatList').post(micrositeController.walletChatList);

router.route('/createMarketPlace').post(micrositeController.createMarketPlace);

// new add marketplace to the microsite flow
router.route('/createMarketPlaceLocal').post(micrositeController.createMarketPlaceLocal);

module.exports = router;
