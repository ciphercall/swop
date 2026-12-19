const axios = require('axios');
const catchAsync = require('../../../utils/catchAsync');
const mongoose = require('mongoose');
const {
  createCollectionValidation,
  getCollectionsWithNFTsValidation,
  createTemplateValidation,
  getTemplateDetailsValidation,
  createSolanaOrderValidation,
  createStripeOrderValidation,
  createEthereumOrderValidation,
  mintNftValidation,
  createOrderValidation,
  fetchOrderByIdValidation,
  createCartValidation,
  validateUpdateCartQuantity,
  validateCreateCrossmintOrder,
  createTemplateLocalValidation,
  getTemplateDetailsLocalValidation
} = require('../../../utils/schemaValidation');
const UserCollection = require('../../../models/UserCollection');
const UserNFT = require('../../../models/UserNFT');
const NFTTemplate = require('../../../models/NFTTemplate');
const NFTTemplateLocal = require('../../../models/NFTTemplateLocal');
const Order = require('../../../models/Order');
const UserCart = require('../../../models/UserCart');
const NFTType = require("../../../models/NftType");
const Stripe = require('stripe');
const { STRIPE_TEST_SECRET_KEY } = require('../../../config');
const stripe = new Stripe(STRIPE_TEST_SECRET_KEY);

const CROSSMINT_API_KEY =
  'sk_staging_28eDzDtfZpQEaZoosZaVyovL4nHWRetB9aosMu4YJ64bWyXt9MFNZjtM6ogtPC7a9cpoNTEqonRQSGmuKmyHtGEQe13TKLXZc1UR2H8x6vUfhnn4eCTwpiTynWA8Zp1B222Ubwre4danT2wiBkEpU3utqPTmf1Qpi7SdwZPv3no4SBEQRfb2vxq6WQqNNPJ3dDa1btsfpv2LQ1VxryXSFWc';
const CROSSMINT_API_URL = 'https://staging.crossmint.com/api';

// const CROSSMINT_API_KEY = "sk_production_9ymwVz4nnzVpcYaRrSoDtdBTeTnTcWEY5GU5Ha4mUgaPNKMpEURRAWQ8zAyw6noGGNib4gb1Rku86L4wZ8RjEi7PXqDvbnxwKnRwKrQRBXVfVdhoMP3ST1gmYGLu5zU9enbGd65a2zMRz1gMbhC8J9YNRB7nscCkNQCyCJ4We8kc2UUtj8V5MfBiRKiYWCcrTN3Cb6EmZnWga7kYSRGWShZ3";
// const CROSSMINT_API_URL = "https://www.crossmint.com/api";

const createPaymentIntent = async (amount = 2000, currency = 'usd') => {
  try {
    const paymentIntent = await stripe.paymentIntents.create({
      amount: amount, // amount in cents ($20.00)
      currency: currency,
      automatic_payment_methods: { enabled: true }, // Enable automatic payment methods
    });
    return paymentIntent;
  } catch (error) {
    console.error('PaymentIntent creation failed:', error.message);
    throw new Error(`Payment failed: ${error.message}`);
  }
};

//------------------ Create a New NFT Collection -------------------------------
const createCollection = catchAsync(async (req, res) => {
  const user = req.user; // User is already verified and attached to req by verifyApp middleware

  // Validate the request data
  const { error } = createCollectionValidation(req.body);
  if (error) {
    return res.status(400).send({
      state: 'failed',
      message: error.details[0].message,
    });
  }

  const {
    chain,
    metadata: { name, description, image },
    payments: { recipientAddress, currency, price },
    reuploadLinkedFiles,
    subscription,
    transferable,
    fungibility,
  } = req.body;

  try {
    // Step 1: Check if the user already has a collection
    const existingCollection = await UserCollection.findOne({
      userId: user._id,
    });
    if (existingCollection) {
      return res.status(400).send({
        state: 'failed',
        message: 'User already has an existing collection linked.',
        data: existingCollection,
      });
    }

    // Step 2: Create a collection using Crossmint API
    const collectionResponse = await axios.post(
      `${CROSSMINT_API_URL}/2022-06-09/collections`,
      {
        chain: chain, // Chain (solana/ethereum)
        metadata: {
          name,
          description,
          image,
        },
        fungibility: fungibility, // Non-fungible or fungible
        payments: {
          price,
          recipientAddress, // Wallet address
          currency,
        },
        subscription: subscription || { enabled: false }, // Default subscription to false if not provided
        transferable: transferable, // Transferable flag
        reuploadLinkedFiles: reuploadLinkedFiles || false, // Default to false if not provided
      },
      {
        headers: {
          'X-API-KEY': CROSSMINT_API_KEY,
          'Content-Type': 'application/json',
        },
      }
    );

    const collectionData = collectionResponse.data;
    const collectionId = collectionData.id; // Extract collectionId from Crossmint response

    // Step 3: Insert collectionId, userId, and wallet into UserCollection model
    const newUserCollection = await UserCollection.create({
      collectionId: collectionId,
      userId: user._id, // Attach the userId from the verified user
      wallet: recipientAddress, // Store wallet (recipient address) in the database
    });

    // Step 4: Return the response
    return res.status(200).send({
      state: 'success',
      message: 'Collection created and linked to user successfully',
      data: {
        collection: collectionData,
        userCollection: newUserCollection,
      },
    });
  } catch (error) {
    console.error(
      'Error creating collection or linking to user:',
      error.response?.data || error.message
    );
    return res.status(500).send({
      state: 'failed',
      message: 'Error creating collection or linking to user',
      error: error.response?.data || error.message,
    });
  }
});

//------------------ Create a New NFT Template -------------------------------
// Function to convert "dd/mm/yyyy" to Unix timestamp
// const convertDateToTimestamp = (dateStr) => {
//   const [day, month, year] = dateStr.split('/').map(Number);
//   const date = new Date(year, month - 1, day); // JavaScript months are 0-indexed
//   return Math.floor(date.getTime() / 1000); // Return Unix timestamp in seconds
// };

