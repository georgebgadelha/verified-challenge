/**
 * Order mapper module
 * Converts between database models and DTOs
 */

import type { OrderResponseDTO, OrderWithItems } from '../types/order.types.js';

/**
 * Converts a database Order (with OrderItems) to OrderResponseDTO
 * Handles date serialization and data transformation
 * @param order - Order with items from database
 * @returns OrderResponseDTO for API response
 */
export function mapOrderToResponse(order: OrderWithItems): OrderResponseDTO {
  return {
    id: order.id,
    customerId: order.customerId,
    items: order.items.map((item) => ({
      id: item.id,
      name: item.name,
      quantity: item.quantity,
      price: Number(item.price),
    })),
    totalAmount: Number(order.totalAmount),
    status: order.status,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  };
}

/**
 * Converts an array of database Orders to OrderResponseDTO array
 * @param orders - Array of orders with items from database
 * @returns Array of OrderResponseDTO
 */
export function mapOrdersToResponse(orders: OrderWithItems[]): OrderResponseDTO[] {
  return orders.map(mapOrderToResponse);
}
