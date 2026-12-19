const {
  Keypair,
  PublicKey,
  SystemProgram,
  sendAndConfirmTransaction,
  Transaction,
  Connection,
  ComputeBudgetProgram,
  LAMPORTS_PER_SOL,
  TransactionInstruction,
  VersionedTransaction,
  TransactionMessage,
} = require('@solana/web3.js');

const {
  createAssociatedTokenAccountInstruction,
  createTransferInstruction,
  getAssociatedTokenAddressSync,
  TOKEN_PROGRAM_ID,
} = require('@solana/spl-token');

const { TipLink, TipLinkClient } = require('@tiplink/api');

const bs58 = require('bs58');

const nacl = require('tweetnacl');

const { encryptMessage, decryptMessage } = require('../../utils/string');

const { ethers } = require('ethers');

const {
  TIPLINK_API_KEY,
  HELIUS_API_KEY,
  INFURA_PROJECT_ID,
} = require('../../config');

const RPC_ENDPOINT = `https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`;

const TIPLINK_MINIMUM_LAMPORTS = 2109280; // Minimum amount of lamports for the transaction

const modifyComputeUnits = ComputeBudgetProgram.setComputeUnitLimit({
  units: 200000,
});

const addPriorityFee = ComputeBudgetProgram.setComputeUnitPrice({
  microLamports: 20000,
});

