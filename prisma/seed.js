import { PrismaClient } from '@prisma/client';
import { logger } from '../dist/middleware/logger.middleware.js';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();
const SALT_ROUNDS = 10;

async function main() {
  // Prevent running in production
  if (process.env.NODE_ENV === 'production') {
    logger.error('Seed script cannot run in production environment');
    process.exit(1);
  }

  logger.info('Starting database seed');

  // Clear existing data only if flag is set
  const shouldClearData = process.env.SEED_CLEAR_DATA === 'true';
  
  if (shouldClearData) {
    logger.info('Clearing existing data');
    await prisma.orderItem.deleteMany();
    await prisma.order.deleteMany();
    await prisma.product.deleteMany();
    await prisma.user.deleteMany();
    logger.info('Existing data cleared');
  } else {
    logger.info('Skipping data clear (set SEED_CLEAR_DATA=true to clear existing data)');
  }

  // Create admin user
  const adminPasswordHash = await bcrypt.hash('admin123', SALT_ROUNDS);
  const adminUser = await prisma.user.create({
    data: {
      email: 'admin@example.com',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
    },
  });

  logger.info('Admin user created', {
    email: adminUser.email,
    role: adminUser.role,
    password: 'admin123', // Log password for development only
  });

  // Create customer users
  const customerPasswordHash = await bcrypt.hash('customer123', SALT_ROUNDS);
  
  const customer1 = await prisma.user.create({
    data: {
      email: 'customer1@example.com',
      passwordHash: customerPasswordHash,
      role: 'CUSTOMER',
    },
  });

  const customer2 = await prisma.user.create({
    data: {
      email: 'customer2@example.com',
      passwordHash: customerPasswordHash,
      role: 'CUSTOMER',
    },
  });

  logger.info('Customer users created', {
    count: 2,
    password: 'customer123', // Log password for development only
    emails: [customer1.email, customer2.email],
  });

  // Create 5 products
  const products = await Promise.all([
    prisma.product.create({
      data: {
        name: 'Wireless Mouse',
        price: 29.99,
        stock: 100,
        sellerId: 'seller-001',
      },
    }),
    prisma.product.create({
      data: {
        name: 'Mechanical Keyboard',
        price: 89.99,
        stock: 50,
        sellerId: 'seller-001',
      },
    }),
    prisma.product.create({
      data: {
        name: 'USB-C Cable',
        price: 12.99,
        stock: 200,
        sellerId: 'seller-002',
      },
    }),
    prisma.product.create({
      data: {
        name: 'Laptop Stand',
        price: 45.50,
        stock: 75,
        sellerId: 'seller-002',
      },
    }),
    prisma.product.create({
      data: {
        name: 'Webcam HD',
        price: 69.99,
        stock: 30,
        sellerId: 'seller-003',
      },
    }),
  ]);

  logger.info('Products created', { count: products.length });

  // Create first order with 2 products
  const order1 = await prisma.order.create({
    data: {
      customerId: customer1.id, // Use customer1's ID
      status: 'PENDING',
      totalAmount: 0, // Will be updated after items
      items: {
        create: [
          {
            productId: products[0].id,
            name: products[0].name,
            quantity: 2,
            price: products[0].price,
          },
          {
            productId: products[1].id,
            name: products[1].name,
            quantity: 1,
            price: products[1].price,
          },
        ],
      },
    },
    include: {
      items: true,
    },
  });

  // Calculate and update total for order 1
  const total1 = order1.items.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0
  );

  await prisma.order.update({
    where: { id: order1.id },
    data: { totalAmount: total1 },
  });

  logger.info('Order created', {
    orderId: order1.id,
    customerId: order1.customerId,
    status: order1.status,
    itemCount: order1.items.length,
    totalAmount: total1.toFixed(2)
  });

  // Update stock for order 1
  await prisma.product.update({
    where: { id: products[0].id },
    data: { stock: { decrement: 2 } },
  });
  await prisma.product.update({
    where: { id: products[1].id },
    data: { stock: { decrement: 1 } },
  });

  // Create second order with 3 products
  const order2 = await prisma.order.create({
    data: {
      customerId: customer2.id, // Use customer2's ID
      status: 'PROCESSING',
      totalAmount: 0, // Will be updated after items
      items: {
        create: [
          {
            productId: products[2].id,
            name: products[2].name,
            quantity: 3,
            price: products[2].price,
          },
          {
            productId: products[3].id,
            name: products[3].name,
            quantity: 1,
            price: products[3].price,
          },
          {
            productId: products[4].id,
            name: products[4].name,
            quantity: 2,
            price: products[4].price,
          },
        ],
      },
    },
    include: {
      items: true,
    },
  });

  // Calculate and update total for order 2
  const total2 = order2.items.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0
  );

  await prisma.order.update({
    where: { id: order2.id },
    data: { totalAmount: total2 },
  });

  logger.info('Order created', {
    orderId: order2.id,
    customerId: order2.customerId,
    status: order2.status,
    itemCount: order2.items.length,
    totalAmount: total2.toFixed(2)
  });

  // Update stock for order 2
  await prisma.product.update({
    where: { id: products[2].id },
    data: { stock: { decrement: 3 } },
  });
  await prisma.product.update({
    where: { id: products[3].id },
    data: { stock: { decrement: 1 } },
  });
  await prisma.product.update({
    where: { id: products[4].id },
    data: { stock: { decrement: 2 } },
  });

  logger.info('Database seeding completed successfully', {
    users: 3, // 1 admin + 2 customers
    products: products.length,
    orders: 2,
    orderItems: order1.items.length + order2.items.length,
    credentials: {
      admin: { email: 'admin@example.com', password: 'admin123' },
      customers: { email: 'customer1@example.com / customer2@example.com', password: 'customer123' },
    },
  });
}

main()
  .catch((error) => {
    logger.error('Error during database seeding', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
