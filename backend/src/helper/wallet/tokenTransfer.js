const ethers = require('ethers');
const {
  Keypair,
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
  TransactionInstruction,
  ComputeBudgetProgram,
} = require('@solana/web3.js');
const {
  getOrCreateAssociatedTokenAccount,
  createTransferInstruction,
  getAssociatedTokenAddressSync,
  createAssociatedTokenAccountInstruction,
} = require('@solana/spl-token');
const nacl = require('tweetnacl');
const { ethereum, polygon, heliusURL } = require('../../utils/provider');
const contractAbi = require('../../utils/contractAbi');
const {
  getPriorityFeeEstimate,
} = require('../../utils/getPriorityFeeEstimate');

const { SOLANA_MAINNET_URL } = require('../../config');

const ethProvider = ethereum;
const polygonProvider = polygon;

const sendETH = async ({ privateKey, receiverAddress, tokenAmount }) => {
  try {
    const walletObj = new ethers.Wallet(privateKey, ethProvider);

    const transactionObject = {
      to: receiverAddress,
      value: ethers.utils.parseEther(tokenAmount.toString()),
    };

    const transferResult = await walletObj.sendTransaction(transactionObject);
    return transferResult;
  } catch (error) {
    console.log(error);
  }
};

const sendEthTokens = async ({
  contractAddress,
  tokenAmount,
  receiverAddress,
  privateKey,
  decimals,
}) => {
  const wallet = new ethers.Wallet(privateKey, ethProvider);

  const contract = new ethers.Contract(
    contractAddress,
    contractAbi,
    ethProvider
  );
  const walletSigner = contract.connect(wallet);

  const amountInWei = ethers.utils.parseUnits(tokenAmount.toString(), decimals);

  const transferResult = await walletSigner.transfer(
    receiverAddress,
    amountInWei
  );

  return transferResult;

  //await transferResult.wait();
};

const sendMatic = async ({
  privateKey,
  receiverAddress,
  tokenAmount,
  senderAddress,
}) => {
  try {
    const walletObj = new ethers.Wallet(privateKey, polygonProvider);
    const gasPriceInfo = await polygonProvider.getFeeData();
    const gasLimit = 1000000;
    const increasedMaxFeePerGas = gasPriceInfo.maxFeePerGas.mul(2);
    const transactionParameters = {
      from: senderAddress,
      to: receiverAddress,
      data: '0x',
      value: ethers.utils.parseEther(tokenAmount),
      gasLimit,
      gasPrice: increasedMaxFeePerGas.toNumber() * 10,
    };

    const transferResult = await walletObj.sendTransaction(
      transactionParameters
    );

    return transferResult;
  } catch (error) {
    console.log(error);
  }
};

const sendMaticTokens = async ({
  contractAddress,
  tokenAmount,
  receiverAddress,
  privateKey,
  decimals,
}) => {
  const wallet = new ethers.Wallet(privateKey, polygonProvider);
  const gasPriceInfo = await polygonProvider.getFeeData();

  const contract = new ethers.Contract(
    contractAddress,
    contractAbi,
    polygonProvider
  );
  const walletSigner = contract.connect(wallet);

  const amountInWei = ethers.utils.parseUnits(tokenAmount.toString(), decimals);

  const nonce = await polygonProvider.getTransactionCount(wallet.getAddress());

  const gasLimit = 1000000;
  const increasedMaxFeePerGas = gasPriceInfo.maxFeePerGas.mul(2);
  const tx = await walletSigner.transfer(receiverAddress, amountInWei, {
    nonce,
    gasLimit,
    gasPrice: increasedMaxFeePerGas.toNumber() * 10,
  });
  return tx;
};

// const sendSolana = async ({
//   solanaPrivateKey,
//   receiverAddress,
//   tokenAmount,
//   message,
//   isRedeem,
//   priorityLevel,
// }) => {
//   // Connect to the Solana cluster
//   const connection = new Connection(SOLANA_MAINNET_URL || '');

//   // Create a Keypair from the sender's private key
//   const fromKeypair = Keypair.fromSecretKey(
//     Buffer.from(solanaPrivateKey, 'hex')
//   );

//   // Create a PublicKey from the recipient's address
//   const toPublicKey = new PublicKey(receiverAddress);
//   const amount = Math.floor(tokenAmount * 10 ** 9);

//   // Get the recent blockhash
//   const recentBlockhash = await connection.getRecentBlockhash();

//   // Create a new transaction
//   const transaction = new Transaction().add(
//     SystemProgram.transfer({
//       fromPubkey: fromKeypair.publicKey,
//       toPubkey: toPublicKey,
//       lamports: amount, // Amount to transfer in lamports
//     })
//   );