// eslint-disable-next-line no-promise-executor-return
const sleep = async (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const buildAndSendTransaction = async (connection, rawTransaction) => {
  let txId;
  let isConfirmed = false;
  let retryCount = 0;

  while (!isConfirmed && retryCount < 20) {
    // eslint-disable-next-line no-await-in-loop
    txId = await connection.sendRawTransaction(rawTransaction, {
      skipPreflight: true,
    });

    // eslint-disable-next-line no-await-in-loop
    const signatureStatus = await connection.getSignatureStatus(txId);
    console.log('signatureStatus', signatureStatus);

    if (signatureStatus.value) {
      isConfirmed = true;
    }

    // eslint-disable-next-line no-await-in-loop
    await sleep(500);
    retryCount += 1;

    if (retryCount === 20) {
      throw new Error('Transaction failed');
    }
  }

  return txId;
};

const redeemSOLToken = async (privateKey, tokenAmount, tp) => {
  const fromKeypair = Keypair.fromSecretKey(Buffer.from(privateKey, 'hex'));

  const amountInLamport = Math.floor(tokenAmount * LAMPORTS_PER_SOL);

  // Establish a connection to the Solana blockchain
  const connection = new Connection(RPC_ENDPOINT);

  const blockhashResponse = await connection.getLatestBlockhashAndContext();

  const lastValidBlockHeight = (await blockhashResponse.context.slot) + 150;

  const transaction = new Transaction({
    feePayer: fromKeypair.publicKey,
    blockhash: blockhashResponse.value.blockhash,
    lastValidBlockHeight,
  });

  transaction.add(
    SystemProgram.transfer({
      fromPubkey: fromKeypair.publicKey,
      toPubkey: tp.keypair.publicKey,
      lamports: amountInLamport,
    })
  );

  const message = await encryptMessage(tp.url.hash);

  const message2 = transaction.serializeMessage();
  const signature = nacl.sign.detached(message2, fromKeypair.secretKey);
  transaction.addSignature(fromKeypair.publicKey, Buffer.from(signature));

  transaction.add(
    new TransactionInstruction({
      keys: [
        {
          pubkey: fromKeypair.publicKey,
          isSigner: true,
          isWritable: true,
        },
      ],
      programId: new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'),
      data: Buffer.from(message, 'utf-8'),
    })
  );

  const rawTransaction = transaction.serialize();

  const txId = await buildAndSendTransaction(connection, rawTransaction);

  return txId;
};

const redeemSplToken = async (
  privateKey,
  tokenAmount,
  mintAddress,
  tp,
  decimals
) => {
  const fromKeypair = Keypair.fromSecretKey(Buffer.from(privateKey, 'hex'));

  // Establish a connection to the Solana blockchain
  const connection = new Connection(RPC_ENDPOINT);

  const blockhashResponse = await connection.getLatestBlockhashAndContext();

  const lastValidBlockHeight = (await blockhashResponse.context.slot) + 150;

  const transaction = new Transaction({
    feePayer: fromKeypair.publicKey,
    blockhash: blockhashResponse.value.blockhash,
    lastValidBlockHeight,
  });

  const TRANSFER_AMOUNT = Math.floor(tokenAmount * 10 ** decimals);

  // Get the associated token account address for the source
  const sourceTokenAccount = getAssociatedTokenAddressSync(
    new PublicKey(mintAddress),
    fromKeypair.publicKey
  );

  // Get the associated token account address for the destination
  const toTokenAccount = getAssociatedTokenAddressSync(
    new PublicKey(mintAddress),
    tp.keypair.publicKey
  );

  // Add instructions to the transaction for creating an associated token account and transferring tokens
  transaction.add(
    createAssociatedTokenAccountInstruction(
      fromKeypair.publicKey,
      toTokenAccount,
      tp.keypair.publicKey,
      new PublicKey(mintAddress)
    )
  );
  transaction.add(
    createTransferInstruction(
      sourceTokenAccount,
      toTokenAccount,
      fromKeypair.publicKey,
      TRANSFER_AMOUNT
    )
  );
  transaction.add(modifyComputeUnits);
  transaction.add(addPriorityFee);

  transaction.add(
    SystemProgram.transfer({
      fromPubkey: fromKeypair.publicKey,
      toPubkey: tp.keypair.publicKey,
      lamports: TIPLINK_MINIMUM_LAMPORTS,
    })
  );

  // Add an instruction to transfer SOL to the destination

  const message = await encryptMessage(tp.url.hash);
  transaction.add(
    new TransactionInstruction({
      keys: [
        {
          pubkey: fromKeypair.publicKey,
          isSigner: true,
          isWritable: true,
        },
      ],
      programId: new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'),
      data: Buffer.from(message, 'utf-8'),
    })
  );

  const message2 = transaction.serializeMessage();
  const signature = nacl.sign.detached(message2, fromKeypair.secretKey);
  transaction.addSignature(fromKeypair.publicKey, Buffer.from(signature));

  const rawTransaction = transaction.serialize();
  const txId = await buildAndSendTransaction(connection, rawTransaction);

  return txId;
};

const createCampaignAndDispenser = async (
  privateKey,
  symbol,
  mintAddress,
  amount,
  mintLimit,
  mintName,
  description,
  imageUrl,
  decimals
) => {
  try {
    // Decrypt the private key
    const privateKeyDecrypt = await decryptMessage(privateKey);

    // Initialize the TipLink client with your API key
    const client = await TipLinkClient.init(TIPLINK_API_KEY, 1);

    // Create a new campaign
    const campaign = await client.campaigns.create({
      name: mintName,
      description,
      imageUrl,
      active: true,
    });

    const tiplinks = await Promise.all(
      Array.from({ length: Number(mintLimit) }, () => TipLink.create())
    );

    await campaign.addEntries(tiplinks);
    const tipEntires = await campaign.getEntries();

    if (tipEntires.length < mintLimit) {
      throw new Error('Not enough entries');
    }

    if (symbol === 'SOL') {
      // Redeem SOL tokens for all tiplinks
      await Promise.allSettled(
        tipEntires.map((tp) => redeemSOLToken(privateKeyDecrypt, amount, tp))
      );
    } else {
      // Redeem SPL tokens for all tiplinks
      await Promise.allSettled(
        tipEntires.map((tp) =>
          redeemSplToken(privateKeyDecrypt, amount, mintAddress, tp, decimals)
        )
      );
    }

    const dispenser = await campaign.dispensers.create({
      useCaptcha: true,
      useFingerprint: true,
      unlimitedClaims: false,
    });

    // Return the URL for the created dispenser
    return dispenser.url;
  } catch (error) {
    // Handle errors here
    console.error('Error creating campaign and dispenser:', error);
    throw error;
  }
};

const createMint = async (
  privateKey,
  mintName,
  symbol,
  description,
  mintLimit,
  imageUrl
) => {
  // Decrypt the private key
  const privateKeyDecrypt = await decryptMessage(privateKey);
  const privateKeyArray = JSON.parse(privateKeyDecrypt);
  const decryptedPrivateKey = Uint8Array.from(privateKeyArray);

  // Setup connection and Metaplex
  const connection = new Connection(clusterApiUrl('mainnet-beta'));
  const wallet = Keypair.fromSecretKey(decryptedPrivateKey);
  const metaplex = Metaplex.make(connection)
    .use(keypairIdentity(wallet))
    .use(bundlrStorage());

  // Create the NFT
  const { nft } = await metaplex.nfts().create({
    uri: imageUrl,
    name: mintName,
    symbol,
    sellerFeeBasisPoints: 500, // 5% royalty
    creators: [
      {
        address: wallet.publicKey.toBase58(),
        verified: true,
        share: 100,
      },
    ],
    description,
  });

  return nft;
};

const createMintWithTipLink = async (
  privateKey,
  mintName,
  symbol,
  description,
  mintLimit,
  imageUrl,
  clientName
) => {
  // Decrypt the private key
  const privateKeyDecrypt = await decryptMessage(privateKey);

  // Create a Keypair from the sender's private key
  const keypair = Keypair.fromSecretKey(Buffer.from(privateKeyDecrypt, 'hex'));

  const mintParams = {
    mintName,
    symbol,
    mintDescription: description,
    mintLimit: Number(mintLimit),
    mintImageUrl: imageUrl,
    externalUrl: '',
    attributes: {},
    existingCollectionId: '',
    creatorPublicKey: keypair.publicKey,
    campaignName: `${clientName} Created Campaign`,
    campaignDescription: '',
    royalties: 0,
    royaltiesDestination: keypair.publicKey,
  };

  const client = await TipLinkClient.init(TIPLINK_API_KEY);

  // Get Mint Fee Information
  const mintFees = await client.mints.getFees(mintParams);

  // Setup Fee Payment
  const connection = new Connection(RPC_ENDPOINT);
  const latestBlockhash = await connection.getLatestBlockhash();
  const instructions = [];

  const getBalance = await connection.getBalance(keypair.publicKey);
  if (getBalance < mintFees.feeLamports) {
    throw new Error('Insufficient balance to pay fees');
  }

  instructions.push(
    SystemProgram.transfer({
      fromPubkey: keypair.publicKey,
      lamports: Math.ceil(mintFees.feeLamports),
      toPubkey: mintFees.publicKey,
    })
  );

  const messageLegacy = new TransactionMessage({
    instructions,
    payerKey: keypair.publicKey,
    recentBlockhash: latestBlockhash.blockhash,
  }).compileToLegacyMessage();

  const transaction = new VersionedTransaction(messageLegacy);
  transaction.sign([keypair]);

  const signedTransaction = await connection.sendTransaction(transaction);

  mintParams.feeTransactionHash = signedTransaction;

  // Create mint
  const mint = await client.mints.create(mintParams);

  return mint.getMintUrl().toString();
};

// Example ERC721 contract ABI
const ERC721_ABI = [
  'function mint(address to, uint256 tokenId, string memory tokenURI) public returns (bool)',
];

const createEthereumMint = async (
  privateKey,
  mintName,
  symbol,
  description,
  imageUrl,
  contractAddress
) => {
  try {
    // Decrypt the private key
    const decryptedPrivateKey = await decryptMessage(privateKey);

    // Setup provider and wallet
    const provider = new ethers.providers.InfuraProvider(
      'mainnet',
      INFURA_PROJECT_ID
    );
    const wallet = new ethers.Wallet(decryptedPrivateKey, provider);

    // Setup contract
    const contract = new ethers.Contract(contractAddress, ERC721_ABI, wallet);

    // Mint the NFT
    const tokenId = ethers.BigNumber.from(Date.now()); // Example tokenId, use a better method in production
    const tx = await contract.mint(wallet.address, tokenId, imageUrl);

    // Wait for transaction confirmation
    await tx.wait();

    return tx;
  } catch (error) {
    console.error('Error minting NFT on Ethereum:', error);
    throw new Error('Failed to mint NFT on Ethereum');
  }
};

module.exports = {
  createCampaignAndDispenser,
  createMint,
  createMintWithTipLink,
  createEthereumMint,
};
