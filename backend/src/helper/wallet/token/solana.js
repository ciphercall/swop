const axios = require('axios');
const fs = require('fs');
const bs58 = require('bs58');
const {
  PublicKey,
  Connection,
  Keypair,
  SystemProgram,
  Transaction,
} = require('@solana/web3.js');
const {
  TOKEN_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountInstruction,
  getAssociatedTokenAddress,
  createTransferInstruction,
} = require('@solana/spl-token');
const { getDataFromRedis, setDataInRedis } = require('../../../utils/redis');
const { getAllTokenDataFromCoinRanking } = require('./coinranking');

const { HELIUS_API_KEY, SOLANA_MAINNET_URL } = require('../../../config');

const nativeTokensMetadata = {
  name: 'Solana',
  symbol: 'SOL',
  decimals: 9,
  color: '#66F9A1',
};

const getSplTokens = async (address, iconBaseUrl) => {
  if (!address) return [];

  try {
    const publickey = new PublicKey(address);
    const connection = new Connection(SOLANA_MAINNET_URL, 'confirmed');

    const balance = await connection.getBalance(publickey);
    const formatBalance = balance / 10 ** nativeTokensMetadata.decimals;

    const nativeToken = {
      contractAddress: null,
      balance: parseFloat(formatBalance).toFixed(2),
      metadata: {
        ...nativeTokensMetadata,
        logo: `${iconBaseUrl}${nativeTokensMetadata.symbol}.png`,
      },
      network: 'solana',
      tokenType: 'native',
    };

    const tokenAccounts = await connection.getParsedTokenAccountsByOwner(
      publickey,
      {
        programId: new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'),
      }
    );

    const tokenAccountDetails = tokenAccounts.value.map((item) => {
      const { info } = item.account.data.parsed;
      if (info.tokenAmount.decimals > 0) {
        return {
          mint: info.mint,
          amount: info.tokenAmount.amount,
        };
      }
      return null;
    });

    const filteredTokens = tokenAccountDetails.filter(Boolean);

    const tokens = await Promise.all(
      filteredTokens.map(async ({ mint, amount }) => {
        const tokenData = await tokenMetadata(900, mint);
        if (tokenData) {
          const { token_info, content } = tokenData;
          let logo = content.links.image;
          if (
            fs.existsSync(
              `./public/crypto-icons/${content.metadata.symbol.toUpperCase()}.png`
            )
          ) {
            logo = `${iconBaseUrl}${content.metadata.symbol.toUpperCase()}.png`;
          }
          return {
            contractAddress: mint,
            balance: amount / 10 ** token_info.decimals,
            metadata: {
              name: content.metadata.name,
              symbol: content.metadata.symbol,
              logo: logo,
              decimals: token_info.decimals,
            },
            network: 'solana',
            tokenType: 'spl',
          };
        }
      })
    );

    const allTokens = [nativeToken, ...tokens];

    const tokenInfos = await getAllTokenDataFromCoinRanking(allTokens);

    return tokenInfos;
  } catch (error) {
    console.error('Error fetching token balances', error);
    return [];
  }
};

const tokenMetadata = async (chainId, contractAddress) => {
  if (!contractAddress) return {};
  const key = `tokenMetadata:${chainId}:${contractAddress}`;
  const cachedData = await getDataFromRedis(key);
  if (cachedData) {
    return JSON.parse(cachedData);
  }

  try {
    const data = JSON.stringify({
      jsonrpc: '2.0',
      method: 'getAsset',
      id: 'my-id',
      params: {
        id: contractAddress,
      },
    });

    const options = {
      method: 'POST',
      url: `https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`,
      data,
    };

    const response = await axios(options);
    const { result } = response.data;

    if (result) {
      await setDataInRedis(key, result);
    }

    return result;
  } catch (error) {
    console.error('Error fetching token metadata', error);
    return {};
  }
};

