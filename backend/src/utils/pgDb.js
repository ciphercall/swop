const { Pool } = require('pg');
const crypto = require('crypto');

// Optional Postgres (Supabase) pool used by the redeem-link feature. The
// connection is entirely optional: when SUPABASE_DB_HOST is not configured the
// pool is never created and every helper fails with a clean error instead of an
// unhandled rejection at boot.
const isConfigured = Boolean(process.env.SUPABASE_DB_HOST);

const pool = isConfigured
  ? new Pool({
      user: process.env.SUPABASE_DB_USER,
      host: process.env.SUPABASE_DB_HOST,
      database: process.env.SUPABASE_DB_NAME,
      password: process.env.SUPABASE_DB_PASSWORD,
      port: parseInt(process.env.SUPABASE_DB_PORT || '5432', 10),
      // Managed Postgres (Supabase) needs TLS; set SUPABASE_DB_SSL=false for a
      // plain local/private Postgres that does not terminate TLS.
      ssl:
        process.env.SUPABASE_DB_SSL === 'false'
          ? false
          : { rejectUnauthorized: false },
      connectionTimeoutMillis: parseInt(
        process.env.SUPABASE_DB_CONNECT_TIMEOUT_MS || '5000',
        10
      ),
      idleTimeoutMillis: 30000,
      max: 5,
    })
  : null;

if (pool) {
  // Without a listener an idle-client error is an unhandled 'error' event that
  // takes the whole process down.
  pool.on('error', (error) => {
    console.error(
      'Optional Postgres pool error (non-fatal):',
      error.message || error
    );
  });
}

async function getClient() {
  if (!pool) {
    throw new Error(
      'Optional Postgres (Supabase) database is not configured (SUPABASE_DB_HOST is empty)'
    );
  }
  try {
    return await pool.connect();
  } catch (error) {
    console.error(
      'Error connecting to optional Postgres database:',
      error.message || error
    );
    throw error;
  }
}

async function connectSupabaseDb() {
  if (!pool) {
    console.warn(
      'Optional Postgres (Supabase) database is not configured; redeem pools are disabled.'
    );
    return;
  }

  let client;
  try {
    client = await getClient();

    // Drop existing tables if they exist
    // await client.query(`
    //   DROP TABLE IF EXISTS redemptions;
    //   DROP TABLE IF EXISTS redemption_pools;
    // `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS redemption_pools (
      pool_id TEXT PRIMARY KEY,
      privy_user_id TEXT NOT NULL,
      total_amount BIGINT NOT NULL,
      remaining_amount BIGINT NOT NULL,
      token_name TEXT NOT NULL,
      token_symbol TEXT NOT NULL,
      token_mint TEXT NOT NULL,
      token_decimals INTEGER NOT NULL DEFAULT 6,
      tokens_per_wallet BIGINT NOT NULL,
      max_wallets INTEGER NOT NULL,
      temp_account_private_key TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create an index on privay_user_id for faster queries
    await client.query(`
      CREATE INDEX IF NOT EXISTS
      idx_redemption_pools_privy_user_id
      ON redemption_pools(privy_user_id)
    `);

    // Create redemptions table with BIGINT for amount
    await client.query(`
      CREATE TABLE IF NOT EXISTS redemptions (
        redemption_id TEXT PRIMARY KEY,
        pool_id TEXT NOT NULL,
        user_wallet TEXT NOT NULL,
        amount BIGINT NOT NULL,
        redeemed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (pool_id) REFERENCES
        redemption_pools(pool_id)
      )
    `);
  } catch (error) {
    // Never fatal: the API boots without this optional database.
    console.error('Error initializing optional Postgres database:', error.message || error);
  } finally {
    if (client) client.release();
  }
}

async function getRdeemptionPool(poolId) {
  let client;
  try {
    client = await getClient();
    const result = await client.query(
      'SELECT * FROM redemption_pools WHERE pool_id = $1',
      [poolId]
    );

    const row = result.rows[0];

    if (!row) {
      throw new Error('Redeemption pool not found');
    }

    return row;
  } catch (error) {
    console.error('Error getting redeemption pool:', error);
    throw error;
  } finally {
    if (client) client.release();
  }
}

function toTokenLamports(amount, decimals) {
  return Math.floor(amount * Math.pow(10, decimals));
}

