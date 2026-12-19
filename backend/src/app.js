const express = require('express');
const morgan = require('morgan');
const helmet = require('helmet');
const cors = require('cors');
const RateLimit = require('express-rate-limit');

// Circular-dependency report. Development only: it walks every source file on
// boot, so it is skipped in production where it only slows down cold starts.
if (process.env.NODE_ENV !== 'production') {
  try {
    const madge = require('madge');
    madge('src/app.js')
      .then((res) => console.log(res.circular()))
      .catch((error) => console.warn('madge skipped:', error.message));
  } catch (error) {
    console.warn('madge unavailable:', error.message);
  }
}

const {
  processRequest,
  notFound,
  errorHandler,
} = require('./middlewares/index');

const dbConnect = require('./utils/db');
const { connectSupabaseDb } = require('./utils/pgDb');

// Now attempt to connect to database
dbConnect();

// Optional Supabase/Postgres (redeem pools). Never fatal: the call is skipped
// when SUPABASE_DB_HOST is empty, and connectSupabaseDb() handles its own
// connection errors when the host is set but unreachable.
if (process.env.SUPABASE_DB_HOST) {
  connectSupabaseDb().catch((error) => {
    console.error(
      'Optional Postgres init failed (non-fatal):',
      error.message || error
    );
  });
}

// include route modules
const { v1, v2, v4, v5, desktopV1, desktopV2, calendly } = require('./routes');

const app = express();

// Set trust proxy to 1 if behind a trusted proxy
app.set('trust proxy', 1);

// Unauthenticated liveness probe for the fleet gatekeeper / nginx / compose.
// Registered before the rate limiter and before every DB/Redis backed route, so
// it answers 200 even while MongoDB or Redis are still starting.
app.get('/api/health', (req, res) => {
  res.status(200).json({ ok: true });
});

// Rate limiting middleware
const limiter = RateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 300, // Limit each IP to 300 requests per window
  // eslint-disable-next-line no-unused-vars
  keyGenerator: (req, res) => {
    return req.headers['x-forwarded-for'] || req.connection.remoteAddress;
  },
});

app.use(limiter);

app.use(processRequest);
app.use(morgan(process.env.NODE_ENV === 'production' ? 'tiny' : 'dev'));
app.use(helmet());
app.use(cors());
app.use(express.json());
app.set('view engine', 'ejs');
app.use('/public', express.static('public'));
app.use('/uploads', express.static('uploads'));

// Define routes
app.get('/chat', (req, res) => {
  res.render('chat', { nonce: res.locals.nonce });
});

app.get('/', (req, res) => {
  res.json({
    message: '🦄🌈✨👋🌎🌍🌏✨🌈🦄 6',
  });
});

app.use('/api/v1/user', v1.user);
app.use('/api/v1/points', v1.points);
app.use('/api/v1/feed', v1.feed);
app.use('/api/v1/microsite', v1.microsite);
app.use('/api/v1/web', v1.web);
app.use('/api/v1/wallet', v1.wallet);
app.use('/api/v1/notification', v1.notification);
app.use('/api/v1/subscription', v1.subscription);

app.use('/api/v2/web', v2.web);
app.use('/api/v2/wallet', v2.wallet);
app.use('/api/v4/microsite', v4.microsite);
app.use('/api/v4/wallet', v4.wallet);
app.use('/api/v4/user', v4.user);
app.use('/xmtp', v1.xmtp);
app.use('/api/v5/wallet', v5.wallet);
app.use('/api/v5/microsite', v5.microsite);

app.use('/api/v1/desktop/microsite', desktopV1.microsite);
app.use('/api/v1/desktop/user', desktopV1.user);
app.use('/api/v1/desktop/nft', desktopV1.nft);
app.use('/api/v1/desktop/feed', desktopV1.feed);

app.use('/webhook/calendly', calendly);

app.use('/api/v2/desktop/user', desktopV2.user);
app.use('/api/v2/desktop/wallet', desktopV2.wallet);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