//------------------ Create a New NFT Template -------------------------------
const createTemplate = catchAsync(async (req, res) => {
  const user = req.user; // User is already verified and attached to req by verifyApp middleware

  // Validate the request data
  const { error } = createTemplateValidation(req.body);
  if (error) {
    return res.status(400).send({
      state: 'failed',
      message: error.details[0].message,
    });
  }

  const {
    nftType,
    collectionId,
    name,
    image,
    description,
    price,
    supplyLimit,
    recipientAddress,
    currency,
    benefits,
    requirements,
    addons,
    content,
    enableCreditCard,
    verifyIdentity,
    limitQuantity,
    startDate,
    endDate,
    royaltyPercentage,
    wallet,
  } = req.body;

  // Step 1: Validate if the collectionId exists in UserCollection for the user
  const userCollection = await UserCollection.findOne({
    collectionId: collectionId,
    userId: user._id,
    wallet, // Ensure the wallet matches the stored wallet
  });

  if (!userCollection) {
    return res.status(404).send({
      state: 'failed',
      message: 'Collection not found, unauthorized, or wallet mismatch',
    });
  }

  // Step 2: Handle specific NFT types
  let crossmintPayload;
  switch (nftType) {
    case 'collectible':
      crossmintPayload = {
        metadata: {
          name,
          image,
          description,
        },
        supply: {
          limit: supplyLimit,
        },
        reuploadLinkedFiles: true,
      };
      break;

    case 'subscription':
      if (!startDate || !endDate || !royaltyPercentage) {
        return res.status(400).send({
          state: 'failed',
          message: 'Missing required fields for subscription NFT.',
        });
      }
      crossmintPayload = {
        metadata: {
          name,
          image,
          description,
        },
        supply: {
          limit: supplyLimit,
        },
        reuploadLinkedFiles: true,
      };
      break;

    case 'membership':
      if (!royaltyPercentage) {
        return res.status(400).send({
          state: 'failed',
          message: 'Missing required royaltyPercentage for membership NFT.',
        });
      }
      crossmintPayload = {
        metadata: {
          name,
          image,
          description,
        },
        supply: {
          limit: supplyLimit,
        },
        reuploadLinkedFiles: true,
      };
      break;

    case 'coupon':
      crossmintPayload = {
        metadata: {
          name,
          image,
          description,
        },
        supply: {
          limit: supplyLimit,
        },
        reuploadLinkedFiles: true,
      };
      break;

    case 'menu':
      crossmintPayload = {
        metadata: {
          name,
          image,
          description,
        },
        supply: {
          limit: supplyLimit,
        },
        reuploadLinkedFiles: true,
      };
      break;

    case 'phygital':
      crossmintPayload = {
        metadata: {
          name,
          image,
          description,
        },
        supply: {
          limit: supplyLimit,
        },
        reuploadLinkedFiles: true,
      };
      break;

    default:
      return res.status(400).send({
        state: 'failed',
        message: `Unsupported NFT type: ${nftType}`,
      });
  }

  try {
    // Step 3: Create the template in Crossmint's system using axios
    const templateResponse = await axios.post(
      `${CROSSMINT_API_URL}/2022-06-09/collections/${userCollection.collectionId}/templates`,
      crossmintPayload,
      {
        headers: {
          'X-API-KEY': CROSSMINT_API_KEY,
          'Content-Type': 'application/json',
        },
      }
    );

    const templateData = templateResponse.data;
    const templateId = templateData.templateId;

    // Step 4: Insert the template into the NFTTemplate model in MongoDB
    let newNFTTemplate;
    switch (nftType) {
      case 'collectible':
        newNFTTemplate = await NFTTemplate.create({
          collectionId: userCollection.collectionId,
          templateId,
          name,
          description,
          image,
          price,
          supplyLimit,
          nftType,
          recipientAddress,
          currency,
          benefits: benefits || [],
          content: content || [], // Included for collectible
          enableCreditCard: enableCreditCard || false,
          verifyIdentity: verifyIdentity || false,
          limitQuantity: limitQuantity || false,
          wallet,
        });
        break;

      case 'subscription':
        newNFTTemplate = await NFTTemplate.create({
          collectionId: userCollection.collectionId,
          templateId,
          name,
          description,
          image,
          price,
          supplyLimit,
          nftType,
          recipientAddress,
          currency,
          benefits: benefits || [], // Content excluded for subscription
          enableCreditCard: enableCreditCard || false,
          verifyIdentity: verifyIdentity || false,
          limitQuantity: limitQuantity || false,
          wallet,
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          royaltyPercentage,
        });
        break;

      case 'membership':
        newNFTTemplate = await NFTTemplate.create({
          collectionId: userCollection.collectionId,
          templateId,
          name,
          description,
          image,
          price,
          supplyLimit,
          nftType,
          recipientAddress,
          currency,
          benefits: benefits || [], // Content excluded for membership
          enableCreditCard: enableCreditCard || false,
          verifyIdentity: verifyIdentity || false,
          limitQuantity: limitQuantity || false,
          wallet,
          royaltyPercentage, // Included for membership
        });
        break;

      case 'coupon':
        newNFTTemplate = await NFTTemplate.create({
          collectionId: userCollection.collectionId,
          templateId,
          name,
          description,
          image,
          price,
          supplyLimit,
          nftType,
          recipientAddress,
          currency,
          benefits: benefits || [],
          requirements: requirements || [], // Added for coupon
          enableCreditCard: enableCreditCard || false,
          verifyIdentity: verifyIdentity || false,
          limitQuantity: limitQuantity || false,
          wallet,
        });
        break;

      case 'menu':
        newNFTTemplate = await NFTTemplate.create({
          collectionId: userCollection.collectionId,
          templateId,
          name,
          description,
          image,
          price,
          supplyLimit,
          nftType,
          recipientAddress,
          currency,
          addons: addons || [], // Added for menu
          enableCreditCard: enableCreditCard || false,
          verifyIdentity: verifyIdentity || false,
          limitQuantity: limitQuantity || false,
          wallet,
        });
        break;

      case 'phygital':
        newNFTTemplate = await NFTTemplate.create({
          collectionId: userCollection.collectionId,
          templateId,
          name,
          description,
          image,
          price,
          supplyLimit,
          nftType,
          recipientAddress,
          currency,
          benefits: benefits || [],
          enableCreditCard: enableCreditCard || false,
          verifyIdentity: verifyIdentity || false,
          limitQuantity: limitQuantity || false,
          wallet,
        });
        break;

      default:
        return res.status(400).send({
          state: 'failed',
          message: `Unsupported NFT type: ${nftType}`,
        });
    }

    // Step 5: Return success response with the new template data
    return res.status(200).send({
      state: 'success',
      message: 'NFT Template created successfully',
      data: {
        template: templateData,
        nftTemplate: newNFTTemplate,
      },
    });
  } catch (error) {
    console.error(
      'Error creating NFT template:',
      error.response?.data || error.message
    );
    return res.status(500).send({
      state: 'failed',
      message: 'Error creating NFT template',
      error: error.response?.data || error.message,
    });
  }
});

// Function to fetch collection data from Crossmint
const fetchCollectionDataFromCrossmint = async (collectionId) => {
  try {
    const collectionResponse = await axios.get(
      `${CROSSMINT_API_URL}/2022-06-09/collections/${collectionId}`,
      {
        headers: {
          'X-API-KEY': CROSSMINT_API_KEY,
        },
      }
    );
    return collectionResponse.data;
  } catch (error) {
    console.error(
      'Error fetching collection data from Crossmint:',
      error.response?.data || error.message
    );
    throw new Error('Failed to fetch collection data from Crossmint.');
  }
};

// Function to fetch template data from Crossmint
const fetchTemplateDataFromCrossmint = async (collectionId, templateId) => {
  try {
    const templateResponse = await axios.get(
      `${CROSSMINT_API_URL}/2022-06-09/collections/${collectionId}/templates/${templateId}`,
      {
        headers: {
          'X-API-KEY': CROSSMINT_API_KEY,
        },
      }
    );
    return templateResponse.data;
  } catch (error) {
    console.error(
      'Error fetching template data from Crossmint:',
      error.response?.data || error.message
    );
    throw new Error('Failed to fetch template data from Crossmint.');
  }
};

