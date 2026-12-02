import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';

/**
 * GET /api/dashboard/stats
 * Admin only: return aggregate sales (verified paid orders only), order, user, and product counts.
 */
export const getDashboardStats = async (_req, res) => {
  const [salesAggregation, totalOrders, paidOrders, totalUsers, totalProducts] =
    await Promise.all([
      Order.aggregate([
        { $match: { paymentStatus: 'paid' } },
        { $group: { _id: null, totalPaidSalesPaise: { $sum: '$totalAmountPaise' } } },
      ]),
      Order.countDocuments(),
      Order.countDocuments({ paymentStatus: 'paid' }),
      User.countDocuments(),
      Product.countDocuments(),
    ]);

  const totalPaidSalesPaise = salesAggregation[0]?.totalPaidSalesPaise || 0;

  return res.status(200).json({
    status: 'success',
    stats: {
      totalPaidSalesPaise,
      totalPaidSalesInr: Number((totalPaidSalesPaise / 100).toFixed(2)),
      totalOrders,
      paidOrders,
      totalUsers,
      totalProducts,
    },
  });
};
