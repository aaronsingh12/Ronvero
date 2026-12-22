import asyncHandler from '../middleware/asyncHandler.js';
import ApiError from '../utils/ApiError.js';
import Banner from '../models/Banner.js';
import Category from '../models/Category.js';
import Collection from '../models/Collection.js';
import Coupon from '../models/Coupon.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import Review from '../models/Review.js';
import Testimonial from '../models/Testimonial.js';
import User from '../models/User.js';

const RESULT_LIMIT = 8;

const matchAny = (fields, regex) => ({
  $or: fields.map((field) => ({ [field]: regex })),
});

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const searchAdminRecords = asyncHandler(async (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (query.length < 2 || query.length > 80) {
    throw new ApiError('Search must be between 2 and 80 characters', 400);
  }

  const regex = new RegExp(escapeRegex(query), 'i');
  const [matchingUsers, products] = await Promise.all([
    User.find(matchAny(['name', 'email', 'phone'], regex)).select('_id').limit(50),
    Product.find(matchAny(['name', 'sku', 'shortDescription', 'description', 'tags'], regex))
      .select('name sku shortDescription price discountPrice status')
      .sort('-createdAt')
      .limit(RESULT_LIMIT),
  ]);

  const orderConditions = [
    ...['orderNumber', 'status', 'paymentMethod', 'couponCode', 'orderItems.name', 'shippingAddress.fullName',
      'shippingAddress.phone', 'shippingAddress.line1', 'shippingAddress.line2', 'shippingAddress.city',
      'shippingAddress.state', 'shippingAddress.postalCode', 'shippingAddress.country'].map((field) => ({
      [field]: regex,
    })),
  ];
  if (matchingUsers.length) orderConditions.push({ user: { $in: matchingUsers.map((user) => user._id) } });

  const reviewConditions = [{ title: regex }, { comment: regex }];
  if (products.length) reviewConditions.push({ product: { $in: products.map((product) => product._id) } });
  if (matchingUsers.length) reviewConditions.push({ user: { $in: matchingUsers.map((user) => user._id) } });

  const [
    orders,
    categories,
    collections,
    reviews,
    coupons,
    banners,
    testimonials,
  ] = await Promise.all([
    Order.find({ $or: orderConditions })
      .select('orderNumber user shippingAddress totalPrice status createdAt')
      .populate('user', 'name email')
      .sort('-createdAt')
      .limit(RESULT_LIMIT),
    Category.find(matchAny(['name', 'subtitle', 'description'], regex))
      .select('name slug description isActive')
      .sort('-createdAt')
      .limit(RESULT_LIMIT),
    Collection.find(matchAny(['name', 'tagline', 'description'], regex))
      .select('name slug tagline isActive')
      .sort('-createdAt')
      .limit(RESULT_LIMIT),
    Review.find({ $or: reviewConditions })
      .select('title comment rating createdAt product user')
      .populate('product', 'name')
      .populate('user', 'name')
      .sort('-createdAt')
      .limit(RESULT_LIMIT),
    Coupon.find(matchAny(['code', 'description'], regex))
      .select('code description discountType discountValue isActive')
      .sort('-createdAt')
      .limit(RESULT_LIMIT),
    Banner.find(matchAny(['title', 'subtitle', 'eyebrow', 'position'], regex))
      .select('title subtitle position isActive')
      .sort('-createdAt')
      .limit(RESULT_LIMIT),
    Testimonial.find(matchAny(['name', 'role', 'location', 'message'], regex))
      .select('name role location message isActive')
      .sort('-createdAt')
      .limit(RESULT_LIMIT),
  ]);

  res.json({
    success: true,
    results: { orders, products, categories, collections, reviews, coupons, banners, testimonials },
  });
});