//------------------ Fetch All Templates Grouped by Collections -------------------------------
const fetchTemplatesGroupedByCollections = catchAsync(async (req, res) => {
  const user = req.user; // user is already verified and attached to req by verifyApp middleware

  try {
    // Step 1: Fetch all collections linked to the current user
    const userCollections = await UserCollection.find({ userId: user._id });

    console.log("this is user's collection: ", userCollections);

    if (!userCollections || userCollections.length === 0) {
      return res.status(404).send({
        state: 'failed',
        message: 'No collections found for the user.',
      });
    }

    // Step 2: Fetch collection data from Crossmint and group templates by collections
    const groupedTemplatesByCollection = await Promise.all(
      userCollections.map(async (userCollection) => {
        const collectionId = userCollection.collectionId;

        // Fetch collection details from Crossmint
        const collectionData = await fetchCollectionDataFromCrossmint(
          collectionId
        );

        // Fetch all templates related to this collection
        const nftTemplates = await NFTTemplate.find({ collectionId });

        // Group templates by their nftType
        const templatesByNftType = nftTemplates.reduce((acc, template) => {
          const { nftType } = template;
          if (!acc[nftType]) {
            acc[nftType] = [];
          }
          acc[nftType].push(template);
          return acc;
        }, {});

        // Fetch detailed template data for each nftType group
        const detailedTemplatesByNftType = {};
        for (const [nftType, templates] of Object.entries(templatesByNftType)) {
          detailedTemplatesByNftType[nftType] = await Promise.all(
            templates.map(async (template) => {
              const templateData = await fetchTemplateDataFromCrossmint(
                collectionId,
                template.templateId
              );

              // Fetch price from MongoDB and include it in the template data
              const dbTemplate = await NFTTemplate.findOne({
                templateId: template.templateId,
              });
              if (dbTemplate) {
                templateData.price = dbTemplate.price;
              }

              return templateData;
            })
          );
        }

        // Return the collection along with its templates grouped by nftType
        return {
          collection: collectionData,
          templatesByNftType: detailedTemplatesByNftType,
        };
      })
    );

    console.log("this is groupedTemplatesByCollection: ", JSON.stringify(groupedTemplatesByCollection));

    // Step 3: Return the grouped templates by collection
    return res.status(200).send({
      state: 'success',
      message: 'Templates grouped by collections fetched successfully',
      data: groupedTemplatesByCollection,
    });
  } catch (error) {
    console.error(
      'Error fetching templates grouped by collections:',
      error.message
    );
    return res.status(500).send({
      state: 'failed',
      message: 'Error fetching templates grouped by collections',
      error: error.message,
    });
  }
});

// Function to fetch both collection and template details
const getTemplateDetails = catchAsync(async (req, res) => {
  const { error } = getTemplateDetailsValidation(req.query);
  if (error)
    return res
      .status(400)
      .send({ state: 'failed', message: error.details[0].message });

  const { collectionId, templateId } = req.query;

  try {
    // Fetch collection details from Crossmint
    const collectionData = await fetchCollectionDataFromCrossmint(collectionId);

    // Fetch template details from Crossmint
    const templateData = await fetchTemplateDataFromCrossmint(
      collectionId,
      templateId
    );

    // Fetch data from nftTemplate model
    const nftTemplateData = await NFTTemplate.findOne({
      collectionId,
      templateId,
    });

    // If nftTemplateData exists, include price in templateData
    if (nftTemplateData) {
      templateData.price = nftTemplateData.price;
    }

    // Return the combined data
    return res.status(200).send({
      state: 'success',
      message: 'Template and collection details fetched successfully',
      data: {
        collection: collectionData,
        template: templateData,
      },
    });
  } catch (error) {
    console.error(
      'Error fetching template and collection details:',
      error.message
    );
    return res.status(500).send({
      state: 'failed',
      message: 'Error fetching template and collection details',
      error: error.message,
    });
  }
});

const createSolanaOrder = catchAsync(async (req, res) => {
  // Step 1: Validate the request data using the schema
  const { error } = createSolanaOrderValidation(req.body);
  if (error)
    return res
      .status(400)
      .send({ state: 'failed', message: error.details[0].message });

  // Step 2: Extract the validated data from the request
  const { recipient, locale, payment, lineItems } = req.body;

  try {
    // Step 3: Make the API request to Crossmint's createOrder API
    const crossmintResponse = await axios.post(
      `${CROSSMINT_API_URL}/2022-06-09/orders`, // Crossmint create order API endpoint
      {
        recipient: {
          walletAddress: recipient.walletAddress,
        },
        locale: locale,
        payment: {
          receiptEmail: payment.receiptEmail,
          method: payment.method,
          currency: payment.currency,
          payerAddress: payment.payerAddress, // Payer address can be null or a valid address
        },
        lineItems: {
          collectionLocator: lineItems.collectionLocator,
          callData: {
            totalPrice: lineItems.callData.totalPrice,
          },
        },
      },
      {
        headers: {
          'X-API-KEY': CROSSMINT_API_KEY, // API key stored in environment variables
          'Content-Type': 'application/json',
        },
      }
    );

    // Step 4: Return the Crossmint API response back to the frontend
    return res.status(200).send({
      state: 'success',
      message: 'Order created successfully via Crossmint',
      data: crossmintResponse.data, // Pass the full response back
    });
  } catch (error) {
    // Step 5: Error handling
    console.error(
      'Error creating Solana order with Crossmint:',
      error.response?.data || error.message
    );
    return res.status(500).send({
      state: 'failed',
      message: 'Error creating Solana order',
      error: error.response?.data || error.message,
    });
  }
});

const createStripeOrder = catchAsync(async (req, res) => {
  // Step 1: Validate the request data using the schema
  const { error } = createStripeOrderValidation(req.body);
  if (error)
    return res
      .status(400)
      .send({ state: 'failed', message: error.details[0].message });

  // Step 2: Extract the validated data from the request
  const { recipient, locale, payment, lineItems } = req.body;

  try {
    // Step 3: Make the API request to Crossmint's createOrder API for Stripe
    const crossmintResponse = await axios.post(
      `${CROSSMINT_API_URL}/2022-06-09/orders`, // Crossmint create order API endpoint
      {
        recipient: {
          walletAddress: recipient.walletAddress,
        },
        locale: locale,
        payment: {
          receiptEmail: payment.receiptEmail,
          method: payment.method, // Should be 'stripe-payment-element'
          currency: payment.currency, // Should be 'usd'
        },
        lineItems: {
          collectionLocator: lineItems.collectionLocator,
          callData: {
            totalPrice: lineItems.callData.totalPrice,
          },
        },
      },
      {
        headers: {
          'X-API-KEY': CROSSMINT_API_KEY, // API key stored in environment variables
          'Content-Type': 'application/json',
        },
      }
    );

    // Step 4: Return the Crossmint API response back to the frontend
    return res.status(200).send({
      state: 'success',
      message: 'Stripe order created successfully via Crossmint',
      data: crossmintResponse.data, // Pass the full response back
    });
  } catch (error) {
    // Step 5: Error handling
    console.error(
      'Error creating Stripe order with Crossmint:',
      error.response?.data || error.message
    );
    return res.status(500).send({
      state: 'failed',
      message: 'Error creating Stripe order',
      error: error.response?.data || error.message,
    });
  }
});