//   if (isRedeem) {
//     // add memo instruction
//     transaction.add(
//       new TransactionInstruction({
//         keys: [
//           { pubkey: fromKeypair.publicKey, isSigner: true, isWritable: true },
//         ],
//         programId: new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'),
//         data: Buffer.from(message, 'utf-8'),
//       })
//     );
//   }

//   // Sign the transaction with the sender's private key and the recent blockhash
//   transaction.feePayer = fromKeypair.publicKey;
//   transaction.recentBlockhash = recentBlockhash.blockhash;
//   transaction.sign(fromKeypair);

//   let feeEstimate = { priorityFeeEstimate: 0 };
//   if (priorityLevel !== 'NONE') {
//     feeEstimate = await getPriorityFeeEstimate(transaction, priorityLevel);
//     const computePriceIx = ComputeBudgetProgram.setComputeUnitPrice({
//       microLamports: feeEstimate.priorityFeeEstimate,
//     });
//     transaction.add(computePriceIx);
//   }

//   // Send and confirm the transaction
//   const signature = await sendAndConfirmTransaction(
//     connection,
//     transaction,
//     [fromKeypair],
//     {
//       commitment: 'confirmed',
//       preflightCommitment: 'confirmed',
//     }
//   );
//   return signature;
// };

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

const sendSolana = async ({
  solanaPrivateKey,
  receiverAddress,
  tokenAmount,
  message,
  isRedeem,
}) => {
  // Connect to the Solana cluster
  const connection = new Connection(SOLANA_MAINNET_URL || '');

  // Create a Keypair from the sender's private key
  const fromKeypair = Keypair.fromSecretKey(
    Buffer.from(solanaPrivateKey, 'hex')
  );

  // Create a PublicKey from the recipient's address
  const toPublicKey = new PublicKey(receiverAddress);
  const amount = Math.floor(tokenAmount * 10 ** 9);

  const blockhashResponse = await connection.getLatestBlockhashAndContext();
  const lastValidBlockHeight = blockhashResponse.context.slot + 150;

  const transaction = new Transaction({
    feePayer: fromKeypair.publicKey,
    blockhash: blockhashResponse.value.blockhash,
    lastValidBlockHeight,
  }).add(
    SystemProgram.transfer({
      fromPubkey: fromKeypair.publicKey,
      toPubkey: toPublicKey,
      lamports: amount, // Amount to transfer in lamports
    })
  );

  const message1 = transaction.serializeMessage();
  const signature = nacl.sign.detached(message1, fromKeypair.secretKey);
  transaction.addSignature(fromKeypair.publicKey, Buffer.from(signature));

  if (isRedeem) {
    // add memo instruction
    transaction.add(
      new TransactionInstruction({
        keys: [
          { pubkey: fromKeypair.publicKey, isSigner: true, isWritable: true },
        ],
        programId: new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'),
        data: Buffer.from(message, 'utf-8'),
      })
    );
  }

  const rawTransaction = transaction.serialize();

  const txId = await buildAndSendTransaction(connection, rawTransaction);

  return txId;
};

const sendSolanaWithHelius = async ({
  solanaPrivateKey,
  receiverAddress,
  tokenAmount,
  message,
  isRedeem,
  priorityLevel,
}) => {
  const amount = Math.floor(tokenAmount * 10 ** 9);
  const connection = new Connection(heliusURL);
  const fromKeypair = Keypair.fromSecretKey(
    Buffer.from(solanaPrivateKey, 'hex')
  ); // Replace with your own private key
  const toPubkey = receiverAddress; // Replace with the public key that you want to send SOL to

  const transaction = new Transaction();
  const transferIx = SystemProgram.transfer({
    fromPubkey: fromKeypair.publicKey,
    toPubkey,
    lamports: amount,
  });
  transaction.add(transferIx);
  if (isRedeem) {
    // add memo instruction
    transaction.add(
      new TransactionInstruction({
        keys: [
          { pubkey: fromKeypair.publicKey, isSigner: true, isWritable: true },
        ],
        programId: new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'),
        data: Buffer.from(message, 'utf-8'),
      })
    );
  }
  transaction.recentBlockhash = (
    await connection.getLatestBlockhash()
  ).blockhash;

  transaction.sign(fromKeypair);

  let feeEstimate = { priorityFeeEstimate: 0 };
  if (priorityLevel !== 'NONE') {
    feeEstimate = await getPriorityFeeEstimate(transaction, priorityLevel);
    const computePriceIx = ComputeBudgetProgram.setComputeUnitPrice({
      microLamports: feeEstimate.priorityFeeEstimate,
    });
    transaction.add(computePriceIx);
  }

  try {
    const txid = await sendAndConfirmTransaction(connection, transaction, [
      fromKeypair,
    ]);
    console.log('Transaction confirmed:', txid);

    return txid;
  } catch (error) {
    console.error('Transaction failed:', error);
    return error;
  }
};

