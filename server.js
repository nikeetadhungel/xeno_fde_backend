require('dotenv').config();
const express = require('express');
const { PrismaClient } = require('@prisma/client');
const cors = require('cors');

const prisma = new PrismaClient();
const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

// Health Check
app.get('/', (req, res) => {
  res.json({ message: 'Xeno FDE backend is running 🚀' });
});

// Tenants
app.get('/tenants', async (req, res) => {
  try {
    const tenants = await prisma.tenant.findMany();
    res.json(tenants);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error fetching tenants" });
  }
});

app.post('/tenants', async (req, res) => {
  try {
    const { shopName } = req.body;
    let tenant = await prisma.tenant.findUnique({ where: { shopName } });
    if (!tenant) tenant = await prisma.tenant.create({ data: { shopName } });
    res.json(tenant);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error creating tenant" });
  }
});

// Customers
app.get('/customers/:tenantId', async (req, res) => {
  try {
    const customers = await prisma.customer.findMany({ where: { tenantId: req.params.tenantId } });
    res.json(customers);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error fetching customers" });
  }
});

app.post('/customers', async (req, res) => {
  try {
    const { tenantId, email, firstName, lastName } = req.body;
    const customer = await prisma.customer.create({ data: { tenantId, email, firstName, lastName } });
    res.json(customer);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error creating customer" });
  }
});

// Products
app.get('/products/:tenantId', async (req, res) => {
  try {
    const products = await prisma.product.findMany({ where: { tenantId: req.params.tenantId } });
    res.json(products);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error fetching products" });
  }
});

app.post('/products', async (req, res) => {
  try {
    const { tenantId, shopifyId, title, sku, price } = req.body;
    const product = await prisma.product.create({ data: { tenantId, shopifyId, title, sku, price } });
    res.json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error creating product" });
  }
});

// Orders
app.get('/orders/:tenantId', async (req, res) => {
  try {
    const orders = await prisma.order.findMany({
      where: { tenantId: req.params.tenantId },
      include: { items: true }
    });
    res.json(orders);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error fetching orders" });
  }
});

app.post('/orders', async (req, res) => {
  try {
    const { tenantId, shopifyId, customerId, totalPrice, currency, status, items } = req.body;
    const order = await prisma.order.create({
      data: {
        tenantId,
        shopifyId,
        customerId,
        totalPrice,
        currency,
        status,
        items: { create: items.map(i => ({ productId: i.productId, quantity: i.quantity, price: i.price })) }
      },
      include: { items: true }
    });
    res.json(order);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error creating order" });
  }
});

// Metrics
app.get('/metrics/summary/:tenantId', async (req, res) => {
  try {
    const tenantId = req.params.tenantId;
    const totalCustomers = await prisma.customer.count({ where: { tenantId } });
    const totalOrders = await prisma.order.count({ where: { tenantId } });
    const totalRevenueObj = await prisma.order.aggregate({ _sum: { totalPrice: true }, where: { tenantId } });
    res.json({
      totalCustomers,
      totalOrders,
      totalRevenue: totalRevenueObj._sum.totalPrice || 0
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error fetching metrics" });
  }
});

app.get('/metrics/orders-by-date/:tenantId', async (req, res) => {
  try {
    const tenantId = req.params.tenantId;
    const orders = await prisma.order.findMany({
      where: { tenantId },
      select: { createdAt: true, totalPrice: true }
    });
    const grouped = {};
    orders.forEach(order => {
      const date = order.createdAt.toISOString().split("T")[0];
      grouped[date] = (grouped[date] || 0) + order.totalPrice;
    });
    res.json(grouped);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error fetching orders by date" });
  }
});

app.get('/metrics/top-customers/:tenantId', async (req, res) => {
  try {
    const tenantId = req.params.tenantId;
    const topCustomers = await prisma.order.groupBy({
      by: ['customerId'],
      where: { tenantId, customerId: { not: null } },
      _sum: { totalPrice: true },
      orderBy: { _sum: { totalPrice: 'desc' } },
      take: 5
    });

    const customers = await Promise.all(
      topCustomers.map(async c => {
        const cust = await prisma.customer.findUnique({ where: { id: c.customerId } });
        return {
          customerId: c.customerId,
          name: cust ? `${cust.firstName || ''} ${cust.lastName || ''}`.trim() : "Unknown",
          email: cust?.email || "N/A",
          totalSpend: c._sum.totalPrice
        };
      })
    );

    res.json(customers);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error fetching top customers" });
  }
});

// Start Server
app.listen(PORT, () => console.log(`✅ Server running at http://localhost:${PORT}`));