const createEthereumOrder = catchAsync(async (req, res) => {
  // Step 1: Validate the request data using the schema
  const { error } = createEthereumOrderValidation(req.body);
  if (error)
    return res
      .status(400)
      .send({ state: 'failed', message: error.details[0].message });

  // Step 2: Extract the validated data from the request
  const { recipient, locale, payment, lineItems } = req.body;

  try {
    // Step 3: Make the API request to Crossmint's createOrder API
    const crossmintResponse = await axios.post(
      `${CROSSMINT_API_URL}/2022-06-09/orders`, // Crossmint create order API endpoint
      {
        recipient: {
          walletAddress: recipient.walletAddress,
        },
        locale: locale,
        payment: {
          receiptEmail: payment.receiptEmail,
          method: payment.method,
          currency: payment.currency,
          payerAddress: payment.payerAddress, // Payer address can be null or a valid address
        },
        lineItems: {
          collectionLocator: lineItems.collectionLocator,
          callData: {
            totalPrice: lineItems.callData.totalPrice,
          },
        },
      },
      {
        headers: {
          'X-API-KEY': CROSSMINT_API_KEY, // API key stored in environment variables
          'Content-Type': 'application/json',
        },
      }
    );

    // Step 4: Return the Crossmint API response back to the frontend
    return res.status(200).send({
      state: 'success',
      message: 'Ethereum order created successfully via Crossmint',
      data: crossmintResponse.data, // Pass the full response back
    });
  } catch (error) {
    // Step 5: Error handling
    console.error(
      'Error creating Ethereum order with Crossmint:',
      error.response?.data || error.message
    );
    return res.status(500).send({
      state: 'failed',
      message: 'Error creating Ethereum order',
      error: error.response?.data || error.message,
    });
  }
});

// Controller function for minting a new NFT
const mintNft = catchAsync(async (req, res) => {
  // Step 1: Validate the request data using the schema
  const { error } = mintNftValidation(req.body);
  if (error)
    return res
      .status(400)
      .send({ state: 'failed', message: error.details[0].message });

  // Step 2: Extract the validated data from the request
  const {
    collectionId,
    templateId,
    recipient,
    reuploadLinkedFiles,
    compressed,
  } = req.body;

  try {
    // Step 3: Make the API request to Crossmint's mint NFT API
    const crossmintResponse = await axios.post(
      `${CROSSMINT_API_URL}/2022-06-09/collections/${collectionId}/nfts`, // Use dynamic collection ID provided by the user
      {
        templateId: templateId,
        recipient: recipient,
        reuploadLinkedFiles: reuploadLinkedFiles,
        compressed: compressed,
      },
      {
        headers: {
          'X-API-KEY': CROSSMINT_API_KEY, // API key stored in environment variables
          'Content-Type': 'application/json',
        },
      }
    );

    // Step 4: Return the Crossmint API response back to the frontend
    return res.status(200).send({
      state: 'success',
      message: 'NFT minted successfully via Crossmint',
      data: crossmintResponse.data, // Pass the full response back
    });
  } catch (error) {
    // Step 5: Error handling
    console.error(
      'Error minting NFT with Crossmint:',
      error.response?.data || error.message
    );
    return res.status(500).send({
      state: 'failed',
      message: 'Error minting NFT',
      error: error.response?.data || error.message,
    });
  }
});

// Controller function to create a new order
const createOrder = catchAsync(async (req, res) => {
  // Step 1: Validate the request data using the updated schema
  const { error } = createOrderValidation(req.body);
  if (error) {
    return res
      .status(400)
      .send({ state: 'failed', message: error.details[0].message });
  }

  // Step 2: Extract the validated data from the request
  const {
    orderId,
    collectionId,
    customerName,
    customerEmail,
    customerPhone,
    customerShippingAddress,
    mintedNfts,
    totalPriceOfNFTs, // Extract total price of NFTs
  } = req.body;

  try {
    // Step 3: Prepare the order data
    const enrichedMintedNfts = mintedNfts.map((nft) => ({
      templateId: nft.templateId,
      mintResult: {
        id: nft.mintResult.id,
        onChain: nft.mintResult.onChain,
        actionId: nft.mintResult.actionId,
      },
    }));

    // Step 4: Create a new order object using the Order model with the enriched data
    const newOrder = new Order({
      orderId,
      collectionId,
      customerName,
      customerEmail,
      customerPhone,
      customerShippingAddress,
      mintedNfts: enrichedMintedNfts, // Use enriched minted NFTs
      totalPriceOfNFTs, // Include total price of NFTs
      orderDate: new Date(), // Automatically set the current date for orderDate
      deliveryStatus: 'Not Initiated', // Default delivery status
      edited: false, // Default edited status
    });

    // Step 5: Save the new order to the database
    await newOrder.save();

    // Step 6: Return success response
    return res.status(201).send({
      state: 'success',
      message: 'Order created successfully',
      data: newOrder,
    });
  } catch (error) {
    // Step 7: Error handling
    console.error('Error creating order:', error);
    return res.status(500).send({
      state: 'failed',
      message: 'Error creating order',
      error: error.message,
    });
  }
});
//------------------ Get All Collections with their NFTs -------------------------------
const getAllCollectionsWithNFTs = catchAsync(async (req, res) => {
  const { error } = getCollectionsWithNFTsValidation(req.query);
  if (error)
    return res
      .status(400)
      .send({ state: 'failed', message: error.details[0].message });

  try {
    const collectionsResponse = await axios.get(
      `${CROSSMINT_API_URL}/2022-06-09/collections`,
      {
        headers: {
          'X-API-KEY': CROSSMINT_API_KEY,
        },
      }
    );

    const collections = collectionsResponse.data.results || [];

    // Fetch NFTs for each collection
    const collectionsWithNFTs = await Promise.all(
      collections.map(async (collection) => {
        const nftsResponse = await axios.get(
          `${CROSSMINT_API_URL}/2022-06-09/collections/${collection.id}/nfts`,
          {
            headers: {
              'X-API-KEY': CROSSMINT_API_KEY,
            },
          }
        );

        const nfts = nftsResponse.data.map((nft) => ({
          id: nft.id,
          metadata: nft.metadata,
          onChain: nft.onChain,
        }));

        return {
          ...collection,
          nfts: nfts,
        };
      })
    );

    return res.status(200).send({
      state: 'success',
      message: 'Collections and NFTs fetched successfully',
      data: collectionsWithNFTs,
    });
  } catch (error) {
    console.error(
      'Error fetching collections or NFTs:',
      error.response?.data || error.message
    );
    return res.status(500).send({
      state: 'failed',
      message: 'Error fetching collections or NFTs',
      error: error.response?.data || error.message,
    });
  }
});

// Controller function to get all orders for a user's collections
const getOrders = catchAsync(async (req, res) => {
  try {
    // Step 1: Fetch all collections belonging to the user
    const userId = req.user._id; // Assuming userId is available on req.user from authentication middleware
    const userCollections = await UserCollection.find({ userId }).select(
      'collectionId'
    );

    if (!userCollections || userCollections.length === 0) {
      return res.status(404).json({
        state: 'failed',
        message: 'No collections found for this user',
      });
    }

    // Step 2: Extract collection IDs from the userCollections
    const collectionIds = userCollections.map(
      (collection) => collection.collectionId
    );

    // Step 3: Fetch all orders belonging to these collections
    const orders = await Order.find({ collectionId: { $in: collectionIds } });

    if (!orders || orders.length === 0) {
      return res.status(404).json({
        state: 'failed',
        message: 'No orders found for the collections',
      });
    }

    // Step 4: Return the orders in the response
    return res.status(200).json({
      state: 'success',
      message: 'Orders fetched successfully',
      data: orders,
    });
  } catch (error) {
    console.error('Error fetching orders:', error);
    return res.status(500).json({
      state: 'failed',
      message: 'An error occurred while fetching orders',
      error: error.message,
    });
  }
});

