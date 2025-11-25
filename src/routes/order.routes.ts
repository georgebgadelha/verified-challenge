/**
 * Order routes module with OpenAPI documentation
 * Handles all order management endpoints (CRUD operations)
 */

import { Router } from 'express';
import * as orderController from '../controllers/order.controller.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validation.middleware.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { orderRateLimiter } from '../middleware/rate-limit.middleware.js';
import {
  CreateOrderSchema,
  UpdateOrderStatusSchema,
  OrderIdParamSchema,
  OrderQuerySchema,
} from '../validators/order.validator.js';

const router = Router();

// Apply rate limiting to all order routes (100 requests per 15 minutes)
router.use(orderRateLimiter);

// All order routes require authentication
router.use(authenticate());

/**
 * @openapi
 * /orders:
 *   post:
 *     tags:
 *       - Orders
 *     summary: Create a new order
 *     description: |
 *       Create a new order. 
 *       - CUSTOMER role: customerId is automatically set to authenticated user's ID (ignore customerId in body)
 *       - ADMIN role: must provide customerId in request body to create order for any customer
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateOrderRequest'
 *           examples:
 *             customerExample:
 *               summary: Customer creating their own order
 *               value:
 *                 items:
 *                   - productId: "123e4567-e89b-12d3-a456-426614174000"
 *                     quantity: 2
 *                   - productId: "123e4567-e89b-12d3-a456-426614174001"
 *                     quantity: 1
 *             adminExample:
 *               summary: Admin creating order for a customer
 *               value:
 *                 customerId: "123e4567-e89b-12d3-a456-426614174000"
 *                 items:
 *                   - productId: "123e4567-e89b-12d3-a456-426614174002"
 *                     quantity: 3
 *     responses:
 *       201:
 *         description: Order created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 data:
 *                   $ref: '#/components/schemas/OrderResponse'
 *       400:
 *         description: Validation error or admin missing customerId
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized - missing or invalid token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post(
  '/',
  authorize('CUSTOMER', 'ADMIN'),
  validateBody(CreateOrderSchema),
  orderController.createOrderController
);

/**
 * @openapi
 * /orders:
 *   get:
 *     tags:
 *       - Orders
 *     summary: Get all orders with cursor-based pagination
 *     description: |
 *       Retrieve orders with optional status filter and cursor-based pagination.
 *       - CUSTOMER role: returns only orders belonging to the authenticated customer
 *       - ADMIN role: returns all orders from all customers
 *       - Supports cursor-based pagination for efficient large dataset handling
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [PENDING, PROCESSING, COMPLETED, CANCELLED]
 *         required: false
 *         description: Filter orders by status
 *       - in: query
 *         name: cursor
 *         schema:
 *           type: string
 *           format: uuid
 *         required: false
 *         description: Order ID to start pagination from (for next page)
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 20
 *         required: false
 *         description: Number of items per page
 *     responses:
 *       200:
 *         description: Paginated list of orders
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/OrderResponse'
 *                 pagination:
 *                   type: object
 *                   properties:
 *                     nextCursor:
 *                       type: string
 *                       format: uuid
 *                       nullable: true
 *                       description: Cursor for next page (null if no more pages)
 *                       example: "123e4567-e89b-12d3-a456-426614174000"
 *                     hasMore:
 *                       type: boolean
 *                       description: Whether there are more results available
 *                       example: true
 *                     count:
 *                       type: integer
 *                       description: Number of items in current page
 *                       example: 20
 *       400:
 *         description: Invalid query parameters
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get(
  '/',
  authorize('CUSTOMER', 'ADMIN'),
  validateQuery(OrderQuerySchema),
  orderController.getAllOrdersController
);

/**
 * @openapi
 * /orders/{id}:
 *   get:
 *     tags:
 *       - Orders
 *     summary: Get order by ID
 *     description: |
 *       Retrieve a specific order by ID.
 *       - CUSTOMER role: can only view their own orders (403 if accessing another customer's order)
 *       - ADMIN role: can view any order
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Order ID
 *     responses:
 *       200:
 *         description: Order details
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 data:
 *                   $ref: '#/components/schemas/OrderResponse'
 *       400:
 *         description: Invalid UUID format
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Forbidden - customer trying to access another customer's order
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Order not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get(
  '/:id',
  authorize('CUSTOMER', 'ADMIN'),
  validateParams(OrderIdParamSchema),
  orderController.getOrderByIdController
);

/**
 * @openapi
 * /orders/{id}:
 *   put:
 *     tags:
 *       - Orders
 *     summary: Update order status
 *     description: |
 *       Update the status of an order. Status transitions follow business rules:
 *       - PENDING → PROCESSING or CANCELLED
 *       - PROCESSING → COMPLETED (cannot cancel once processing)
 *       - COMPLETED/CANCELLED → No transitions allowed (terminal states)
 *       
 *       Access control:
 *       - CUSTOMER role: can only update their own orders
 *       - ADMIN role: can update any order
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Order ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateOrderStatusRequest'
 *     responses:
 *       200:
 *         description: Order status updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 data:
 *                   $ref: '#/components/schemas/OrderResponse'
 *                 message:
 *                   type: string
 *                   example: Order status updated to PROCESSING
 *       400:
 *         description: Invalid status transition
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Forbidden - customer trying to update another customer's order
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Order not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.put(
  '/:id',
  authorize('CUSTOMER', 'ADMIN'),
  validateParams(OrderIdParamSchema),
  validateBody(UpdateOrderStatusSchema),
  orderController.updateOrderStatusController
);

/**
 * @openapi
 * /orders/{id}:
 *   delete:
 *     tags:
 *       - Orders
 *     summary: Cancel order
 *     description: |
 *       Cancel an order (only if status is PENDING).
 *       Once an order is PROCESSING, it cannot be cancelled.
 *       
 *       Access control:
 *       - CUSTOMER role: can only cancel their own orders
 *       - ADMIN role: can cancel any order
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Order ID
 *     responses:
 *       200:
 *         description: Order cancelled successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 data:
 *                   $ref: '#/components/schemas/OrderResponse'
 *                 message:
 *                   type: string
 *                   example: Order cancelled successfully
 *       400:
 *         description: Cannot cancel order in current status
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Forbidden - customer trying to cancel another customer's order
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Order not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.delete(
  '/:id',
  authorize('CUSTOMER', 'ADMIN'),
  validateParams(OrderIdParamSchema),
  orderController.cancelOrderController
);

export default router;
