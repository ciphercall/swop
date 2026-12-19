const Joi = require('joi');

// Login validation
const loginValidation = (data) => {
  const schema = Joi.object({
    email: Joi.string().min(6).required().email(),
    password: Joi.string().min(1).required(),
    notificationToken: Joi.string(),
    platform: Joi.string(),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

// Signup validation
const signupValidation = (data) => {
  const schema = Joi.object({
    name: Joi.string().min(3).max(30).required(),
    email: Joi.string().min(6).required().email(),
    password: Joi.string().min(8).required(),
    mobileNo: Joi.string().allow(null, ''),
    countryCode: Joi.string().allow(null, ''),
    countryFlag: Joi.string().allow(null, ''),
    address: Joi.string().allow(null, ''),
    apt: Joi.string().allow(null, ''),
    bio: Joi.string().allow(null, ''),
    dob: Joi.number().required(),
    profilePic: Joi.string().allow(null, ''),
    socialSignup: Joi.boolean().required(),
    isPremiumUser: Joi.boolean().required(),
    microsites: Joi.array(),
    subscriber: Joi.array(),
    notificationToken: Joi.string().required(),
    paymentInfo: Joi.object({
      referral: Joi.array(),
      subscriber: Joi.object({
        subscriptionStartDate: Joi.string().default(null),
        subscriptionEndDate: Joi.string().default(null),
        transactionData: Joi.array(),
      }),
    }),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

// Microsite validation
const micrositeValidation = (data) => {
  const schema = Joi.object({
    parentId: Joi.string().required(),
    name: Joi.string().min(3).max(30).required(),
    bio: Joi.string().required(),
    profilePic: Joi.string().required(),
    backgroundImg: Joi.string().allow(null, ''),
    gatedAccess: Joi.boolean().required(),
    gatedInfo: Joi.object().required(),
    brandImg: Joi.string().allow(null, ''),
    theme: Joi.boolean().optional(),
    ens: Joi.string().allow(null, ''),
    primary: Joi.boolean().optional(),
    web3enabled: Joi.boolean().optional(),
    backgroundColor: Joi.string().allow(null, ''),
    fontColor: Joi.string().allow(null, ''),
    fontFamily: Joi.string().allow(null, ''),
    themeColor: Joi.string().allow(null, ''),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

// Microsite validation
const micrositeUpdateValidation = (data) => {
  const schema = Joi.object({
    _id: Joi.string().required(),
    name: Joi.string().min(3).max(30).required(),
    bio: Joi.string().required(),
    brandImg: Joi.string().allow(null, ''),
    username: Joi.string().required(),
    profilePic: Joi.string().required(),
    backgroundImg: Joi.string().allow(null, ''),
    gatedAccess: Joi.boolean().required(),
    gatedInfo: Joi.object().required(),
    theme: Joi.boolean().optional(),
    ens: Joi.string().allow(null, ''),
    primary: Joi.boolean().optional(),
    web3enabled: Joi.boolean().optional(),
    backgroundColor: Joi.string().allow(null, ''),
    fontColor: Joi.string().allow(null, ''),
    fontFamily: Joi.string().allow(null, ''),
    themeColor: Joi.string().allow(null, ''),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

// Social validation
const socialValidation = (data) => {
  const schema = Joi.object({
    micrositeId: Joi.string().required(),
    name: Joi.string().required(),
    value: Joi.string().required(),
    url: Joi.string().required(),
    iconName: Joi.string().allow(null, ''),
    iconPath: Joi.string().allow(null, ''),
    group: Joi.string().required(),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

const updateSocialValidation = (data) => {
  const schema = Joi.object({
    micrositeId: Joi.string().required(),
    _id: Joi.string().required(),
    name: Joi.string().required(),
    value: Joi.string().required(),
    url: Joi.string().required(),
    iconName: Joi.string().allow(null, ''),
    iconPath: Joi.string().allow(null, ''),
    group: Joi.string().required(),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

// Infobar validation
const infoBarValidation = (data) => {
  const schema = Joi.object({
    micrositeId: Joi.string().required(),
    title: Joi.string().max(1500).min(3).required(),
    link: Joi.string().max(1500).required(),
    description: Joi.string().max(1500).required(),
    buttonName: Joi.string().allow(null, ''),
    iconName: Joi.string().allow(null, ''),
    iconPath: Joi.string().allow(null, ''),
    group: Joi.string().allow(null, ''),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

const updateInfoBarValidation = (data) => {
  const schema = Joi.object({
    micrositeId: Joi.string().required(),
    _id: Joi.string().required(),
    title: Joi.string().max(1500).min(3).required(),
    link: Joi.string().max(1500).required(),
    buttonName: Joi.string().allow(null, ''),
    description: Joi.string().max(1500).required(),
    iconName: Joi.string().allow(null, ''),
    iconPath: Joi.string().allow(null, ''),
    group: Joi.string().allow(null, ''),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

// Contact validation
const contactValidation = (data) => {
  const schema = Joi.object({
    micrositeId: Joi.string().required(),
    name: Joi.string().max(25).min(3).required(),
    mobileNo: Joi.string().required(),
    email: Joi.string().min(6).required().email(),
    address: Joi.string().allow(null, '').optional(),
    websiteUrl: Joi.string().allow(null, '').optional(),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

const updateContactValidation = (data) => {
  const schema = Joi.object({
    micrositeId: Joi.string().required(),
    _id: Joi.string().required(),
    name: Joi.string().max(25).min(3).required(),
    mobileNo: Joi.string().required(),
    email: Joi.string().min(6).required().email(),
    address: Joi.string().allow(null, '').optional(),
    websiteUrl: Joi.string().allow(null, '').optional(),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

// Product validation
const productValidation = (data) => {
  const schema = Joi.object({
    micrositeId: Joi.string().required(),
    title: Joi.string().max(50).min(3).required(),
    price: Joi.number().required(),
    description: Joi.string().min(5).max(500).required(),
    imageUrl: Joi.string().required(),
    paymentUrl: Joi.string().required(),
    currency: Joi.string().default('USD'),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

const updateProductValidation = (data) => {
  const schema = Joi.object({
    micrositeId: Joi.string().required(),
    _id: Joi.string().required(),
    title: Joi.string().max(50).min(3).required(),
    price: Joi.number().required(),
    description: Joi.string().min(5).max(500).required(),
    imageUrl: Joi.string().required(),
    paymentUrl: Joi.string().required(),
    currency: Joi.string().default('USD'),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

const videoValidation = (data) => {
  const schema = Joi.object({
    micrositeId: Joi.string().required(),
    videoUrl: Joi.string().max(1500).min(10).required(),
    type: Joi.string().required().optional(),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

const updateVideoValidation = (data) => {
  const schema = Joi.object({
    micrositeId: Joi.string().required(),
    _id: Joi.string().required(),
    videoUrl: Joi.string().max(1500).min(10).required(),
    type: Joi.string().optional(),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

const subscriberValidation = (data) => {
  const schema = Joi.object({
    parentId: Joi.string().required(),
    micrositeId: Joi.string().required(),
    name: Joi.string().max(25).min(3).required(),
    jobTitle: Joi.string().allow(null, ''),
    mobileNo: Joi.string().allow(null, ''),
    email: Joi.string().allow(null, ''),
    walletAddress: Joi.string().allow(null, ''),
    website: Joi.string().allow(null, ''),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

const validateConnection = (data) => {
  const schema = Joi.object({
    userId: Joi.string().required(),
    pId: Joi.string().required(),
    cId: Joi.string().required(),
    lat: Joi.number().required(),
    lng: Joi.number().required(),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

const updateUserValidation = (data) => {
  const schema = Joi.object({
    _id: Joi.string().required(),
    name: Joi.string().min(3).max(30).required(),
    mobileNo: Joi.string().allow(null, ''),
    countryCode: Joi.string().allow(null, ''),
    countryFlag: Joi.string().allow(null, ''),
    address: Joi.string().allow(null, ''),
    apt: Joi.string().allow(null, ''),
    bio: Joi.string().allow(null, ''),
    profilePic: Joi.string().allow(null, ''),
    dob: Joi.number().required(),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

const bypassValidation = (data) => {
  const schema = Joi.object({
    micrositeId: Joi.string().required(),
    socialTypes: Joi.string().required(),
    socialId: Joi.string().required(),
    status: Joi.boolean().required(),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

const withdrawalValidation = (data) => {
  const schema = Joi.object({
    requestedBy: Joi.string().required(),
    amount: Joi.number().required(),
    payment_address: Joi.string().required(),
    payment_method: Joi.string().required(),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

/* eslint-disable */
const usernameValidation = (data) => {
  const schema = Joi.object({
    micrositeId: Joi.string().required(),
    orgUrl: Joi.string().required(),
    slug: Joi.string()
      .trim()
      .regex(/^[\w\-]+$/i),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

const createBlogValidation = (data) => {
  const schema = Joi.object({
    micrositeId: Joi.string().required(),
    title: Joi.string().required(),
    headline: Joi.string().required(),
    description: Joi.string().required(),
    image: Joi.string().required(),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

const updateBlogValidation = (data) => {
  const schema = Joi.object({
    micrositeId: Joi.string().required(),
    _id: Joi.string().required(),
    title: Joi.string().required(),
    headline: Joi.string().required(),
    description: Joi.string().required(),
    image: Joi.string().required(),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

const createEnsValidation = (data) => {
  const schema = Joi.object({
    micrositeId: Joi.string().required(),
    domain: Joi.string().required(),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

const updateEnsValidation = (data) => {
  const schema = Joi.object({
    micrositeId: Joi.string().required(),
    _id: Joi.string().required(),
    domain: Joi.string().required(),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

// Create Collection Validation
const createCollectionValidation = (data) => {
  const schema = Joi.object({
    chain: Joi.string().valid('solana', 'ethereum').required(), // Chain is now required
    metadata: Joi.object({
      name: Joi.string().min(3).max(50).required(), // Metadata name
      description: Joi.string().max(500).optional(), // Optional description
      image: Joi.string().uri().required(), // Metadata image URL
    }).required(), // Metadata is required
    reuploadLinkedFiles: Joi.boolean().optional(), // Optional reupload flag
    payments: Joi.object({
      recipientAddress: Joi.string().required(), // Recipient address (wallet) is required
      currency: Joi.string().valid('usdc', 'sol').required(), // Valid currencies
      price: Joi.number().positive().required(), // Positive price
    }).required(), // Payments object is required
    subscription: Joi.object({
      enabled: Joi.boolean().required(), // Subscription enabled flag
    }).optional(), // Subscription is optional
    transferable: Joi.boolean().required(), // Transferable is required
    fungibility: Joi.string().valid('non-fungible', 'fungible').required(), // Fungibility type
  });

  return schema.validate(data, {
    abortEarly: false, // Return all validation errors at once
  });
};

const createTemplateValidation = (data) => {
  const schema = Joi.object({
    // Common fields required across all NFT types
    name: Joi.string().min(3).max(50).required(),
    nftType: Joi.string()
      .valid("collectible", "subscription", "membership", "menu", "coupon", "phygital")
      .required(),
    description: Joi.string().max(500).required(),
    image: Joi.string().uri().required(),
    price: Joi.number().positive().required(),
    recipientAddress: Joi.string().optional().allow(""),
    currency: Joi.string().valid("usdc", "sol").required(),
    collectionId: Joi.string().required(),
    wallet: Joi.string().required(),

    // Optional fields shared across some types
    supplyLimit: Joi.number().integer().positive().optional(),
    enableCreditCard: Joi.boolean().optional(),
    verifyIdentity: Joi.boolean().optional(),
    limitQuantity: Joi.boolean().optional(),
    quantity: Joi.number().integer().positive().optional(),
    benefits: Joi.array().items(Joi.string().max(100)).optional(),
    requirements: Joi.array().items(Joi.string().max(100)).optional(),
    addons: Joi.array().items(Joi.string().max(100)).optional(), // Add-ons for menu NFTs
    content: Joi.array()
      .items(
        Joi.object({
          url: Joi.string().uri().required(),
          name: Joi.string().min(1).required(),
          type: Joi.string().allow("").optional(),
        })
      )
      .optional(),

    // Specific fields for "subscription" NFTs
    royaltyPercentage: Joi.number().min(0).max(100).optional(), // Optional but included for subscription
    startDate: Joi.date().optional(), // Required for subscriptions
    endDate: Joi.date().optional(), // Required for subscriptions
  });

  return schema.validate(data, { abortEarly: false }); // Return all errors at once
};

// Validation schema for fetching template details
const getTemplateDetailsValidation = (data) => {
  const schema = Joi.object({
    collectionId: Joi.string().guid().required(), // Ensure collectionId is a valid GUID/UUID
    templateId: Joi.string().guid().required(), // Ensure templateId is a valid GUID/UUID
  });

  return schema.validate(data, {
    abortEarly: false, // Return all validation errors at once
  });
};

// Validation schema for creating a new order at crossmint
const createSolanaOrderValidation = (data) => {
  const schema = Joi.object({
    recipient: Joi.object({
      walletAddress: Joi.string().required(), // The wallet address of the recipient
    }).required(),
    locale: Joi.string().valid('en-US').required(), // Ensuring the locale is en-US for now
    payment: Joi.object({
      receiptEmail: Joi.string().email().required(), // Email must be valid
      method: Joi.string().valid('solana').required(), // Must be Solana payment method
      currency: Joi.string().valid('sol').required(), // Only Solana payments
      payerAddress: Joi.string().required().allow(null), // Payer address can be null or a string
    }).required(),
    lineItems: Joi.object({
      collectionLocator: Joi.string().required(), // Collection locator
      callData: Joi.object({
        totalPrice: Joi.string().required(), // Total price as a string
      }).required(),
    }).required(),
  });
  return schema.validate(data, {
    abortEarly: false, // Return all validation errors at once
  });
};

// Validation schema for creating a new order for Stripe payment at Crossmint
const createStripeOrderValidation = (data) => {
  const schema = Joi.object({
    recipient: Joi.object({
      walletAddress: Joi.string().required(), // The wallet address of the recipient
    }).required(),
    locale: Joi.string().valid('en-US').required(), // Ensuring the locale is en-US for now
    payment: Joi.object({
      receiptEmail: Joi.string().email().required(), // Valid email address
      method: Joi.string().valid('stripe-payment-element').required(), // Must be Stripe payment method
      currency: Joi.string().valid('usd').required(), // Currency for Stripe is USD
      payerAddress: Joi.string().allow('').optional(), // Payer address can be null or a string
    }).required(),
    lineItems: Joi.object({
      collectionLocator: Joi.string().required(), // Collection locator for the item
      callData: Joi.object({
        totalPrice: Joi.string().required(), // Total price must be a string
      }).required(),
    }).required(),
  });
  return schema.validate(data, {
    abortEarly: false, // Return all validation errors at once
  });
};

// Validation schema for creating a new order for Ethereum at Crossmint
const createEthereumOrderValidation = (data) => {
  const schema = Joi.object({
    recipient: Joi.object({
      walletAddress: Joi.string().required(), // The wallet address of the recipient
    }).required(),
    locale: Joi.string().valid('en-US').required(), // Ensuring the locale is en-US for now
    payment: Joi.object({
      receiptEmail: Joi.string().email().required(), // Valid email address
      method: Joi.string().valid('ethereum').required(), // Must be Ethereum payment method
      currency: Joi.string().valid('eth').required(), // Currency for Ethereum is ETH
      payerAddress: Joi.string().required().allow(null), // Payer address can be null or a valid address
    }).required(),
    lineItems: Joi.object({
      collectionLocator: Joi.string().required(), // Collection locator for the item
      callData: Joi.object({
        totalPrice: Joi.string().required(), // Total price as a string
      }).required(),
    }).required(),
  });
  return schema.validate(data, {
    abortEarly: false, // Return all validation errors at once
  });
};

// Validation schema for minting a new NFT at Crossmint
const mintNftValidation = (data) => {
  const schema = Joi.object({
    collectionId: Joi.string().uuid().required(), // Collection ID provided by the user
    templateId: Joi.string().uuid().required(), // UUID format for templateId
    recipient: Joi.string().required(), // The recipient's wallet address (e.g., "solana:<walletAddress>")
    reuploadLinkedFiles: Joi.boolean().default(true).optional(), // Optional, defaults to true
    compressed: Joi.boolean().default(true).optional(), // Optional, defaults to true
  });

  return schema.validate(data, {
    abortEarly: false, // Return all validation errors at once
  });
};

// Validation schema for creating a new order (no need to include orderDate, deliveryStatus, and edited)
const createOrderValidation = (data) => {
  const schema = Joi.object({
    orderId: Joi.string().required(),
    collectionId: Joi.string().required(),
    customerName: Joi.string().required(),
    customerEmail: Joi.string().email().required(),
    customerPhone: Joi.string().required(),
    customerShippingAddress: Joi.string().required(),
    mintedNfts: Joi.array()
      .items(
        Joi.object({
          templateId: Joi.string().required(), // Template ID must be a string and required
          mintResult: Joi.object({
            id: Joi.string().required(), // Minted NFT ID inside mintResult
            onChain: Joi.object({
              status: Joi.string().valid("pending", "success", "failed").required(),
              chain: Joi.string().valid("solana", "ethereum").required(),
            }).required(),
            actionId: Joi.string().required(), // Action ID inside mintResult
          }).required(),
        })
      )
      .min(1)
      .required(),
    totalPriceOfNFTs: Joi.number().min(0).required(), // Total price of NFTs must be a non-negative number and is required
  });

  return schema.validate(data, {
    abortEarly: false, // Returns all validation errors at once
  });
};

const fetchUserOrdersValidation = (data) => {
  const schema = Joi.object({
    userId: Joi.string().required(), // User ID must be a string and required
  });

  return schema.validate(data, {
    abortEarly: false, // Returns all validation errors at once
  });
};

const fetchOrderByIdValidation = (data) => {
  const schema = Joi.object({
    orderId: Joi.string()
      .guid({ version: ['uuidv4'] })
      .required()
      .messages({
        'string.base': `"orderId" should be a type of 'text'`,
        'string.guid': `"orderId" must be a valid UUID`,
        'any.required': `"orderId" is a required field`,
      }),
  });

  return schema.validate(data, {
    abortEarly: false, // Return all errors
  });
};

// Get Collections with NFTs Validation
const getCollectionsWithNFTsValidation = (data) => {
  const schema = Joi.object({
    page: Joi.number().integer().min(1).optional(),
    perPage: Joi.number().integer().min(1).max(100).optional(),
  });
  return schema.validate(data, {
    abortEarly: false,
  });
};

const createMarketPlaceValidation = (data) => {
  const schema = Joi.object({
    micrositeId: Joi.string().required(), // Required Microsite ID (ObjectId string)
    collectionId: Joi.string().required(), // Required Collection ID
    templateId: Joi.string().required(), // Required Template ID
    itemName: Joi.string().min(3).max(1500).required(), // Item name (3-1500 characters)
    itemImageUrl: Joi.string().uri().required(), // Image URL in valid URI format
    itemDescription: Joi.string().max(1500).required(), // Description up to 1500 characters
    itemPrice: Joi.number().min(0).required(), // Price as a positive number
    itemCategory: Joi.string().required(), // Required category for the item
  });

  return schema.validate(data, {
    abortEarly: false, // Return all validation errors at once
  });
};

const createCartValidation = (data) => {
  const schema = Joi.object({
    userId: Joi.string().required(),
    collectionId: Joi.string().required(),
    templateId: Joi.string().required(),
    quantity: Joi.number().integer().min(1).required(),
  });

  return schema.validate(data, { abortEarly: false }); // Return all validation errors at once
};

const validateUpdateCartQuantity = (data) => {
  const schema = Joi.object({
    cartId: Joi.string().required().messages({
      "any.required": "Cart ID is required.",
      "string.base": "Cart ID must be a valid string."
    }),
    quantity: Joi.number().integer().min(1).required().messages({
      "any.required": "Quantity is required.",
      "number.base": "Quantity must be a number.",
      "number.integer": "Quantity must be an integer.",
      "number.min": "Quantity must be at least 1."
    }),
  });

  return schema.validate(data, { abortEarly: false });
};

const validateCreateCrossmintOrder = (data) => {
  const schema = Joi.object({
    recipient: Joi.object({
      walletAddress: Joi.string().required(),
    }).required(),
    locale: Joi.string().required(),
    payment: Joi.object({
      receiptEmail: Joi.string().email().required(),
      method: Joi.string()
        .valid('solana', 'stripe-payment-element', 'ethereum')
        .required(),
      currency: Joi.string().required(),
      payerAddress: Joi.string().allow(null, ''),
    }).required(),
    lineItems: Joi.object({
      collectionLocator: Joi.string().required(),
      callData: Joi.object({
        totalPrice: Joi.string().required(),
      }).required(),
    }).required(),
  });

  return schema.validate(data, { abortEarly: false });
};

//schema for the new mint and order flow starts from below

const createTemplateLocalValidation = (data) => {
  const schema = Joi.object({
    // Common fields required across all NFT types
    name: Joi.string().min(3).max(50).required(),
    nftType: Joi.string()
      .valid("collectible", "subscription", "membership", "menu", "coupon", "phygital")
      .required(),
    description: Joi.string().max(500).required(),
    image: Joi.string().uri().required(),
    price: Joi.number().positive().required(),
    recipientAddress: Joi.string().optional().allow(""),
    currency: Joi.string().valid("usdc", "sol").required(),
    wallet: Joi.string().required(),

    // Optional fields shared across some types
    supplyLimit: Joi.number().integer().positive().optional(),
    enableCreditCard: Joi.boolean().optional(),
    verifyIdentity: Joi.boolean().optional(),
    limitQuantity: Joi.boolean().optional(),
    quantity: Joi.number().integer().positive().optional(),
    benefits: Joi.array().items(Joi.string().max(100)).optional(),
    requirements: Joi.array().items(Joi.string().max(100)).optional(),
    addons: Joi.array().items(Joi.string().max(100)).optional(), // Add-ons for menu NFTs
    content: Joi.array().items(
      Joi.object({
        url: Joi.string().uri().required(),
        name: Joi.string().min(1).required(),
        type: Joi.string().allow("").optional(),
      })
    ).optional(),

    // Specific fields for "subscription" NFTs
    royaltyPercentage: Joi.number().min(0).max(100).optional(),
    startDate: Joi.date().optional(),
    endDate: Joi.date().optional(),
  });

  return schema.validate(data, { abortEarly: false }); // Return all errors at once
};

const getTemplateDetailsLocalValidation = (data) => {
  const schema = Joi.object({
    templateId: Joi.string().required(), // Ensure templateId is a valid string
  });

  return schema.validate(data, {
    abortEarly: false, // Return all validation errors at once
  });
};

const createMarketPlaceLocalValidation = (data) => {
  const schema = Joi.object({
    micrositeId: Joi.string().required(), // Required Microsite ID (ObjectId string)
    templateId: Joi.string().required(),  // Required Template ID
    itemName: Joi.string().min(3).max(1500).required(), // Item name (3-1500 characters)
    itemImageUrl: Joi.string().uri().required(), // Valid image URL (URI format)
    itemDescription: Joi.string().max(1500).required(), // Description up to 1500 characters
    itemPrice: Joi.number().min(0).required(), // Price as a positive number
    itemCategory: Joi.string().required(), // Required category for the item
  });

  return schema.validate(data, {
    abortEarly: false, // Return all validation errors at once
  });
};


module.exports = {
  signupValidation,
  loginValidation,
  micrositeValidation,
  socialValidation,
  infoBarValidation,
  contactValidation,
  productValidation,
  videoValidation,
  subscriberValidation,
  validateConnection,
  updateUserValidation,
  micrositeUpdateValidation,
  updateProductValidation,
  updateContactValidation,
  updateInfoBarValidation,
  updateSocialValidation,
  updateVideoValidation,
  bypassValidation,
  withdrawalValidation,
  usernameValidation,
  createEnsValidation,
  createBlogValidation,
  updateBlogValidation,
  updateEnsValidation,
  createCollectionValidation,
  getCollectionsWithNFTsValidation,
  createTemplateValidation,
  getTemplateDetailsValidation,
  createSolanaOrderValidation,
  createStripeOrderValidation,
  createEthereumOrderValidation,
  mintNftValidation,
  createOrderValidation,
  fetchUserOrdersValidation,
  fetchOrderByIdValidation,
  createMarketPlaceValidation,
  createCartValidation,
  validateUpdateCartQuantity,
  validateCreateCrossmintOrder,
  createTemplateLocalValidation,
  getTemplateDetailsLocalValidation,
  createMarketPlaceLocalValidation
};