const fetchUserOrders = catchAsync(async (req, res) => {
  // Extract the authenticated user from the request
  const user = req.user; // `req.user` is attached by the `verifyApp` middleware

  try {
    // Step 1: Fetch the single collection linked to the current user
    const userCollection = await UserCollection.findOne({ userId: user._id });
    if (!userCollection) {
      return res.status(404).send({
        state: 'failed',
        message: 'No collection found for the current user.',
      });
    }

    // Step 2: Fetch all orders associated with this collection ID
    const orders = await Order.find({
      collectionId: userCollection.collectionId,
    });

    // Step 3: Return the result
    return res.status(200).send({
      state: 'success',
      message: 'Orders fetched successfully',
      data: {
        userCollection,
        orders,
      },
    });
  } catch (error) {
    // Step 4: Error handling
    console.error('Error fetching user orders:', error);
    return res.status(500).send({
      state: 'failed',
      message: 'Error fetching user orders',
      error: error.message,
    });
  }
});

const getOrderById = catchAsync(async (req, res) => {
  // Extract orderId from request parameters
  const { orderId } = req.params;

  // Validate the orderId
  const { error } = fetchOrderByIdValidation({ orderId });
  if (error) {
    return res.status(400).json({
      state: 'failed',
      message: 'Validation error',
      errors: error.details.map((detail) => detail.message),
    });
  }

  // Optional: Verify that the order belongs to the authenticated user
  const userId = req.user._id; // Assuming userId is available on req.user from authentication middleware

  // Step 1: Fetch the user's collections
  const userCollections = await UserCollection.find({ userId }).select(
    'collectionId'
  );

  if (!userCollections || userCollections.length === 0) {
    return res.status(404).json({
      state: 'failed',
      message: 'No collections found for this user',
    });
  }

  // Extract collection IDs
  const collectionIds = userCollections.map(
    (collection) => collection.collectionId
  );

  // Step 2: Fetch the order by orderId and ensure it belongs to one of the user's collections
  const order = await Order.findOne({
    orderId,
    collectionId: { $in: collectionIds },
  });

  if (!order) {
    return res.status(404).json({
      state: 'failed',
      message: 'Order not found',
    });
  }

  // Step 3: Return the order in the response
  return res.status(200).json({
    state: 'success',
    message: 'Order fetched successfully',
    data: order,
  });
});

const saveCartToUserCart = catchAsync(async (req, res) => {
  const { error } = createCartValidation(req.body);
  if (error) {
    return res.status(400).send({
      state: 'failed',
      message: error.details.map((err) => err.message).join(', '),
    });
  }

  const { userId, collectionId, templateId, quantity } = req.body;

  try {
    // Step 1: Check if the cart entry already exists
    let cartEntry = await UserCart.findOne({
      userId,
      collectionId,
      templateId,
    });

    if (cartEntry) {
      // Step 2: If the entry exists, increment the quantity
      cartEntry.quantity += quantity;
      await cartEntry.save();
    } else {
      // Step 3: If the entry does not exist, create a new record
      cartEntry = await UserCart.create({
        userId,
        collectionId,
        templateId,
        quantity,
      });
    }

    return res.status(200).send({
      state: 'success',
      message: cartEntry
        ? 'Cart updated successfully.'
        : 'Cart created successfully.',
      data: cartEntry,
    });
  } catch (error) {
    console.error('Error saving or updating cart:', error.message);
    return res.status(500).send({
      state: 'failed',
      message: 'Error saving or updating cart',
      error: error.message,
    });
  }
});

const updateCartQuantity = catchAsync(async (req, res) => {
  const { error } = validateUpdateCartQuantity(req.body);
  if (error) {
    return res.status(400).send({
      state: 'failed',
      message: error.details.map((err) => err.message).join(', '),
    });
  }

  const { cartId, quantity } = req.body;

  if (!cartId || !quantity || quantity < 1) {
    return res.status(400).send({
      state: 'failed',
      message: 'Invalid cartId or quantity. Quantity must be at least 1.',
    });
  }

  try {
    // Find the cart entry by ID and update the quantity
    const cartEntry = await UserCart.findById(cartId);

    if (!cartEntry) {
      return res.status(404).send({
        state: 'failed',
        message: 'Cart entry not found.',
      });
    }

    cartEntry.quantity = quantity;
    await cartEntry.save();

    return res.status(200).send({
      state: 'success',
      message: 'Cart quantity updated successfully.',
      data: cartEntry,
    });
  } catch (error) {
    console.error('Error updating cart quantity:', error.message);
    return res.status(500).send({
      state: 'failed',
      message: 'Error updating cart quantity',
      error: error.message,
    });
  }
});

const getUserCart = catchAsync(async (req, res) => {
  try {
    // Retrieve userId from either access token (req.user._id) or query parameter (req.query.usrId)
    const userId = req.user?._id || req.query.usrId;

    // Validate userId
    if (!userId) {
      return res.status(400).send({
        state: 'failed',
        message:
          'User ID is required either via access token or query parameter.',
      });
    }

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).send({
        state: 'failed',
        message: 'Invalid User ID format.',
      });
    }

    // Step 1: Retrieve cart items for the specified userId
    const cartItems = await UserCart.find({ userId });

    // Step 2: Check if cart items exist
    if (!cartItems || cartItems.length === 0) {
      return res.status(404).send({
        state: 'failed',
        message: 'No items found in the cart for the specified user.',
      });
    }

    // Step 3: Fetch detailed NFTTemplate information for each cart item
    const nftTemplates = await NFTTemplate.find({
      $or: cartItems.map((item) => ({
        collectionId: item.collectionId,
        templateId: item.templateId,
      })),
    });

    // Step 4: Map fetched data into a dictionary for efficient lookup
    const templateMap = nftTemplates.reduce((acc, template) => {
      acc[`${template.collectionId}-${template.templateId}`] = template;
      return acc;
    }, {});

    // Step 5: Enrich cart items with detailed NFTTemplate information
    const detailedCartItems = cartItems.map((item) => ({
      ...item.toObject(),
      nftTemplate:
        templateMap[`${item.collectionId}-${item.templateId}`] || null,
    }));

    // Step 6: Calculate Subtotal, Discount, Cart Subtotal, and Total Cost
    const subtotal = detailedCartItems.reduce((total, item) => {
      const price = item.nftTemplate?.price || 0; // Use 0 if price is unavailable
      return total + price * item.quantity;
    }, 0);

    const discountRate = 0; // Default discount rate
    const cartSubtotal = subtotal - discountRate;
    const shippingCost = 0; // Default shipping cost
    const totalCost = cartSubtotal + shippingCost; // Final total cost

    // Default network
    const network = 'Solana';

    // Step 7: Return the enriched cart items and additional details in the response
    return res.status(200).send({
      state: 'success',
      message: 'User cart retrieved successfully.',
      data: {
        cartItems: detailedCartItems,
        subtotal, // Total cost of all items before discounts
        discountRate, // Current discount rate applied
        cartSubtotal, // Final subtotal after discount
        shippingCost, // Default shipping cost
        totalCost, // Final total cost
        network, // Default network
      },
    });
  } catch (error) {
    console.error('Error retrieving user cart:', error.message);
    return res.status(500).send({
      state: 'failed',
      message: 'Error retrieving user cart',
      error: error.message,
    });
  }
});

