// Unit tests for Order Service - Core Business Logic

import { describe, test, expect } from '@jest/globals';
import { OrderStatus, Prisma } from '@prisma/client';
import {
  calculateTotalAmount,
  validateStatusTransition,
  getStatusTransitionError,
} from '../src/services/order.service.js';

describe('Order Service - Core Business Logic', () => {
  describe('calculateTotalAmount', () => {
    test('should calculate total amount correctly for single item', () => {
      const items = [
        { quantity: 2, price: new Prisma.Decimal(29.99) },
      ];

      const total = calculateTotalAmount(items);

      expect(total.toNumber()).toBe(59.98);
    });

    test('should calculate total amount correctly for multiple items', () => {
      const items = [
        { quantity: 2, price: new Prisma.Decimal(29.99) },
        { quantity: 1, price: new Prisma.Decimal(89.99) },
        { quantity: 3, price: new Prisma.Decimal(12.50) },
      ];

      const total = calculateTotalAmount(items);

      expect(total.toNumber()).toBe(187.47); // (2*29.99) + (1*89.99) + (3*12.50)
    });

    test('should handle decimal prices correctly', () => {
      const items = [
        { quantity: 3, price: new Prisma.Decimal(10.333) },
      ];

      const total = calculateTotalAmount(items);

      expect(total.toNumber()).toBeCloseTo(30.999, 2);
    });

    test('should return zero for empty items array', () => {
      const items: Array<{ quantity: number; price: Prisma.Decimal }> = [];

      const total = calculateTotalAmount(items);

      expect(total.toNumber()).toBe(0);
    });

    test('should handle number prices (not just Decimal)', () => {
      const items = [
        { quantity: 2, price: 15.50 },
        { quantity: 1, price: 20.00 },
      ];

      const total = calculateTotalAmount(items);

      expect(total.toNumber()).toBe(51.00);
    });
  });

  describe('validateStatusTransition - Valid Transitions', () => {
    test('should allow PENDING → PROCESSING', () => {
      const isValid = validateStatusTransition(
        OrderStatus.PENDING,
        OrderStatus.PROCESSING
      );

      expect(isValid).toBe(true);
    });

    test('should allow PENDING → CANCELLED', () => {
      const isValid = validateStatusTransition(
        OrderStatus.PENDING,
        OrderStatus.CANCELLED
      );

      expect(isValid).toBe(true);
    });

    test('should allow PROCESSING → COMPLETED', () => {
      const isValid = validateStatusTransition(
        OrderStatus.PROCESSING,
        OrderStatus.COMPLETED
      );

      expect(isValid).toBe(true);
    });
  });

  describe('validateStatusTransition - Invalid Transitions', () => {
    test('should block PROCESSING → CANCELLED (cannot cancel once processing)', () => {
      const isValid = validateStatusTransition(
        OrderStatus.PROCESSING,
        OrderStatus.CANCELLED
      );

      expect(isValid).toBe(false);
    });

    test('should block PROCESSING → PENDING (cannot go backwards)', () => {
      const isValid = validateStatusTransition(
        OrderStatus.PROCESSING,
        OrderStatus.PENDING
      );

      expect(isValid).toBe(false);
    });

    test('should block COMPLETED → PENDING (terminal state)', () => {
      const isValid = validateStatusTransition(
        OrderStatus.COMPLETED,
        OrderStatus.PENDING
      );

      expect(isValid).toBe(false);
    });

    test('should block COMPLETED → PROCESSING (terminal state)', () => {
      const isValid = validateStatusTransition(
        OrderStatus.COMPLETED,
        OrderStatus.PROCESSING
      );

      expect(isValid).toBe(false);
    });

    test('should block COMPLETED → CANCELLED (terminal state)', () => {
      const isValid = validateStatusTransition(
        OrderStatus.COMPLETED,
        OrderStatus.CANCELLED
      );

      expect(isValid).toBe(false);
    });

    test('should block CANCELLED → PENDING (terminal state)', () => {
      const isValid = validateStatusTransition(
        OrderStatus.CANCELLED,
        OrderStatus.PENDING
      );

      expect(isValid).toBe(false);
    });

    test('should block CANCELLED → PROCESSING (terminal state)', () => {
      const isValid = validateStatusTransition(
        OrderStatus.CANCELLED,
        OrderStatus.PROCESSING
      );

      expect(isValid).toBe(false);
    });

    test('should block CANCELLED → COMPLETED (terminal state)', () => {
      const isValid = validateStatusTransition(
        OrderStatus.CANCELLED,
        OrderStatus.COMPLETED
      );

      expect(isValid).toBe(false);
    });
  });

  describe('getStatusTransitionError', () => {
    test('should return clear message for PROCESSING → CANCELLED', () => {
      const message = getStatusTransitionError(
        OrderStatus.PROCESSING,
        OrderStatus.CANCELLED
      );

      expect(message).toContain('PROCESSING');
      expect(message).toContain('CANCELLED');
      expect(message).toContain('Cannot');
    });

    test('should return clear message for COMPLETED → PENDING', () => {
      const message = getStatusTransitionError(
        OrderStatus.COMPLETED,
        OrderStatus.PENDING
      );

      expect(message).toContain('COMPLETED');
      // Terminal states have a different message format
      expect(message).toContain('Cannot change status');
    });

    test('should handle terminal states correctly', () => {
      const message = getStatusTransitionError(
        OrderStatus.COMPLETED,
        OrderStatus.PROCESSING
      );

      expect(message).toContain('COMPLETED');
    });
  });

  describe('Business Rules - Status State Machine', () => {
    test('PENDING status should have exactly 2 valid transitions', () => {
      const validTransitions = [
        OrderStatus.PROCESSING,
        OrderStatus.CANCELLED,
      ];

      validTransitions.forEach((newStatus) => {
        expect(validateStatusTransition(OrderStatus.PENDING, newStatus)).toBe(true);
      });

      // Test invalid transition
      expect(validateStatusTransition(OrderStatus.PENDING, OrderStatus.COMPLETED)).toBe(false);
    });

    test('PROCESSING status should have exactly 1 valid transition', () => {
      expect(validateStatusTransition(OrderStatus.PROCESSING, OrderStatus.COMPLETED)).toBe(true);
      expect(validateStatusTransition(OrderStatus.PROCESSING, OrderStatus.PENDING)).toBe(false);
      expect(validateStatusTransition(OrderStatus.PROCESSING, OrderStatus.CANCELLED)).toBe(false);
    });

    test('COMPLETED status should have no valid transitions', () => {
      const allStatuses = Object.values(OrderStatus);

      allStatuses.forEach((newStatus) => {
        expect(validateStatusTransition(OrderStatus.COMPLETED, newStatus)).toBe(false);
      });
    });

    test('CANCELLED status should have no valid transitions', () => {
      const allStatuses = Object.values(OrderStatus);

      allStatuses.forEach((newStatus) => {
        expect(validateStatusTransition(OrderStatus.CANCELLED, newStatus)).toBe(false);
      });
    });
  });

  describe('Edge Cases', () => {
    test('should handle same status transition', () => {
      // While technically not a transition, system should handle gracefully
      expect(validateStatusTransition(OrderStatus.PENDING, OrderStatus.PENDING)).toBe(false);
      expect(validateStatusTransition(OrderStatus.PROCESSING, OrderStatus.PROCESSING)).toBe(false);
      expect(validateStatusTransition(OrderStatus.COMPLETED, OrderStatus.COMPLETED)).toBe(false);
      expect(validateStatusTransition(OrderStatus.CANCELLED, OrderStatus.CANCELLED)).toBe(false);
    });
  });
});
