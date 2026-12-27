/**
 * PixelMart independent local demo data initializer (NON-DESTRUCTIVE).
 *
 * What this script does:
 * - Creates missing local test accounts (admin/seller/buyer) with Better Auth-compatible
 *   user + credential account records.
 * - Ensures platform categories exist (append missing defaults only; no overwrite).
 * - Inserts missing original demo products (approved) for UI/filter/sort/pagination demos.
 *
 * What this script NEVER does:
 * - No deleteMany/deleteOne/dropCollection.
 * - No overwrite of existing users/sessions/orders/payments/reviews/products.
 * - No promotion of unrelated existing accounts.
 * - No fabricated paid orders/payments/genuine customer reviews/download histories.
 * - No production seeding.
 *
 * Usage:
 *   npm run init:data:dry
 *   npm run init:data
 *   npm run init:data:dry:dns   (when Node DNS SRV lookup needs opt-in workaround)
 *   npm run init:data:dns
 *
 * Required env (api/.env): MONGODB_URI, MONGODB_DB_NAME, INIT_ADMIN_PASSWORD,
 * INIT_SELLER_PASSWORD, INIT_BUYER_PASSWORD
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { hashPassword } from 'better-auth/crypto';

import { env } from '../config/env.js';
import {
  APPLICATION_STATUS,
  DEFAULT_CATEGORIES,
  PRODUCT_STATUS,
  ROLES,
  USER_STATUS,
  VERIFICATION_STATUS,
} from '../config/constants.js';
import { User } from '../models/User.js';
import { Product } from '../models/Product.js';

const args = new Set(process.argv.slice(2));
const getArgValue = (name) => {
  const idx = process.argv.indexOf(name);
  if (idx === -1) return null;
  return process.argv[idx + 1] ?? null;
};

const DRY_RUN = args.has('--dry-run');
const CONFIRM_DB = getArgValue('--confirm-db');
const HELP = args.has('--help') || args.has('-h');

const DEMO_ASSET_BASE_URL = (process.env.DEMO_ASSET_BASE_URL || process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/$/, '');

const TEST_ACCOUNTS = [
  {
    key: 'admin',
    name: 'PixelMart Local Admin',
    email: 'admin.local@pixelmart.test',
    passwordEnv: 'INIT_ADMIN_PASSWORD',
    role: ROLES.ADMIN,
    status: USER_STATUS.ACTIVE,
    store: { name: '', description: '', contactPhone: '', portfolioUrl: '', logo: '' },
    verification: { status: VERIFICATION_STATUS.NONE, legalName: '', businessType: '', documentUrl: '', contactPhone: '', submittedAt: null, reviewedAt: null, reviewedBy: null, rejectionReason: '' },
  },
  {
    key: 'seller',
    name: 'Northstar Pixel Studio',
    email: 'seller.local@pixelmart.test',
    passwordEnv: 'INIT_SELLER_PASSWORD',
    role: ROLES.SELLER,
    status: USER_STATUS.ACTIVE,
    store: {
      name: 'Northstar Pixel Studio',
      description: 'Original local test storefront for PixelMart development demos.',
      contactPhone: '',
      portfolioUrl: 'http://localhost:3000',
      logo: '',
    },
    verification: {
      status: VERIFICATION_STATUS.APPROVED,
      legalName: 'Northstar Pixel Studio (Local Test)',
      businessType: 'independent-creator',
      documentUrl: '',
      contactPhone: '',
      submittedAt: new Date('2026-01-01T00:00:00.000Z'),
      reviewedAt: new Date('2026-01-01T00:00:00.000Z'),
      reviewedBy: null,
      rejectionReason: '',
    },
  },
  {
    key: 'buyer',
    name: 'Local Test Buyer',
    email: 'buyer.local@pixelmart.test',
    passwordEnv: 'INIT_BUYER_PASSWORD',
    role: ROLES.BUYER,
    status: USER_STATUS.ACTIVE,
    store: { name: '', description: '', contactPhone: '', portfolioUrl: '', logo: '' },
    verification: { status: VERIFICATION_STATUS.NONE, legalName: '', businessType: '', documentUrl: '', contactPhone: '', submittedAt: null, reviewedAt: null, reviewedBy: null, rejectionReason: '' },
  },
];

const slugify = (value) => String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const localDemoImage = (slug) => ({
  url: `${DEMO_ASSET_BASE_URL}/demo/products/${slug}.svg`,
  publicId: null,
});

const NO_DOWNLOAD_KEY_PREFIX = 'LOCAL_TEST_NO_DOWNLOAD';
const TEST_PRODUCT_NOTE = 'Local test listing: no real downloadable file is attached. This product is for UI/catalog workflow demo only.';

const makeProduct = (def) => {
  const slug = slugify(def.name);
  const hasDiscount = def.discountPrice !== null && def.discountPrice !== undefined && def.discountPrice < def.price;
  return {
    name: def.name,
    slug,
    categorySlug: def.categorySlug,
    categoryName: def.categoryName,
    shortDescription: def.shortDescription,
    fullDescription: `${def.fullDescription}\n\n${TEST_PRODUCT_NOTE}`,
    thumbnail: localDemoImage(slug),
    previewImages: [localDemoImage(slug), localDemoImage(`${slug}-preview`)],
    file: {
      key: `${NO_DOWNLOAD_KEY_PREFIX}/${slug}`,
      name: `TEST-NO-DOWNLOAD-${slug}.${def.fileType}`,
      format: def.fileType,
      bytes: def.fileSize,
      uploadedAt: new Date('2026-01-02T00:00:00.000Z'),
    },
    price: def.price,
    discountPrice: hasDiscount ? def.discountPrice : null,
    effectivePrice: hasDiscount ? def.discountPrice : def.price,
    tags: Array.from(new Set([...(def.tags || []), 'local-test', 'no-download'])),
    fileType: def.fileType,
    fileSize: def.fileSize,
    status: PRODUCT_STATUS.APPROVED,
    rejectionReason: '',
    ratingAvg: 0,
    ratingCount: 0,
    totalSales: 0,
    updates: [],
    approvedAt: new Date('2026-01-02T00:00:00.000Z'),
  };
};

// 14 original local-test products (approved). No fabricated sales/reviews/payments.
const PRODUCT_DEFS = [
  {
    name: 'Orbit SaaS Launch Kit (Local Test)',
    categorySlug: 'website-templates',
    categoryName: 'Website Templates',
    shortDescription: 'A clean SaaS landing-page kit for local UI demos and catalog testing.',
    fullDescription: 'Orbit SaaS Launch Kit is an original demo template package for PixelMart local development. It includes hero, pricing, FAQ, and CTA section layouts for marketplace UI testing.',
    price: 3900,
    discountPrice: 2900,
    tags: ['saas', 'landing-page', 'tailwind'],
    fileType: 'zip',
    fileSize: 2457600,
  },
  {
    name: 'MonoBoard Admin Dashboard UI (Local Test)',
    categorySlug: 'ui-kits',
    categoryName: 'UI Kits',
    shortDescription: 'Admin dashboard UI kit for charts, tables, and settings screens.',
    fullDescription: 'MonoBoard Admin Dashboard UI is an original local-test UI kit with dashboard layouts, cards, and data table patterns for product listing and filter demos.',
    price: 4900,
    discountPrice: null,
    tags: ['dashboard', 'admin', 'figma'],
    fileType: 'fig',
    fileSize: 1887436,
  },
  {
    name: 'Pulse React Starter Pack (Local Test)',
    categorySlug: 'source-code',
    categoryName: 'Source Code',
    shortDescription: 'Starter source-code package for React app structure demos.',
    fullDescription: 'Pulse React Starter Pack is an original local-test source package intended for marketplace catalog and metadata demonstration. No production-ready download is bundled.',
    price: 5900,
    discountPrice: 4900,
    tags: ['react', 'starter', 'vite'],
    fileType: 'zip',
    fileSize: 3565158,
  },
  {
    name: 'Brand Grid Social Pack (Local Test)',
    categorySlug: 'graphics',
    categoryName: 'Graphics',
    shortDescription: 'Social media graphic templates for brand-consistent demo listings.',
    fullDescription: 'Brand Grid Social Pack is an original local-test graphics bundle for PixelMart demo catalogs, featuring social post and banner layout concepts.',
    price: 2400,
    discountPrice: null,
    tags: ['social', 'branding', 'templates'],
    fileType: 'psd',
    fileSize: 5242880,
  },
  {
    name: 'Storyline Vector Set (Local Test)',
    categorySlug: 'illustrations',
    categoryName: 'Illustrations',
    shortDescription: 'Vector illustration set for onboarding and empty-state demos.',
    fullDescription: 'Storyline Vector Set is an original local-test illustration collection for UI storytelling demos. It is used to validate category and product card rendering.',
    price: 3200,
    discountPrice: 2700,
    tags: ['vector', 'illustration', 'onboarding'],
    fileType: 'ai',
    fileSize: 1677721,
  },
  {
    name: 'Creator Launch eBook (Local Test)',
    categorySlug: 'ebooks',
    categoryName: 'E-books',
    shortDescription: 'A short e-book demo listing for digital product catalog flows.',
    fullDescription: 'Creator Launch eBook is an original local-test e-book listing for PixelMart development. It helps test e-book category, pricing, and metadata display.',
    price: 1900,
    discountPrice: null,
    tags: ['ebook', 'creator', 'guide'],
    fileType: 'pdf',
    fileSize: 1048576,
  },
  {
    name: 'Pitchcraft Slide System (Local Test)',
    categorySlug: 'presentation-templates',
    categoryName: 'Presentation Templates',
    shortDescription: 'Presentation slide system demo listing with clean layouts.',
    fullDescription: 'Pitchcraft Slide System is an original local-test presentation template listing. It is packaged as a demo ZIP metadata entry for category/filter validation.',
    price: 3400,
    discountPrice: null,
    tags: ['pitch-deck', 'slides', 'presentation'],
    fileType: 'zip',
    fileSize: 2831155,
  },
  {
    name: 'Motion Badge Pack (Local Test)',
    categorySlug: 'audio-video',
    categoryName: 'Audio & Video',
    shortDescription: 'Motion graphic badge pack demo listing for media category tests.',
    fullDescription: 'Motion Badge Pack is an original local-test media listing for PixelMart. It exists to validate audio-video category display and catalog pagination.',
    price: 2600,
    discountPrice: 2100,
    tags: ['motion', 'badges', 'video-assets'],
    fileType: 'zip',
    fileSize: 4194304,
  },
  {
    name: 'Nova Portfolio Template (Local Test)',
    categorySlug: 'website-templates',
    categoryName: 'Website Templates',
    shortDescription: 'Portfolio website template demo listing for creators.',
    fullDescription: 'Nova Portfolio Template is an original local-test website template listing with sections for projects, about, and contact. Useful for pagination and sorting demos.',
    price: 4200,
    discountPrice: null,
    tags: ['portfolio', 'template', 'responsive'],
    fileType: 'zip',
    fileSize: 3145728,
  },
  {
    name: 'FormFlow UI Components (Local Test)',
    categorySlug: 'ui-kits',
    categoryName: 'UI Kits',
    shortDescription: 'Form and input component kit for UI catalog testing.',
    fullDescription: 'FormFlow UI Components is an original local-test UI kit focused on forms, validation states, and input patterns for marketplace demos.',
    price: 2800,
    discountPrice: null,
    tags: ['forms', 'components', 'ui-kit'],
    fileType: 'fig',
    fileSize: 1572864,
  },
  {
    name: 'API Boilerplate Kit (Local Test)',
    categorySlug: 'source-code',
    categoryName: 'Source Code',
    shortDescription: 'Backend starter boilerplate listing for source-code category demos.',
    fullDescription: 'API Boilerplate Kit is an original local-test source-code listing used to test higher-price sorting and source-code filtering in PixelMart.',
    price: 6400,
    discountPrice: null,
    tags: ['api', 'backend', 'starter'],
    fileType: 'zip',
    fileSize: 4980736,
  },
  {
    name: 'Icon Nest Pack (Local Test)',
    categorySlug: 'graphics',
    categoryName: 'Graphics',
    shortDescription: 'Compact icon pack demo listing for low-price filter tests.',
    fullDescription: 'Icon Nest Pack is an original local-test graphics listing designed for low-price and discount filter scenarios in the marketplace UI.',
    price: 1800,
    discountPrice: 1500,
    tags: ['icons', 'graphics', 'pack'],
    fileType: 'zip',
    fileSize: 1310720,
  },
  {
    name: 'Founder Playbook PDF (Local Test)',
    categorySlug: 'ebooks',
    categoryName: 'E-books',
    shortDescription: 'Business playbook e-book listing for catalog and pagination demos.',
    fullDescription: 'Founder Playbook PDF is an original local-test e-book listing used to verify e-book category cards and pagination behavior.',
    price: 2100,
    discountPrice: null,
    tags: ['business', 'playbook', 'pdf'],
    fileType: 'pdf',
    fileSize: 2097152,
  },
  {
    name: 'Launch Metrics Deck (Local Test)',
    categorySlug: 'presentation-templates',
    categoryName: 'Presentation Templates',
    shortDescription: 'Metrics presentation deck demo listing for dashboard storytelling.',
    fullDescription: 'Launch Metrics Deck is an original local-test presentation listing for PixelMart demos. It supports category filtering, discount display, and pagination tests.',
    price: 3600,
    discountPrice: 3100,
    tags: ['metrics', 'deck', 'startup'],
    fileType: 'zip',
    fileSize: 2621440,
  },
];

const PRODUCTS = PRODUCT_DEFS.map(makeProduct);

function printHelp() {
  console.log(`PixelMart independent local data initializer (non-destructive)

Usage:
  node src/scripts/init-independent-data.js --dry-run
  node src/scripts/init-independent-data.js

Options:
  --dry-run            Read/check only. No database writes.
  --confirm-db <name>  Extra safety check: must match MONGODB_DB_NAME.
  --help               Show this help.

Required env vars (api/.env):
  MONGODB_URI
  MONGODB_DB_NAME
  INIT_ADMIN_PASSWORD
  INIT_SELLER_PASSWORD
  INIT_BUYER_PASSWORD

Safety:
  - Refuses in production.
  - Never deletes records/collections.
  - Never promotes unrelated existing accounts.
  - Never creates fake orders/payments/reviews/download histories.`);
}

function redactMongoUri(uri = '') {
  try {
    const u = new URL(uri);
    const protocol = u.protocol || 'mongodb:';
    const host = u.host || '(unknown-host)';
    const dbFromPath = u.pathname?.replace(/^\//, '') || '';
    return `${protocol}//<redacted>@${host}/${dbFromPath ? '<db-from-uri>' : ''}`;
  } catch {
    return '<invalid-mongo-uri-format>';
  }
}

function getPasswordFromEnv(name) {
  const value = process.env[name];
  if (typeof value !== 'string' || value.trim().length === 0) return null;
  return value;
}

async function ensureCredentialAccount({ db, userId, password, dryRun }) {
  const existing = await db.collection('account').findOne({ userId, providerId: 'credential' }, { projection: { _id: 1 } });
  if (existing) return { created: false, reason: 'credential-account-exists' };
  if (dryRun) return { created: true, reason: 'would-create-credential-account' };
  await db.collection('account').insertOne({
    _id: new mongoose.Types.ObjectId(),
    accountId: userId.toHexString(),
    providerId: 'credential',
    userId,
    password: await hashPassword(password),
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return { created: true, reason: 'created-credential-account' };
}

async function ensureTestAccount({ db, spec, dryRun }) {
  const password = getPasswordFromEnv(spec.passwordEnv);
  if (!password) {
    return { status: 'error', email: spec.email, role: spec.role, message: `Missing ${spec.passwordEnv} in api/.env` };
  }
  if (password.length < 6 || !/[A-Z]/.test(password) || !/[a-z]/.test(password)) {
    return { status: 'error', email: spec.email, role: spec.role, message: `${spec.passwordEnv} must be >=6 chars and include upper+lower case` };
  }

  const email = spec.email.toLowerCase();
  const existing = await db.collection('user').findOne({ email }, { projection: { _id: 1, role: 1, status: 1, name: 1 } });

  if (existing) {
    if (existing.role !== spec.role) {
      return {
        status: 'conflict',
        email,
        role: spec.role,
        message: `Existing user has role '${existing.role}', refusing to promote/change role`,
      };
    }
    const accountResult = await ensureCredentialAccount({ db, userId: existing._id, password, dryRun });
    return {
      status: 'skip',
      email,
      role: spec.role,
      message: accountResult.reason,
      userId: String(existing._id),
    };
  }

  if (dryRun) {
    return { status: 'planned', email, role: spec.role, message: 'would-create-user-and-credential-account' };
  }

  const _id = new mongoose.Types.ObjectId();
  const now = new Date();
  await db.collection('user').insertOne({
    _id,
    name: spec.name,
    email,
    emailVerified: true,
    image: null,
    role: spec.role,
    status: spec.status,
    phone: '',
    bio: '',
    wishlist: [],
    downloads: [],
    store: spec.store,
    verification: spec.verification,
    createdAt: now,
    updatedAt: now,
  });
  await db.collection('account').insertOne({
    _id: new mongoose.Types.ObjectId(),
    accountId: _id.toHexString(),
    providerId: 'credential',
    userId: _id,
    password: await hashPassword(password),
    createdAt: now,
    updatedAt: now,
  });

  return { status: 'created', email, role: spec.role, message: 'created-user-and-credential-account', userId: String(_id) };
}

async function ensurePlatformCategories({ db, adminUserId, dryRun }) {
  const admin = await db.collection('user').findOne({ _id: adminUserId }, { projection: { platform: 1 } });
  if (!admin) return { status: 'error', message: 'Admin user not found for platform bootstrap' };

  const existingCategories = Array.isArray(admin.platform?.categories) ? admin.platform.categories : [];
  const existingSlugs = new Set(existingCategories.map((c) => String(c?.slug || '').toLowerCase()));
  const missingDefaults = DEFAULT_CATEGORIES.filter((c) => !existingSlugs.has(c.slug));

  if (existingCategories.length === 0) {
    const categories = DEFAULT_CATEGORIES.map((category) => ({ _id: new mongoose.Types.ObjectId(), ...category, active: true }));
    if (dryRun) return { status: 'planned', message: `would-initialize platform.categories with ${categories.length} default categories` };
    await db.collection('user').updateOne({ _id: adminUserId }, { $set: { platform: { ...(admin.platform || {}), categories, coupons: Array.isArray(admin.platform?.coupons) ? admin.platform.coupons : [], messages: Array.isArray(admin.platform?.messages) ? admin.platform.messages : [] } } });
    return { status: 'created', message: `initialized platform.categories (${categories.length})` };
  }

  if (missingDefaults.length === 0) {
    return { status: 'skip', message: `platform.categories already present (${existingCategories.length}); no overwrite` };
  }

  const toAppend = missingDefaults.map((category) => ({ _id: new mongoose.Types.ObjectId(), ...category, active: true }));
  if (dryRun) return { status: 'planned', message: `would-append ${toAppend.length} missing default categories (no overwrite)` };
  await db.collection('user').updateOne(
    { _id: adminUserId },
    { $set: { 'platform.categories': [...existingCategories, ...toAppend] } },
  );
  return { status: 'created', message: `appended ${toAppend.length} missing categories` };
}

async function ensureProducts({ db, seller, dryRun }) {
  const results = [];
  for (const def of PRODUCTS) {
    const existing = await db.collection('products').findOne({ slug: def.slug }, { projection: { _id: 1, slug: 1, status: 1 } });
    if (existing) {
      results.push({ status: 'skip', slug: def.slug, message: 'product slug already exists' });
      continue;
    }

    const doc = {
      ...def,
      sellerId: seller._id,
      sellerName: seller.name || 'Northstar Pixel Studio',
      sellerStoreName: seller.store?.name || 'Northstar Pixel Studio',
      createdAt: new Date('2026-01-02T00:00:00.000Z'),
      updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    };

    // Validate via Mongoose model without saving (no DB write).
    const modelDoc = new Product(doc);
    await modelDoc.validate();

    if (dryRun) {
      results.push({ status: 'planned', slug: def.slug, message: 'would-insert product' });
      continue;
    }

    await db.collection('products').insertOne({ _id: new mongoose.Types.ObjectId(), ...doc });
    results.push({ status: 'created', slug: def.slug, message: 'inserted product' });
  }
  return results;
}

async function main() {
  if (HELP) {
    printHelp();
    return;
  }

  if (env.NODE_ENV === 'production' || env.isProd) {
    console.error('[init-data] Refusing to run in production.');
    process.exit(1);
  }

  const missingPasswords = TEST_ACCOUNTS.filter((a) => !getPasswordFromEnv(a.passwordEnv)).map((a) => a.passwordEnv);
  if (missingPasswords.length > 0) {
    console.error('[init-data] Missing required password env vars in api/.env:');
    for (const name of missingPasswords) console.error(`  - ${name}`);
    console.error('\nSet them locally in api/.env (do not commit, do not share). Then re-run.');
    process.exit(1);
  }

  // Validate password policy early (no values printed).
  for (const spec of TEST_ACCOUNTS) {
    const password = getPasswordFromEnv(spec.passwordEnv);
    if (password.length < 6 || !/[A-Z]/.test(password) || !/[a-z]/.test(password)) {
      console.error(`[init-data] ${spec.passwordEnv} does not meet policy (min 6 chars, upper+lower case).`);
      process.exit(1);
    }
  }

  if (!env.MONGODB_URI) {
    console.error('[init-data] MONGODB_URI is missing.');
    process.exit(1);
  }

  if (CONFIRM_DB && CONFIRM_DB !== env.MONGODB_DB_NAME) {
    console.error(`[init-data] --confirm-db (${CONFIRM_DB}) does not match MONGODB_DB_NAME (${env.MONGODB_DB_NAME}).`);
    process.exit(1);
  }

  console.log(`[init-data] mode=${DRY_RUN ? 'DRY_RUN' : 'WRITE'}`);
  console.log(`[init-data] target dbName=${env.MONGODB_DB_NAME}`);
  console.log(`[init-data] mongo uri=${redactMongoUri(env.MONGODB_URI)}`);
  console.log(`[init-data] demo asset base=${DEMO_ASSET_BASE_URL}`);
  console.log('[init-data] safety: non-destructive, no deletes, no role promotion for unrelated accounts, no fake orders/payments/reviews');

  await mongoose.connect(env.MONGODB_URI, { dbName: env.MONGODB_DB_NAME, serverSelectionTimeoutMS: 15_000 });
  const db = mongoose.connection.db;

  try {
    const accountResults = [];
    for (const spec of TEST_ACCOUNTS) {
      // eslint-disable-next-line no-await-in-loop
      const result = await ensureTestAccount({ db, spec, dryRun: DRY_RUN });
      accountResults.push(result);
      const icon = result.status === 'created' ? '+' : result.status === 'planned' ? '~' : result.status === 'skip' ? '=' : result.status === 'conflict' ? '!' : 'x';
      console.log(` [${icon}] account ${spec.role} ${spec.email} -> ${result.status}: ${result.message}`);
      if (result.status === 'error' || result.status === 'conflict') {
        throw new Error(`Account setup failed for ${spec.email}: ${result.message}`);
      }
    }

    const admin = await db.collection('user').findOne({ email: TEST_ACCOUNTS.find((a) => a.key === 'admin').email.toLowerCase() }, { projection: { _id: 1, email: 1, role: 1 } });
    const seller = await db.collection('user').findOne({ email: TEST_ACCOUNTS.find((a) => a.key === 'seller').email.toLowerCase() }, { projection: { _id: 1, email: 1, role: 1, name: 1, store: 1 } });
    const buyer = await db.collection('user').findOne({ email: TEST_ACCOUNTS.find((a) => a.key === 'buyer').email.toLowerCase() }, { projection: { _id: 1, email: 1, role: 1 } });

    if (!admin || !seller || !buyer) {
      if (DRY_RUN) {
        console.log('[init-data] dry-run note: some accounts do not exist yet; product/platform write simulation used intended accounts.');
      } else {
        throw new Error('Expected test accounts were not found after creation.');
      }
    }

    if (admin?._id) {
      const platformResult = await ensurePlatformCategories({ db, adminUserId: admin._id, dryRun: DRY_RUN });
      console.log(` [${platformResult.status === 'created' ? '+' : platformResult.status === 'planned' ? '~' : platformResult.status === 'skip' ? '=' : 'x'}] platform categories -> ${platformResult.status}: ${platformResult.message}`);
    }

    const sellerForProducts = seller || { _id: new mongoose.Types.ObjectId('000000000000000000000000'), name: 'Northstar Pixel Studio', store: { name: 'Northstar Pixel Studio' } };
    const productResults = await ensureProducts({ db, seller: sellerForProducts, dryRun: DRY_RUN });
    const counts = productResults.reduce((acc, r) => { acc[r.status] = (acc[r.status] || 0) + 1; return acc; }, {});
    console.log(`[init-data] products summary: ${JSON.stringify(counts)}`);
    for (const r of productResults) {
      const icon = r.status === 'created' ? '+' : r.status === 'planned' ? '~' : '=';
      console.log(` [${icon}] product ${r.slug} -> ${r.status}`);
    }

    console.log('\n[init-data] completed.');
    console.log(`[init-data] mode=${DRY_RUN ? 'DRY_RUN (no DB writes)' : 'WRITE (idempotent inserts only)'}`);
    console.log('[init-data] next: verify login for admin/seller/buyer, then test actual purchase/review workflows (no fabricated payments/reviews).');
  } finally {
    await mongoose.disconnect();
  }
}

main().catch(async (error) => {
  console.error('[init-data] failed:', error?.message || error);
  try { await mongoose.disconnect(); } catch {}
  process.exit(1);
});