const deleteCartItem = catchAsync(async (req, res) => {
  try {
    const { cartId } = req.params;

    if (!cartId) {
      return res.status(400).send({
        state: 'failed',
        message: 'Cart ID is required.',
      });
    }

    // Find and delete the cart item by ID
    const deletedCartItem = await UserCart.findByIdAndDelete(cartId);

    if (!deletedCartItem) {
      return res.status(404).send({
        state: 'failed',
        message: 'Cart item not found.',
      });
    }

    return res.status(200).send({
      state: 'success',
      message: 'Cart item deleted successfully.',
      data: deletedCartItem,
    });
  } catch (error) {
    console.error('Error deleting cart item:', error.message);
    return res.status(500).send({
      state: 'failed',
      message: 'Error deleting cart item',
      error: error.message,
    });
  }
});

const createCrossmintOrder = catchAsync(async (req, res) => {
  // Step 1: Validate the request data using a common schema
  const { error } = validateCreateCrossmintOrder(req.body); // Shared validation schema
  if (error)
    return res
      .status(400)
      .send({ state: 'failed', message: error.details[0].message });

  // Step 2: Extract data from the request
  const { recipient, locale, payment, lineItems } = req.body;

  // Step 3: Determine the payment method and adjust configuration
  const validMethods = ['solana', 'stripe-payment-element', 'ethereum'];
  if (!validMethods.includes(payment.method)) {
    return res.status(400).send({
      state: 'failed',
      message: 'Invalid payment method provided.',
    });
  }

  try {
    // Step 4: Make the API request to Crossmint's createOrder API
    const crossmintResponse = await axios.post(
      `${CROSSMINT_API_URL}/2022-06-09/orders`, // Crossmint create order API endpoint
      {
        recipient: {
          walletAddress: recipient.walletAddress,
        },
        locale: locale,
        payment: {
          receiptEmail: payment.receiptEmail,
          method: payment.method, // Dynamically handles different methods
          currency: payment.currency, // Currency depends on the payment method
          payerAddress: payment.payerAddress || null, // Optional field
        },
        lineItems: {
          collectionLocator: lineItems.collectionLocator,
          callData: {
            totalPrice: lineItems.callData.totalPrice,
          },
        },
      },
      {
        headers: {
          'X-API-KEY': CROSSMINT_API_KEY, // API key stored in environment variables
          'Content-Type': 'application/json',
        },
      }
    );

    // Step 5: Return the Crossmint API response back to the frontend
    return res.status(200).send({
      state: 'success',
      message: `${payment.method} order created successfully via Crossmint`,
      data: crossmintResponse.data, // Pass the full response back
    });
  } catch (error) {
    // Step 6: Error handling
    console.error(
      `Error creating ${payment.method} order with Crossmint:`,
      error.response?.data || error.message
    );
    return res.status(500).send({
      state: 'failed',
      message: `Error creating ${payment.method} order`,
      error: error.response?.data || error.message,
    });
  }
});

// 1) Define parseMonthString outside of the cashFlow function
// function parseMonthString(monthStr) {
//   if (!monthStr) return -1;
//   const months = [
//     'january', 'february', 'march', 'april',
//     'may', 'june', 'july', 'august',
//     'september', 'october', 'november', 'december',
//   ];
//   return months.indexOf(monthStr.toLowerCase()); // -1 if not found
// }

const cashFlow = catchAsync(async (req, res) => {
  try {
    // 1) Get the user's id from the token (assuming `req.user._id` is populated via auth middleware)
    const userId = req.user._id;
    // console.log('[cashFlow] userId from token:', userId);

    // 2) Find the collection(s) that belong to this user.
    const userCollections = await UserCollection.find({ userId }).select(
      'collectionId'
    );
    // console.log('[cashFlow] userCollections (raw):', userCollections);

    // Extract just the collectionIds from the userCollections or set an empty array if none found
    const collectionIds =
      userCollections && userCollections.length > 0
        ? userCollections.map((uc) => uc.collectionId)
        : [];

    // Flag indicating whether collections exist
    const collectionsExist = collectionIds.length > 0;

    // 3) Get the "type" parameter from the request: "monthly" or "yearly"
    const { type } = req.params;
    // console.log('[cashFlow] Request param type:', type);

    if (!['monthly', 'yearly'].includes(type)) {
      // console.log('[cashFlow] Invalid type provided.');
      return res.status(400).json({
        state: 'failed',
        message: 'Invalid type. Must be "monthly" or "yearly"',
      });
    }

    // For "monthly", we may also have a 'days' query param; for "yearly", a 'year' param.
    const queryYear = parseInt(req.query.year, 10);
    const daysParam = parseInt(req.query.days, 10);

    // Current date
    const now = new Date();

    // Helper month names for final formatting
    const monthNames = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ];

    // Prepare an array for the aggregation pipeline
    let aggregationPipeline = [];

    if (type === 'monthly') {
      // --------------------------------------------------
      // Return data for the last X days + current day
      // (X is default 30 unless user provided ?days=NN)
      // --------------------------------------------------
      let totalDays = 30;
      if (!isNaN(daysParam) && daysParam > 0) {
        totalDays = daysParam;
      }

      // 1) Define the date range
      const end = new Date(); // Today
      const start = new Date();
      start.setDate(start.getDate() - totalDays); // Go back X days

      // console.log('[cashFlow] Using monthly range:', { start, end });

      if (collectionsExist) {
        // 2) Build the Aggregation Pipeline if collections exist
        aggregationPipeline = [
          {
            $match: {
              collectionId: { $in: collectionIds },
              orderDate: { $gte: start, $lte: end },
            },
          },
          {
            // Group by (year, month, day) to get daily totals
            $group: {
              _id: {
                year: { $year: '$orderDate' },
                month: { $month: '$orderDate' },
                day: { $dayOfMonth: '$orderDate' },
              },
              totalCashFlow: { $sum: '$totalPriceOfNFTs' },
              transactionCount: { $sum: 1 },
            },
          },
          {
            // Sort by date ascending
            $sort: {
              '_id.year': 1,
              '_id.month': 1,
              '_id.day': 1,
            },
          },
        ];

        // console.log(
        //   '[cashFlow] Final Aggregation Pipeline (monthly):',
        //   JSON.stringify(aggregationPipeline, null, 2)
        // );

        // 3) Execute the pipeline
        const results = await Order.aggregate(aggregationPipeline);
        // console.log('[cashFlow] Aggregation results (monthly):', results);

        // 4) Create a map of "YYYY-MM-DD" -> { totalCashFlow, transactionCount }
        const dailyMap = new Map();
        results.forEach((item) => {
          const { year, month, day } = item._id;
          const key = `${year}-${String(month).padStart(2, '0')}-${String(
            day
          ).padStart(2, '0')}`;
          dailyMap.set(key, {
            totalCashFlow: item.totalCashFlow,
            transactionCount: item.transactionCount,
          });
        });

        // 5) Build finalData for each day from start to end, inclusive
        const finalData = [];
        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, '0');
          const dd = String(d.getDate()).padStart(2, '0');
          const key = `${y}-${m}-${dd}`;

          let value = 0;
          let transaction_count = 0;
          if (dailyMap.has(key)) {
            const dataForDay = dailyMap.get(key);
            value = parseFloat(dataForDay.totalCashFlow.toFixed(2));
            transaction_count = dataForDay.transactionCount;
          }

          const shortMonth = monthNames[d.getMonth()]
            .substring(0, 3)
            .toLowerCase();
          finalData.push({
            date: `${shortMonth} ${dd}`,
            value,
            transactions: transaction_count,
          });
        }

        // console.log('[cashFlow] finalData to return (monthly):', finalData);

        return res.status(200).json({
          state: 'success',
          message: 'Cash flow fetched successfully (monthly)',
          data: finalData,
        });
      } else {
        // 6) Return zero-filled data if no collections found
        const finalData = [];
        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
          const dd = String(d.getDate()).padStart(2, '0');
          const shortMonth = monthNames[d.getMonth()]
            .substring(0, 3)
            .toLowerCase();
          finalData.push({
            date: `${shortMonth} ${dd}`,
            value: 0,
            transaction_count: 0,
          });
        }

        // console.log(
        //   '[cashFlow] Returning zero-filled data for user with no collections.'
        // );
        return res.status(200).json({
          state: 'success',
          message: 'No collections found for this user',
          data: finalData,
        });
      }
    } else {
      // --------------------------------------------------
      // "yearly" logic (unchanged)
      // --------------------------------------------------
      // console.log('[cashFlow] "yearly" type detected');

      let finalYear = now.getFullYear();
      if (!isNaN(queryYear)) {
        finalYear = queryYear;
      }

      const start = new Date(finalYear, 0, 1, 0, 0, 0, 0);
      const end = new Date(finalYear, 11, 31, 23, 59, 59, 999);

      // console.log('[cashFlow] finalYear:', finalYear);
      // console.log('[cashFlow] Start date:', start);
      // console.log('[cashFlow] End date:', end);

      aggregationPipeline = [
        {
          $match: {
            collectionId: { $in: collectionIds },
            orderDate: { $gte: start, $lte: end },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: '$orderDate' },
              month: { $month: '$orderDate' },
            },
            totalCashFlow: { $sum: '$totalPriceOfNFTs' },
            transactionCount: { $sum: 1 },
          },
        },
        {
          $sort: {
            '_id.month': 1,
          },
        },
      ];

      // console.log(
      //   '[cashFlow] Final Aggregation Pipeline (yearly):',
      //   JSON.stringify(aggregationPipeline, null, 2)
      // );

      const results = await Order.aggregate(aggregationPipeline);
      // console.log('[cashFlow] Aggregation results (yearly):', results);

      const finalData = results.map((item) => {
        const monthIndex = item._id.month; // 1-based
        const monthName = monthNames[monthIndex - 1] || 'Unknown';
        return {
          month: monthName.substring(0, 3).toLowerCase(), // e.g. "jan"
          value: parseFloat(item.totalCashFlow.toFixed(2)),
          transaction_count: item.transactionCount,
        };
      });

      // console.log('[cashFlow] finalData to return (yearly):', finalData);

      return res.status(200).json({
        state: 'success',
        message: 'Cash flow fetched successfully (yearly)',
        data: finalData,
      });
    }
  } catch (err) {
    // console.error('[cashFlow] Error encountered:', err);
    return res.status(500).json({
      state: 'failed',
      message: 'Internal Server Error',
      error: err.message,
    });
  }
});


