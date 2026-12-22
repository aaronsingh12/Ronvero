import Notification from '../models/Notification.js';
import Product from '../models/Product.js';

const DEFAULT_LOW_STOCK_THRESHOLD = 20;
const DEFAULT_DEDUPE_WINDOW_MS = 30 * 60 * 1000;

export const createAdminNotification = async (payload, options = {}) => {
  try {
    const metadata = { ...(payload.metadata || {}) };

    if (options.dedupeKey) {
      const since = new Date(Date.now() - (options.dedupeWindowMs || DEFAULT_DEDUPE_WINDOW_MS));
      const existing = await Notification.exists({
        read: false,
        'metadata.dedupeKey': options.dedupeKey,
        createdAt: { $gte: since },
      });

      if (existing) return null;
      metadata.dedupeKey = options.dedupeKey;
    }

    return await Notification.create({ ...payload, metadata });
  } catch (error) {
    console.error('Admin notification failed:', error.message);
    return null;
  }
};

export const getProductTotalStock = (product) => {
  if (!product?.sizes?.length) return 0;
  return product.sizes.reduce((sum, size) => sum + Number(size.stock || 0), 0);
};

const hasInventoryAlert = (productId, alertKind, metadata = {}) =>
  Notification.exists({
    type: 'inventory',
    entityId: productId,
    'metadata.alertKind': alertKind,
    ...Object.fromEntries(Object.entries(metadata).map(([key, value]) => [`metadata.${key}`, value])),
  });

export const notifyProductInventory = async (product, previousProduct = null, isNewProduct = false) => {
  const totalStock = getProductTotalStock(product);
  const productId = product._id;
  const threshold = Number.isInteger(product.lowStockThreshold)
    ? product.lowStockThreshold
    : DEFAULT_LOW_STOCK_THRESHOLD;
  const previousThreshold = Number.isInteger(previousProduct?.lowStockThreshold)
    ? previousProduct.lowStockThreshold
    : DEFAULT_LOW_STOCK_THRESHOLD;

  if (totalStock === 0) {
    if (
      (!previousProduct || getProductTotalStock(previousProduct) === 0) &&
      (await hasInventoryAlert(productId, 'product-out-of-stock'))
    ) {
      return null;
    }

    return createAdminNotification(
      {
        type: 'inventory',
        title: `${product.name} is out of stock`,
        message: 'All sizes are out of stock. Add stock or move the product to draft.',
        severity: 'critical',
        entityType: 'Product',
        entityId: productId,
        metadata: { totalStock, lowStockThreshold: threshold, alertKind: 'product-out-of-stock' },
      },
      { dedupeKey: `product:${productId}:out-of-stock`, dedupeWindowMs: 12 * 60 * 60 * 1000 }
    );
  }

  const previousSizes = new Map(
    (previousProduct?.sizes || []).map((size) => [String(size.value).toLowerCase(), Number(size.stock || 0)])
  );
  const alerts = [];

  for (const size of product.sizes || []) {
    const sizeName = String(size.value);
    const sizeKey = sizeName.toLowerCase();
    const stock = Number(size.stock || 0);
    const previousStock = previousSizes.get(sizeKey);
    const isOutOfStockTransition =
      stock === 0 &&
      (previousStock === undefined ? Boolean(previousProduct) || isNewProduct : previousStock > 0);
    const crossedLowStockThreshold =
      threshold > 0 &&
      stock > 0 &&
      stock <= threshold &&
      (previousStock === undefined ? Boolean(previousProduct) || isNewProduct : previousStock > previousThreshold);

    const existingOutOfStockAlert =
      stock === 0 &&
      !isOutOfStockTransition &&
      (await hasInventoryAlert(productId, 'size-out-of-stock', { sizeKey }));
    if (isOutOfStockTransition || (stock === 0 && !existingOutOfStockAlert)) {
      alerts.push(
        createAdminNotification(
          {
            type: 'inventory',
            title: `${product.name} — size ${sizeName} is out of stock`,
            message: `No units remain in size ${sizeName}.`,
            severity: 'warning',
            entityType: 'Product',
            entityId: productId,
            metadata: {
              alertKind: 'size-out-of-stock',
              size: sizeName,
              sizeKey,
              sizeStock: stock,
              totalStock,
              lowStockThreshold: threshold,
            },
          },
          {
            dedupeKey: `product:${productId}:size:${sizeName.toLowerCase()}:out-of-stock`,
            dedupeWindowMs: 12 * 60 * 60 * 1000,
          }
        )
      );
    } else if (
      threshold > 0 &&
      stock > 0 &&
      stock <= threshold &&
      (crossedLowStockThreshold ||
        !(await hasInventoryAlert(productId, 'low-stock', { sizeKey, lowStockThreshold: threshold })))
    ) {
      alerts.push(
        createAdminNotification(
          {
            type: 'inventory',
            title: `${product.name} — size ${sizeName} is low on stock`,
            message: `Only ${stock} units remain in size ${sizeName}. Alert limit: ${threshold}.`,
            severity: 'warning',
            entityType: 'Product',
            entityId: productId,
            metadata: {
              alertKind: 'low-stock',
              size: sizeName,
              sizeKey,
              sizeStock: stock,
              totalStock,
              lowStockThreshold: threshold,
            },
          },
          {
            dedupeKey: `product:${productId}:size:${sizeName.toLowerCase()}:low-stock`,
            dedupeWindowMs: 12 * 60 * 60 * 1000,
          }
        )
      );
    }
  }

  return Promise.all(alerts);
};

export const reconcileInventoryNotifications = async () => {
  const products = await Product.find().select('name sizes lowStockThreshold');
  await Promise.all(products.map((product) => notifyProductInventory(product)));
};
