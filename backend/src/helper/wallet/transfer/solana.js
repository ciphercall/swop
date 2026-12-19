const {
  Keypair,
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  LAMPORTS_PER_SOL,
  TransactionInstruction,
  clusterApiUrl,
} = require('@solana/web3.js');
const nacl = require('tweetnacl');
const bs58 = require('bs58');
const {
  TOKEN_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountInstruction,
  getAssociatedTokenAddress,
  getOrCreateAssociatedTokenAccount,
  createTransferInstruction,
} = require('@solana/spl-token');
const {
  createMintWithTipLink,
  createCampaignAndDispenser,
} = require('../tiplink');

const { SOLANA_MAINNET_URL } = require('../../../config');

const sleep = async (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const buildAndSendTransaction = async (connection, rawTransaction) => {
  let txId;
  let isConfirmed = false;
  let retryCount = 0;

  while (!isConfirmed && retryCount < 20) {
    txId = await connection.sendRawTransaction(rawTransaction, {
      skipPreflight: true,
    });
    const signatureStatus = await connection.getSignatureStatus(txId);
    isConfirmed = signatureStatus.value;

    await sleep(500);
    retryCount += 1;

    if (!isConfirmed) {
      throw new Error('Transaction failed');
    }
  }

  return txId;
};

const sendSolanaToken = async ({
  solAddress,
  tokenAmount,
  solanaPrivateKey,
  receiverAddress,
  decimals,
  mint,
  message,
  isRedeem,
  tokenType,
}) => {
  console.log('SOLANA_MAINNET_URL', SOLANA_MAINNET_URL);
  const connection = new Connection(SOLANA_MAINNET_URL || '');
  const fromKeypair = Keypair.fromSecretKey(
    Buffer.from(solanaPrivateKey, 'hex')
  );
  const toPublicKey = new PublicKey(receiverAddress);

  const { lamportsPerSignature } = await connection.getRecentBlockhash();

  const lamportsPerSol = 10 ** 9; // 1 SOL = 1,000,000,000 lamports
  const fee = lamportsPerSignature / lamportsPerSol;

  const balanceInLamports = await connection.getBalance(
    new PublicKey(solAddress)
  );
  const balanceInSol = balanceInLamports / lamportsPerSol;

  if (balanceInSol < tokenAmount + fee) {
    throw new Error('Insufficient balance');
  }

  if (tokenType === 'native') {
    const amount = Math.floor(tokenAmount * lamportsPerSol);
    const blockhashResponse = await connection.getLatestBlockhashAndContext();
    const transaction = new Transaction({
      feePayer: fromKeypair.publicKey,
      blockhash: blockhashResponse.value.blockhash,
      lastValidBlockHeight: blockhashResponse.context.slot + 150,
    }).add(
      SystemProgram.transfer({
        fromPubkey: fromKeypair.publicKey,
        toPubkey: toPublicKey,
        lamports: amount,
      })
    );

    const signature = nacl.sign.detached(
      transaction.serializeMessage(),
      fromKeypair.secretKey
    );
    transaction.addSignature(fromKeypair.publicKey, Buffer.from(signature));

    if (isRedeem) {
      transaction.add(
        new TransactionInstruction({
          keys: [
            { pubkey: fromKeypair.publicKey, isSigner: true, isWritable: true },
          ],
          programId: new PublicKey(
            'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'
          ),
          data: Buffer.from(message, 'utf-8'),
        })
      );
    }

    const rawTransaction = transaction.serialize();
    return await buildAndSendTransaction(connection, rawTransaction);
  }

  const TRANSFER_AMOUNT = Math.floor(tokenAmount * 10 ** decimals);
  const sourceAccount = await getOrCreateAssociatedTokenAccount(
    connection,
    fromKeypair,
    new PublicKey(mint),
    fromKeypair.publicKey
  );
  const destinationAccount = await getOrCreateAssociatedTokenAccount(
    connection,
    fromKeypair,
    new PublicKey(mint),
    new PublicKey(receiverAddress)
  );

  const blockhashResponse = await connection.getLatestBlockhashAndContext();

  const transaction = new Transaction({
    feePayer: fromKeypair.publicKey,
    blockhash: blockhashResponse.value.blockhash,
    lastValidBlockHeight: blockhashResponse.context.slot + 150,
  }).add(
    createTransferInstruction(
      sourceAccount.address,
      destinationAccount.address,
      fromKeypair.publicKey,
      TRANSFER_AMOUNT
    )
  );

  const signature = nacl.sign.detached(
    transaction.serializeMessage(),
    fromKeypair.secretKey
  );
  transaction.addSignature(fromKeypair.publicKey, Buffer.from(signature));

  const rawTransaction = transaction.serialize();

  return await buildAndSendTransaction(connection, rawTransaction);
};

const redeemSolanaToken = async ({
  redeemType,
  privateKey,
  mintName,
  symbol,
  description,
  mintLimit,
  imageUrl,
  clientName,
  mintAddress,
  amount,
  decimals,
}) => {
  try {
    let result;

    result =
      redeemType === 'nft'
        ? await createMintWithTipLink(
            privateKey,
            mintName,
            symbol,
            description,
            mintLimit,
            imageUrl,
            clientName
          )
        : await createCampaignAndDispenser(
            privateKey,
            symbol,
            mintAddress,
            amount,
            mintLimit,
            mintName,
            description,
            imageUrl,
            decimals
          );

    return result;
  } catch (error) {
    throw new Error(error.message);
  }
};

const createWalletForTokenHolding = async (data) => {
  const { isNative, creator, tokenMint } = data;
  console.log('data', data);

  // Generate a new temporary account
  const tempAccount = Keypair.generate();

  // Store the private key in base58 format
  const tempAccountPrivateKey = bs58.encode(tempAccount.secretKey);

  // Create a transaction to fund the temporary account with SOL for fees
  const transaction = new Transaction().add(
    SystemProgram.transfer({
      fromPubkey: new PublicKey(creator),
      toPubkey: tempAccount.publicKey,
      lamports: LAMPORTS_PER_SOL / 1000, // 0.001 SOL for fees
    })
  );

  const connection = new Connection(SOLANA_MAINNET_URL || '');
  // const connection = new Connection(clusterApiUrl('devnet'));
  if (!isNative) {
    try {
      // For SPL tokens, create the associated token account for the temporary account
      const mintPubkey = new PublicKey(tokenMint);
      const tempTokenAccount = await getAssociatedTokenAddress(
        mintPubkey,
        tempAccount.publicKey,
        false,
        TOKEN_PROGRAM_ID,
        ASSOCIATED_TOKEN_PROGRAM_ID
      );

      // Add instruction to create the token account
      transaction.add(
        createAssociatedTokenAccountInstruction(
          new PublicKey(creator), // payer
          tempTokenAccount,
          tempAccount.publicKey,
          mintPubkey,
          TOKEN_PROGRAM_ID,
          ASSOCIATED_TOKEN_PROGRAM_ID
        )
      );

      // Get latest blockhash
      const { blockhash } = await connection.getLatestBlockhash();
      transaction.recentBlockhash = blockhash;
      transaction.feePayer = new PublicKey(creator);

      // Return the transaction for the frontend to sign and send
      const serializedTransaction = transaction
        .serialize({
          requireAllSignatures: false,
          verifySignatures: false,
        })
        .toString('base64');

      return {
        tempAddress: tempAccount.publicKey.toBase58(),
        serializedTransaction,
        tempAccountPrivateKey,
      };
    } catch (error) {
      console.error('Error creating token account:', error);
      throw new Error(error.message);
    }
  }

  // For SOL, just create the pool and return the funding transaction
  const { blockhash } = await connection.getLatestBlockhash();
  transaction.recentBlockhash = blockhash;
  transaction.feePayer = new PublicKey(creator);

  const serializedTransaction = transaction
    .serialize({
      requireAllSignatures: false,
      verifySignatures: false,
    })
    .toString('base64');

  return {
    tempAddress: tempAccount.publicKey.toBase58(),
    serializedTransaction,
    tempAccountPrivateKey,
  };
};

module.exports = {
  sendSolanaToken,
  redeemSolanaToken,
  createWalletForTokenHolding,
};