// New functions for order and mint flow will be started from here

// controllers/nftTypeController.js

const createNftTypes = catchAsync(async (req, res) => {
  // Ensure the user is attached via the access token
  const user = req.user;
  if (!user) {
    return res.status(401).send({
      state: "failed",
      message: "Unauthorized: Access token missing or invalid.",
    });
  }

  // Step 1: Check if any NFT types already exist in the collection
  const existingNFTTypes = await NFTType.find({});
  if (existingNFTTypes.length > 0) {
    return res.status(400).send({
      state: "failed",
      message: "NFT types are already existing. Delete them first if requred!",
    });
  }

  // Step 2: Define the NFT types to be inserted
  const nftTypes = [
    "collectible",
    "subscription",
    "membership",
    "menu",
    "coupon",
    "phygital",
  ];
  // Map the types into objects matching the NFTType model structure
  const nftTypesToInsert = nftTypes.map((type) => ({ nftType: type }));

  // Step 3: Insert all NFT types using insertMany
  const insertedNFTTypes = await NFTType.insertMany(nftTypesToInsert);

  // Step 4: Return a successful response with the inserted documents
  return res.status(200).send({
    state: "success",
    message: "NFT types created successfully",
    data: insertedNFTTypes,
  });
});

// controllers/nftTemplateLocalController.js

// Import the local models