const sendSplTokens = async ({
  solanaPrivateKey,
  receiverAddress,
  tokenAmount,
  decimals,
  contractAddress,
  message,
  isRedeem,
}) => {
  const connection = new Connection(SOLANA_MAINNET_URL || '');

  const DESTINATION_WALLET = receiverAddress;
  const destinationPublicKey = new PublicKey(DESTINATION_WALLET);
  const MINT_ADDRESS = contractAddress;

  const TRANSFER_AMOUNT = Math.floor(tokenAmount * 10 ** decimals);

  const TIPLINK_MINIMUM_LAMPORTS = 4083560;
  const MEMO_PROGRAM_ID = new PublicKey(
    'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'
  );

  const fromKeypair = Keypair.fromSecretKey(
    Buffer.from(solanaPrivateKey, 'hex')
  );

  const blockhashResponse = await connection.getLatestBlockhashAndContext();

  const lastValidBlockHeight = (await blockhashResponse.context.slot) + 150;

  try {
    if (isRedeem) {
      const fromTokenAccount = getAssociatedTokenAddressSync(
        new PublicKey(MINT_ADDRESS),
        fromKeypair.publicKey
      );

      const toTokenAccount = getAssociatedTokenAddressSync(
        new PublicKey(MINT_ADDRESS),
        destinationPublicKey
      );

      const transaction = new Transaction({
        feePayer: fromKeypair.publicKey,
        blockhash: blockhashResponse.value.blockhash,
        lastValidBlockHeight,
      });

      transaction.add(
        createAssociatedTokenAccountInstruction(
          fromKeypair.publicKey,
          toTokenAccount,
          destinationPublicKey,
          new PublicKey(MINT_ADDRESS)
        ),
        createTransferInstruction(
          fromTokenAccount,
          toTokenAccount,
          fromKeypair.publicKey,
          TRANSFER_AMOUNT
        ),
        SystemProgram.transfer({
          fromPubkey: fromKeypair.publicKey,
          toPubkey: destinationPublicKey,
          lamports: TIPLINK_MINIMUM_LAMPORTS,
        })
      );

      transaction.add(
        new TransactionInstruction({
          keys: [
            {
              pubkey: fromKeypair.publicKey,
              isSigner: true,
              isWritable: true,
            },
          ],
          programId: MEMO_PROGRAM_ID,
          data: Buffer.from(message, 'utf-8'),
        })
      );

      const message2 = transaction.serializeMessage();
      const signature = nacl.sign.detached(message2, fromKeypair.secretKey);
      transaction.addSignature(fromKeypair.publicKey, Buffer.from(signature));

      const rawTransaction = transaction.serialize();
      const txId = await buildAndSendTransaction(connection, rawTransaction);

      return txId;
    }

    const sourceAccount = await getOrCreateAssociatedTokenAccount(
      connection,
      fromKeypair,
      new PublicKey(MINT_ADDRESS),
      fromKeypair.publicKey
    );

    const destinationAccount = await getOrCreateAssociatedTokenAccount(
      connection,
      fromKeypair,
      new PublicKey(MINT_ADDRESS),
      new PublicKey(DESTINATION_WALLET)
    );

    const tx = new Transaction({
      feePayer: fromKeypair.publicKey,
      blockhash: blockhashResponse.value.blockhash,
      lastValidBlockHeight,
    });

    tx.add(
      createTransferInstruction(
        sourceAccount.address,
        destinationAccount.address,
        fromKeypair.publicKey,
        TRANSFER_AMOUNT
      )
    );

    const message1 = tx.serializeMessage();
    const signature = nacl.sign.detached(message1, fromKeypair.secretKey);
    tx.addSignature(fromKeypair.publicKey, Buffer.from(signature));

    const rawTransaction = tx.serialize();

    const txId = await buildAndSendTransaction(connection, rawTransaction);

    return txId;
  } catch (error) {
    throw new Error('Transaction failed');
  }
};

module.exports = {
  sendETH,
  sendMatic,
  sendSolana,
  sendSplTokens,
  sendEthTokens,
  sendMaticTokens,
  sendSolanaWithHelius,
};
