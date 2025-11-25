/**
 * Order management type definitions and DTOs
 */

import type { Order as PrismaOrder, OrderItem as PrismaOrderItem, OrderStatus as PrismaOrderStatus, Product as PrismaProduct } from '@prisma/client';

// Re-export Prisma-generated enum
export { OrderStatus } from '@prisma/client';

/**
 * Order item interface for API requests
 */
export interface OrderItem {
  productId: string;
  quantity: number;
}

/**
 * Full order with items and product details from database
 */
export type OrderWithItems = PrismaOrder & {
  items: (PrismaOrderItem & {
    product: PrismaProduct;
  })[];
};

// DTOs (Data Transfer Objects)

/**
 * Create order request DTO
 */
export interface CreateOrderDTO {
  customerId: string;
  items: OrderItem[];
}

/**
 * Update order status request DTO
 */
export interface UpdateOrderStatusDTO {
  status: PrismaOrderStatus;
}

/**
 * Order response DTO sent to clients
 */
export interface OrderResponseDTO {
  id: string;
  customerId: string;
  items: {
    id: string;
    name: string;
    quantity: number;
    price: number;
  }[];
  totalAmount: number;
  status: PrismaOrderStatus;
  createdAt: string;
  updatedAt: string;
}

/**
 * Query parameters DTO for filtering orders
 */
export interface OrderQueryDTO {
  status?: PrismaOrderStatus;
  cursor?: string;
  limit?: number;
}

/**
 * Paginated orders response
 */
export interface PaginatedOrdersResponse {
  items: OrderResponseDTO[];
  pagination: {
    nextCursor: string | null;
    hasMore: boolean;
    count: number;
  };
}