const createTemplateLocal = catchAsync(async (req, res) => {
  const user = req.user; // User is already verified and attached by verifyApp middleware

  // Validate the request data
  const { error } = createTemplateLocalValidation(req.body);
  if (error) {
    return res.status(400).send({
      state: "failed",
      message: error.details[0].message,
    });
  }

  const {
    nftType, // Provided as a string e.g., "collectible"
    name,
    image,
    description,
    price,
    supplyLimit,
    recipientAddress,
    currency,
    benefits,
    requirements,
    addons,
    content,
    enableCreditCard,
    verifyIdentity,
    limitQuantity,
    startDate,
    endDate,
    royaltyPercentage,
    wallet,
  } = req.body;

  // For subscription and membership, ensure required fields are provided
  if (nftType === "subscription") {
    if (!startDate || !endDate || !royaltyPercentage) {
      return res.status(400).send({
        state: "failed",
        message: "Missing required fields for subscription NFT.",
      });
    }
  }
  if (nftType === "membership") {
    if (!royaltyPercentage) {
      return res.status(400).send({
        state: "failed",
        message: "Missing required royaltyPercentage for membership NFT.",
      });
    }
  }

  try {
    // Option 2: Look up the NFTType document to convert the string to an ObjectId
    const nftTypeDoc = await NFTType.findOne({ nftType: nftType });
    if (!nftTypeDoc) {
      return res.status(400).send({
        state: "failed",
        message: `Invalid nftType provided: ${nftType}`,
      });
    }

    // Create the local NFT template (without collectionId or templateId)
    let newNFTTemplateLocal;
    switch (nftType) {
      case "collectible":
        newNFTTemplateLocal = await NFTTemplateLocal.create({
          name,
          description,
          image,
          price,
          supplyLimit,
          nftType: nftTypeDoc._id, // Use the ObjectId here
          recipientAddress,
          currency,
          benefits: benefits || [],
          content: content || [],
          enableCreditCard: enableCreditCard || false,
          verifyIdentity: verifyIdentity || false,
          limitQuantity: limitQuantity || false,
          wallet,
        });
        break;

      case "subscription":
        newNFTTemplateLocal = await NFTTemplateLocal.create({
          name,
          description,
          image,
          price,
          supplyLimit,
          nftType: nftTypeDoc._id,
          recipientAddress,
          currency,
          benefits: benefits || [],
          enableCreditCard: enableCreditCard || false,
          verifyIdentity: verifyIdentity || false,
          limitQuantity: limitQuantity || false,
          wallet,
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          royaltyPercentage,
        });
        break;

      case "membership":
        newNFTTemplateLocal = await NFTTemplateLocal.create({
          name,
          description,
          image,
          price,
          supplyLimit,
          nftType: nftTypeDoc._id,
          recipientAddress,
          currency,
          benefits: benefits || [],
          enableCreditCard: enableCreditCard || false,
          verifyIdentity: verifyIdentity || false,
          limitQuantity: limitQuantity || false,
          wallet,
          royaltyPercentage,
        });
        break;

      case "coupon":
        newNFTTemplateLocal = await NFTTemplateLocal.create({
          name,
          description,
          image,
          price,
          supplyLimit,
          nftType: nftTypeDoc._id,
          recipientAddress,
          currency,
          benefits: benefits || [],
          requirements: requirements || [],
          enableCreditCard: enableCreditCard || false,
          verifyIdentity: verifyIdentity || false,
          limitQuantity: limitQuantity || false,
          wallet,
        });
        break;

      case "menu":
        newNFTTemplateLocal = await NFTTemplateLocal.create({
          name,
          description,
          image,
          price,
          supplyLimit,
          nftType: nftTypeDoc._id,
          recipientAddress,
          currency,
          addons: addons || [],
          enableCreditCard: enableCreditCard || false,
          verifyIdentity: verifyIdentity || false,
          limitQuantity: limitQuantity || false,
          wallet,
        });
        break;

      case "phygital":
        newNFTTemplateLocal = await NFTTemplateLocal.create({
          name,
          description,
          image,
          price,
          supplyLimit,
          nftType: nftTypeDoc._id,
          recipientAddress,
          currency,
          benefits: benefits || [],
          enableCreditCard: enableCreditCard || false,
          verifyIdentity: verifyIdentity || false,
          limitQuantity: limitQuantity || false,
          wallet,
        });
        break;

      default:
        return res.status(400).send({
          state: "failed",
          message: `Unsupported NFT type: ${nftType}`,
        });
    }

    // Create an association between the user and the new local NFT template in the UserNFT model.
    const newUserNFT = await UserNFT.create({
      userId: user._id,
      nftTemplateLocalId: newNFTTemplateLocal._id,
      wallet,
    });

    // Return the success response with the new template data and the association.
    return res.status(200).send({
      state: "success",
      message: "Local NFT Template created successfully",
      data: {
        nftTemplateLocal: newNFTTemplateLocal,
        userNFT: newUserNFT,
      },
    });
  } catch (error) {
    console.error(
      "Error creating local NFT template:",
      error.response?.data || error.message
    );
    return res.status(500).send({
      state: "failed",
      message: "Error creating local NFT template",
      error: error.response?.data || error.message,
    });
  }
});

const fetchTemplatesGroupedByNftTypes = catchAsync(async (req, res) => {
  const user = req.user; // User is already verified and attached by verifyApp middleware

  try {
    // Step 1: Query UserNFT model to get all NFT templates for the user
    const userNFTs = await UserNFT.find({ userId: user._id });
    if (!userNFTs || userNFTs.length === 0) {
      return res.status(404).send({
        state: 'failed',
        message: 'No NFT templates found for the user.',
      });
    }

    // Step 2: For each UserNFT, fetch detailed template data from NFTTemplateLocal.
    // Also attach the minted count from the UserNFT document.
    const templateDetails = await Promise.all(
      userNFTs.map(async (userNFT) => {
        const templateLocal = await NFTTemplateLocal.findById(userNFT.nftTemplateLocalId).lean();
        if (templateLocal) {
          // Attach the minted count from the UserNFT record.
          templateLocal.minted = userNFT.minted || 0;
        }
        return templateLocal;
      })
    );

    // Step 3: Query the NFTType model to get all NFT types and build a mapping:
    // { "<NFTType ObjectId>": "<nftType name>" }
    const nftTypes = await NFTType.find().lean();
    const nftTypeMap = {};
    nftTypes.forEach((type) => {
      nftTypeMap[type._id.toString()] = type.nftType;
    });

    // Step 4: Group the detailed template data by NFT type name.
    const templatesByNftType = {};
    templateDetails.forEach((template) => {
      if (!template) return; // Skip if template not found
      // The template.nftType is stored as an ObjectId reference.
      const typeId = template.nftType.toString();
      const typeName = nftTypeMap[typeId] || "unknown";
      if (!templatesByNftType[typeName]) {
        templatesByNftType[typeName] = [];
      }
      // Format the template data to match the expected structure.
      const formattedTemplate = {
        templateId: template._id, // Use the document _id as the template identifier
        metadata: {
          name: template.name,
          image: template.image,
          description: template.description,
        },
        supply: {
          limit: template.supplyLimit,
          minted: template.minted || 0,
        },
        price: template.price,
      };
      templatesByNftType[typeName].push(formattedTemplate);
    });

    // Step 5: Return the grouped template data without any collection data.
    return res.status(200).send({
      state: 'success',
      message: 'Templates grouped by NFT types fetched successfully',
      data: templatesByNftType,
    });
  } catch (error) {
    console.error("Error fetching templates grouped by NFT types:", error.message);
    return res.status(500).send({
      state: 'failed',
      message: 'Error fetching templates grouped by NFT types',
      error: error.message,
    });
  }
});

const getTemplateDetailsLocal = catchAsync(async (req, res) => {
  // Validate the query parameters (expecting at least templateId)
  const { error } = getTemplateDetailsLocalValidation(req.query);
  if (error)
    return res.status(400).send({
      state: 'failed',
      message: error.details[0].message,
    });

  const { templateId } = req.query;

  try {
    // Fetch template details from the local NFTTemplateLocal model
    const templateData = await NFTTemplateLocal.findById(templateId).lean();

    if (!templateData) {
      return res.status(404).send({
        state: 'failed',
        message: 'Template not found',
      });
    }

    // Format the template data to match the structure used in grouped endpoints
    const formattedTemplate = {
      templateId: templateData._id,
      metadata: {
        name: templateData.name,
        image: templateData.image,
        description: templateData.description,
      },
      supply: {
        limit: templateData.supplyLimit,
        minted: templateData.minted || 0,
      },
      price: templateData.price,
    };

    // Return the formatted template data
    return res.status(200).send({
      state: 'success',
      message: 'Template details fetched successfully',
      data: {
        template: formattedTemplate,
      },
    });
  } catch (error) {
    console.error("Error fetching template details:", error.message);
    return res.status(500).send({
      state: 'failed',
      message: 'Error fetching template details',
      error: error.message,
    });
  }
});
module.exports = {
  createCollection,
  getAllCollectionsWithNFTs,
  createPaymentIntent,
  createTemplate,
  fetchTemplatesGroupedByCollections,
  getTemplateDetails,
  createSolanaOrder,
  createStripeOrder,
  createEthereumOrder,
  mintNft,
  createOrder,
  getOrders,
  fetchUserOrders,
  getOrderById,
  saveCartToUserCart,
  updateCartQuantity,
  getUserCart,
  deleteCartItem,
  createCrossmintOrder,
  cashFlow,
  createNftTypes,
  createTemplateLocal,
  fetchTemplatesGroupedByNftTypes,
  getTemplateDetailsLocal
};