async function createPool(data) {
  const {
    privyUserId,
    totalAmount,
    tokenName,
    tokenSymbol,
    tokenLogo,
    tokenMint,
    tempAccountPrivateKey,
    tokenDecimals,
    tokensPerWallet,
    maxWallets,
  } = data;

  let client;
  try {
    client = await getClient();
    const poolId = crypto.randomUUID();

    // convert amounts to lamports
    const totalAmountLamports = toTokenLamports(totalAmount, tokenDecimals);

    const tokensPerWalletLamports = toTokenLamports(
      tokensPerWallet,
      tokenDecimals
    );

    await client.query(
      `INSERT INTO redemption_pools(
        pool_id,  privy_user_id, total_amount,
        remaining_amount, token_name,
        token_symbol, token_logo, token_mint,
        token_decimals,
        tokens_per_wallet, max_wallets,
        temp_account_private_key
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        poolId,
        privyUserId,
        totalAmountLamports.toString(),
        totalAmountLamports.toString(), // remaining_amount starts equal to total_amount
        tokenName,
        tokenSymbol,
        tokenLogo,
        tokenMint,
        tokenDecimals,
        tokensPerWalletLamports.toString(),
        maxWallets,
        tempAccountPrivateKey,
      ]
    );

    return poolId;
  } catch (error) {
    console.error('Error creating redemption pool:', error);
    throw error;
  } finally {
    if (client) client.release();
  }
}

async function checkUserRedemption(poolId, userWallet) {
  let client;
  try {
    client = await getClient();
    const result = await client.query(
      `SELECT COALESCE(SUM(amount), 0) as total_redeemed
       FROM redemptions
       WHERE pool_id = $1 AND user_wallet = $2`,
      [poolId, userWallet]
    );
    return result.rows[0].total_redeemed;
  } catch (error) {
    console.error('Error checking user redemption:', error);
    throw error;
  } finally {
    if (client) client.release();
  }
}

async function checkPoolRedemption(poolId) {
  let client;
  try {
    client = await getClient();
    const result = await client.query(
      `SELECT redemption_id, user_wallet, amount, redeemed_at
       FROM redemptions
       WHERE pool_id = $1
       ORDER BY redeemed_at DESC`,
      [poolId]
    );
    return result.rows;
  } finally {
    if (client) client.release();
  }
}

async function recordRedeemption(
  poolId,
  maxWallet,
  tokensPerWallet,
  userWallet
) {
  let client;
  try {
    client = await getClient();
    await client.query('BEGIN');

    // Check total number of redemptions for this pool
    const redemptionsCount = await client.query(
      `SELECT COUNT(DISTINCT user_wallet) as count
       FROM redemptions
       WHERE pool_id = $1`,
      [poolId]
    );

    // Check if max wallets limit is reached
    if (redemptionsCount.rows[0].count >= maxWallet) {
      throw new Error('Maximum number of wallets reached for this pool');
    }

    // Update pool remaining amount
    const updateResult = await client.query(
      `UPDATE redemption_pools
       SET remaining_amount = remaining_amount - $1
       WHERE pool_id = $2 AND remaining_amount >= $1
       RETURNING *`,
      [tokensPerWallet, poolId]
    );

    if (updateResult.rowCount === 0) {
      throw new Error('Insufficient funds in pool');
    }

    // Record redemption
    await client.query(
      `INSERT INTO redemptions (
        redemption_id, pool_id, user_wallet, amount
      ) VALUES ($1, $2, $3, $4)`,
      [crypto.randomUUID(), poolId, userWallet, tokensPerWallet]
    );

    await client.query('COMMIT');
  } catch (error) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Error rolling back redemption:', rollbackError.message || rollbackError);
      }
    }
    console.error('Error recording redemption:', error);
    throw error;
  } finally {
    if (client) client.release();
  }
}

async function deleteRedeemLink({ privyUserId, poolId }) {
  let client;
  try {
    client = await getClient();
    await client.query('BEGIN');

    // Delete pool only if it belongs to the user
    const deleteResult = await client.query(
      `DELETE FROM redemption_pools
       WHERE pool_id = $1 AND privy_user_id = $2
       RETURNING *`,
      [poolId, privyUserId]
    );

    if (deleteResult.rowCount === 0) {
      throw new Error('Pool not found or unauthorized');
    }

    // Delete associated redemptions
    await client.query(
      `DELETE FROM redemptions
       WHERE pool_id = $1`,
      [poolId]
    );

    await client.query('COMMIT');
    return deleteResult.rows[0];
  } catch (error) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Error rolling back deleteRedeemLink:', rollbackError.message || rollbackError);
      }
    }
    console.error('Error deleting redeem link:', error);
    throw error;
  } finally {
    if (client) client.release();
  }
}

const redeemptionPools = async (privyUserId) => {
  let client;
  try {
    client = await getClient();
    const result = await client.query(
      `SELECT
        rp.*,
        COALESCE(COUNT(DISTINCT r.user_wallet), 0) as total_redemptions,
        COALESCE(SUM(r.amount), 0) as total_redeemed_amount
      FROM redemption_pools rp
      LEFT JOIN redemptions r ON rp.pool_id = r.pool_id
      WHERE rp.privy_user_id = $1
      GROUP BY rp.pool_id
      ORDER BY rp.created_at DESC`,
      [privyUserId]
    );

    return result.rows;
  } finally {
    if (client) client.release();
  }
};

module.exports = {
  connectSupabaseDb,
  getRdeemptionPool,
  createPool,
  checkUserRedemption,
  recordRedeemption,
  checkPoolRedemption,
  deleteRedeemLink,
  redeemptionPools,
};