const redeem = async ({ userWallet, amount, privateKey, tokenMint }) => {
  try {
    const connection = new Connection(SOLANA_MAINNET_URL || '');
    const decodedPrivateKey = bs58.decode(privateKey);
    const tempAccountKeypair = Keypair.fromSecretKey(
      Uint8Array.from(decodedPrivateKey)
    );

    // Check wallet balance first
    const walletBalance = await connection.getBalance(
      tempAccountKeypair.publicKey
    );
    console.log('wallet balance', walletBalance);
    const LAMPORTS_FOR_FEES = 5000; // Reserve some lamports for transaction fees

    console.log(' amount + LAMPORTS_FOR_FEES', amount + LAMPORTS_FOR_FEES);

    if (!tokenMint) {
      // For SOL transfers, adjust amount if insufficient balance
      if (walletBalance < amount + LAMPORTS_FOR_FEES) {
        amount = Math.max(0, walletBalance - LAMPORTS_FOR_FEES);
        if (amount <= 0) {
          throw new Error('Insufficient SOL balance to cover transaction fees');
        }
      }
    }

    const transaction = new Transaction();

    if (!tokenMint) {
      transaction.add(
        SystemProgram.transfer({
          fromPubkey: tempAccountKeypair.publicKey,
          toPubkey: new PublicKey(userWallet),
          lamports: amount,
        })
      );
    } else {
      // Handle SPL token transfer
      const mintPubkey = new PublicKey(tokenMint);
      const userPubkey = new PublicKey(userWallet);

      // Get the token accounts
      const userTokenAccount = await getAssociatedTokenAddress(
        mintPubkey,
        userPubkey,
        false,
        TOKEN_PROGRAM_ID,
        ASSOCIATED_TOKEN_PROGRAM_ID
      );

      const tempTokenAccount = await getAssociatedTokenAddress(
        mintPubkey,
        tempAccountKeypair.publicKey,
        false,
        TOKEN_PROGRAM_ID,
        ASSOCIATED_TOKEN_PROGRAM_ID
      );

      // Check if user's token account exists, if not add creation instruction
      const userAccountInfo = await connection.getAccountInfo(userTokenAccount);
      if (!userAccountInfo) {
        transaction.add(
          createAssociatedTokenAccountInstruction(
            tempAccountKeypair.publicKey, // payer
            userTokenAccount,
            userPubkey,
            mintPubkey,
            TOKEN_PROGRAM_ID,
            ASSOCIATED_TOKEN_PROGRAM_ID
          )
        );
      }

      // Add transfer instruction
      transaction.add(
        createTransferInstruction(
          tempTokenAccount,
          userTokenAccount,
          tempAccountKeypair.publicKey,
          amount,
          [],
          TOKEN_PROGRAM_ID
        )
      );
    }

    const { blockhash } = await connection.getLatestBlockhash();
    transaction.recentBlockhash = blockhash;
    transaction.feePayer = tempAccountKeypair.publicKey;
    transaction.sign(tempAccountKeypair);

    const signature = await connection.sendRawTransaction(
      transaction.serialize(),
      { skipPreflight: false }
    );

    // Replace the simple confirmation with more robust options
    await connection.confirmTransaction(
      {
        signature,
        blockhash: transaction.recentBlockhash,
        lastValidBlockHeight: (
          await connection.getLatestBlockhash()
        ).lastValidBlockHeight,
      },
      'confirmed'
    );

    // Even if confirmation times out, return signature since transaction might have succeeded
    return {
      signature,
      status: 'sent',
      message:
        'Transaction sent. Please check the signature on Solana Explorer.',
    };
  } catch (error) {
    console.error('Error redeeming tokens:', error);
    if (error.constructor.name === 'TransactionExpiredTimeoutError') {
      // If it's a timeout error, return the signature anyway since tx might have succeeded
      return {
        signature: error.signature,
        status: 'unknown',
        message:
          'Transaction sent but confirmation timed out. Please check the signature on Solana Explorer.',
      };
    }
    throw error;
  }
};

const getAllSPLTokensOwnedByAnAddress = async (address) => {
  if (!address) return [];

  try {
    const publickey = new PublicKey(address);
    const connection = new Connection(SOLANA_MAINNET_URL, 'confirmed');

    const balance = await connection.getBalance(publickey);
    const formatBalance = balance / 10 ** nativeTokensMetadata.decimals;

    const nativeToken = {
      contractAddress: null,
      balance: parseFloat(formatBalance).toFixed(2),
      network: 'solana',
      type: 'native',
      symbol: 'SOL',
    };

    const tokenAccounts = await connection.getParsedTokenAccountsByOwner(
      publickey,
      {
        programId: new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'),
      }
    );

    const tokenAccountDetails = tokenAccounts.value.map((item) => {
      const { info } = item.account.data.parsed;
      if (info.tokenAmount.decimals > 0) {
        return {
          mint: info.mint,
          amount: info.tokenAmount.amount,
        };
      }
      return null;
    });

    const filteredTokens = tokenAccountDetails.filter(Boolean);

    const tokens = await Promise.all(
      filteredTokens.map(async ({ mint, amount }) => {
        const tokenData = await tokenMetadata(900, mint);
        if (tokenData) {
          const { token_info, content } = tokenData;

          return {
            contractAddress: mint,
            balance: amount / 10 ** token_info.decimals,
            symbol: content.metadata.symbol,
            decimals: token_info.decimals,
            network: 'solana',
            tokenType: 'spl',
          };
        }
      })
    );

    const allTokens = [nativeToken, ...tokens];

    return allTokens.filter((token) => parseFloat(token.balance) > 0);
  } catch (error) {
    console.error('Error fetching token balances', error);
    return [];
  }
};
module.exports = {
  getSplTokens,
  redeem,
  getAllSPLTokensOwnedByAnAddress,
};
