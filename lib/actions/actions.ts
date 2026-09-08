import { requireSessionModels } from "../session-server";

export const getTotalSales = async () => {
  const scope = await requireSessionModels();
  const { Customer, Order, WholesaleRequest, Product } = scope.models;
  const orders = await Order.find()
  const totalOrders = orders.length;
  const totalRevenue = orders.reduce((acc, order) => acc + order.totalAmount, 0)
  return { totalOrders, totalRevenue }
}

export const getTotalCustomers = async () => {
  const scope = await requireSessionModels();
  const { Customer, Order, WholesaleRequest, Product } = scope.models;
  const customers = await Customer.find()
  const totalCustomers = customers.length
  return totalCustomers
}

export const getTotalWholesaleRequests = async () => {
  const scope = await requireSessionModels();
  const { Customer, Order, WholesaleRequest, Product } = scope.models;
  const wholesaleRequests = await WholesaleRequest.find()
  const totalWholesaleRequests = wholesaleRequests.length
  return totalWholesaleRequests
}

export const getPendingWholesaleRequests = async () => {
  const scope = await requireSessionModels();
  const { Customer, Order, WholesaleRequest, Product } = scope.models;
  const pendingRequests = await WholesaleRequest.find({ status: "pending" })
  return pendingRequests.length
}

export const getProducts = async () => {
  const scope = await requireSessionModels();
  const { Customer, Order, WholesaleRequest, Product } = scope.models;
  const products = await Product.find().select('_id title wholesalePrice');
  return products;
}

export const getSalesPerMonth = async () => {
  const scope = await requireSessionModels();
  const { Customer, Order, WholesaleRequest, Product } = scope.models;
  const orders = await Order.find()

  const salesPerMonth = orders.reduce((acc, order) => {
    const monthIndex = new Date(order.createdAt).getMonth(); // 0 for Janruary --> 11 for December
    acc[monthIndex] = (acc[monthIndex] || 0) + order.totalAmount;
    // For June
    // acc[5] = (acc[5] || 0) + order.totalAmount (orders have monthIndex 5)
    return acc
  }, {})

  const graphData = Array.from({ length: 12}, (_, i) => {
    const month = new Intl.DateTimeFormat('en-US', { month: 'short' }).format(new Date(0, i))
    // if i === 5 => month = "Jun"
    return { name: month, sales: salesPerMonth[i] || 0 }
  })

  return graphData
}