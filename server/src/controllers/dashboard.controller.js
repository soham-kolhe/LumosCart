import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';

/**
 * GET /api/dashboard/stats
 * Admin only: return captured payment totals separately from fulfilled sales,
 * refund_required order counts, and platform entity counts.
 * Pending orders are never counted as sales.
 */
export const getDashboardStats = async (_req, res) => {
  const [
    capturedAggregation,
    fulfilledAggregation,
    totalOrders,
    paidOrders,
    refundRequiredOrders,
    totalUsers,
    totalProducts,
  ] = await Promise.all([
    Order.aggregate([
      { $match: { paymentStatus: 'paid' } },
      { $group: { _id: null, totalPaise: { $sum: '$totalAmountPaise' } } },
    ]),
    Order.aggregate([
      {
        $match: {
          paymentStatus: 'paid',
          orderStatus: { $nin: ['refund_required', 'cancelled'] },
        },
      },
      { $group: { _id: null, totalPaise: { $sum: '$totalAmountPaise' } } },
    ]),
    Order.countDocuments(),
    Order.countDocuments({ paymentStatus: 'paid' }),
    Order.countDocuments({ orderStatus: 'refund_required' }),
    User.countDocuments(),
    Product.countDocuments(),
  ]);

  const capturedPaymentsPaise = capturedAggregation[0]?.totalPaise || 0;
  const fulfilledSalesPaise = fulfilledAggregation[0]?.totalPaise || 0;

  return res.status(200).json({
    status: 'success',
    stats: {
      capturedPaymentsPaise,
      capturedPaymentsInr: Number((capturedPaymentsPaise / 100).toFixed(2)),
      fulfilledSalesPaise,
      fulfilledSalesInr: Number((fulfilledSalesPaise / 100).toFixed(2)),
      totalPaidSalesPaise: fulfilledSalesPaise,
      totalPaidSalesInr: Number((fulfilledSalesPaise / 100).toFixed(2)),
      totalOrders,
      paidOrders,
      refundRequiredOrders,
      totalUsers,
      totalProducts,
    },
  });
};
