# Order Management System API

A production-ready RESTful API for managing orders with JWT authentication, role-based access control, and comprehensive validation. Built with TypeScript, Express, and PostgreSQL.

## Tech Stack

- **Runtime:** Node.js 22 (Alpine)
- **Framework:** Express 5.1.0
- **Language:** TypeScript 5.9.3 (Strict Mode, ESM)
- **Database:** PostgreSQL 16 (Alpine)
- **ORM:** Prisma 6.19.0
- **Validation:** Zod 4.1.12
- **Authentication:** JWT (jsonwebtoken + bcrypt)
- **Rate Limiting:** express-rate-limit 8.2.1
- **API Documentation:** Swagger/OpenAPI 3.0 (swagger-jsdoc + swagger-ui-express)
- **Testing:** Jest 29.7.0 with ts-jest
- **Containerization:** Docker with Docker Compose

## Features

- JWT-based authentication with role-based access control (RBAC)
- Cursor-based pagination for efficient data retrieval
- Tiered rate limiting (auth, orders, global)
- Input validation with Zod schemas
- Comprehensive error handling with custom error classes
- Optimistic locking for inventory management (prevents race conditions)
- API versioning (v1)
- Swagger/OpenAPI documentation
- Request/response logging with trace IDs
- Docker containerization with auto-migrations
- Unit tests with Jest

---

## Setup Instructions

### Prerequisites

- Docker and Docker Compose
- Node.js 22+ (for local development)
- npm or yarn

### Quick Start with Docker

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd verified-challenge
   ```

2. **Copy environment variables**
   ```bash
   cp .env.example .env
   ```
   
   For this challenge only .env-example will have the keys exposed, of course in production-level environment the secrets would be generated with strong security

3. **Start the application**
   ```bash
   npm run docker:up
   ```
   
   This will:
   - Start PostgreSQL on port 5433
   - Start the API on port 3000
   - Run database migrations automatically
   - Build and start the application
   
   **Note:** For all available commands, check the `scripts` section in `package.json`

4. **Seed the database** (optional but recommended)
   ```bash
   npm run docker:seed
   ```
   
   This creates:
   - 1 Admin user: `admin@example.com` / `admin123`
   - 2 Customer users: `customer1@example.com` / `customer123`, `customer2@example.com` / `customer123`
   - 5 Products (Wireless Mouse, Mechanical Keyboard, USB-C Cable, Laptop Stand, Webcam HD)
   - 5 Sample orders

5. **Verify the setup**
   ```bash
   curl http://localhost:3000/health
   ```
   
   You should see:
   ```json
   {
     "status": "ok",
     "timestamp": "2025-11-25T01:30:00.000Z",
     "uptime": 12.345,
     "environment": "development"
   }
   ```

6. **Access Swagger Documentation**
   
   Open your browser and navigate to: http://localhost:3000/api-docs

### Local Development (without Docker)

1. **Install PostgreSQL locally** and create a database

2. **Update `.env`** with your local database URL:
   ```env
   DATABASE_URL=postgresql://user:password@localhost:5432/dbname
   ```

3. **Install dependencies**
   ```bash
   npm install
   ```

4. **Run migrations**
   ```bash
   npx prisma migrate dev
   ```

5. **Seed the database**
   ```bash
   npx prisma db seed
   ```

6. **Start the development server**
   ```bash
   npm run dev
   ```

---

## Environment Variables

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| `NODE_ENV` | Environment mode | `development` | No |
| `PORT` | API server port | `3000` | No |
| `DATABASE_URL` | PostgreSQL connection string | See `.env.example` | Yes |
| `JWT_SECRET` | Secret key for JWT tokens | `dev-secret-key` | Yes |
| `REGISTRATION_KEY` | Key required for user registration | `dev-registration-key` | Yes |
| `POSTGRES_USER` | PostgreSQL username (Docker only) | `verified_user` | Yes (Docker) |
| `POSTGRES_PASSWORD` | PostgreSQL password (Docker only) | `verified_password` | Yes (Docker) |
| `POSTGRES_DB` | PostgreSQL database name (Docker only) | `verified_db` | Yes (Docker) |
| `POSTGRES_PORT` | PostgreSQL port (Docker only) | `5433` | Yes (Docker) |

**Security Note:** In production, always use strong, randomly generated values for `JWT_SECRET` and `REGISTRATION_KEY`.

---

## API Endpoints

Base URL: `http://localhost:3000/api/v1`

### Authentication

| Method | Endpoint | Description | Authentication |
|--------|----------|-------------|----------------|
| POST | `/auth/register` | Register new user | X-Registration-Key header |
| POST | `/auth/login` | Login user | None |

### Orders

| Method | Endpoint | Description | Authentication | Authorization |
|--------|----------|-------------|----------------|---------------|
| POST | `/orders` | Create order | JWT | CUSTOMER, ADMIN |
| GET | `/orders` | List orders (paginated) | JWT | CUSTOMER, ADMIN |
| GET | `/orders/:id` | Get order by ID | JWT | CUSTOMER, ADMIN |
| PUT | `/orders/:id` | Update order status | JWT | CUSTOMER, ADMIN |
| DELETE | `/orders/:id` | Cancel order (PENDING only) | JWT | CUSTOMER, ADMIN |

### Other

| Method | Endpoint | Description | Authentication |
|--------|----------|-------------|----------------|
| GET | `/health` | Health check | None |
| GET | `/api-docs` | Swagger documentation | None |

**RBAC Rules:**
- **CUSTOMER:** Can only access their own orders
- **ADMIN:** Can access all orders and create orders for any customer

**Pagination:**
- Use `?limit=20` to set page size (max 100)
- Use `?cursor=<orderId>` to get next page
- Response includes `nextCursor` and `hasMore` in pagination metadata

**Status Transitions:**
- PENDING → PROCESSING or CANCELLED
- PROCESSING → COMPLETED
- COMPLETED (terminal state, no transitions)
- CANCELLED (terminal state, no transitions)

For detailed API documentation with examples, visit: http://localhost:3000/api-docs

---

## Testing

### Run Unit Tests

```bash
# Run all tests
npm test
```

**Tip:** Check `package.json` scripts for additional test commands and development utilities.

**Test Coverage:**
- 24 unit tests covering business logic
- Tests for `calculateTotalAmount` function
- Tests for status transition state machine
- Tests for edge cases and error scenarios

### Manual Testing with Postman

Import the Postman collection: `postman-collection.json`

**Quick test flow:**
1. Run "Login Admin" or "Login Customer 1" (auto-saves JWT token)
2. Run "Create Order (Customer)" to create an order
3. Run "Get All Orders" to see the created order
4. Run "Update Order Status" to change status
5. Explore other endpoints

**Seed Data:**
- Admin: `admin@example.com` / `admin123`
- Customer1: `customer1@example.com` / `customer123`
- Customer2: `customer2@example.com` / `customer123`
- Registration Key: `dev-registration-key`

### Manual Testing with curl

```bash
# Login
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"admin123"}'

# Save the token from response, then:
export TOKEN="your-jwt-token-here"

# Get orders
curl http://localhost:3000/api/v1/orders \
  -H "Authorization: Bearer $TOKEN"

# Create order (replace productId with actual ID from database)
curl -X POST http://localhost:3000/api/v1/orders \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "items": [
      {"productId": "product-uuid-here", "quantity": 2}
    ]
  }'
```

---

## Customizing Seed Data

To add custom users or products, edit `prisma/seed.js`:

### Add a New User

```javascript
// Around line 58-67, add after existing customers:
const customer3 = await prisma.user.create({
  data: {
    email: 'newuser@example.com',
    passwordHash: customerPasswordHash,
    role: 'CUSTOMER',
  },
});
```

### Add a New Product

```javascript
// Around line 74-113, add to the products array:
prisma.product.create({
  data: {
    name: 'New Product Name',
    price: 99.99,
    stock: 50,
    sellerId: 'seller-004',
  },
}),
```

After editing, re-run the seed:
```bash
npm run docker:seed
```

**Note:** `npm run docker:seed` clears existing data before seeding. To preserve existing data:
```bash
npm run docker:seed-keep
```

---

## Architecture: Clean Architecture + Layered Design

**Why:** Separation of concerns, testable business logic, clear boundaries between layers, maintainable and scalable.

**Layers:**
- **Routes:** HTTP endpoints and Swagger docs
- **Controllers:** Request/response handling, RBAC checks
- **Services:** Business logic and database operations
- **Middleware:** Cross-cutting concerns (auth, validation, logging, rate limiting)
- **Types/Validators:** Domain models and Zod schemas
- **Mappers:** Data transformation between layers

---

## Project Structure

```
verified-challenge/
├── prisma/
│   ├── migrations/          # Database migration history
│   ├── schema.prisma        # Database schema definition
│   └── seed.js              # Database seeding script
├── src/
│   ├── config/              # Configuration files (Swagger)
│   ├── controllers/         # HTTP request handlers
│   ├── errors/              # Custom error classes
│   ├── infrastructure/      # External dependencies (database)
│   ├── mappers/             # Data transformation layer
│   ├── middleware/          # Express middleware (auth, validation, logging, rate limiting)
│   ├── routes/              # API route definitions
│   ├── services/            # Business logic layer
│   ├── types/               # TypeScript type definitions
│   ├── validators/          # Zod validation schemas
│   └── index.ts             # Application entry point
├── tests/                   # Unit tests
├── docker-compose.yml       # Docker orchestration
├── Dockerfile               # Multi-stage Docker build
├── postman-collection.json  # Postman API collection
├── .env.example             # Environment variables template
└── README.md                # This file
```

---

## Architectural Decisions and Trade-offs

### Database: PostgreSQL

**Why:** ACID compliance for financial transactions, relational integrity for orders, precise decimal calculations.

**Trade-off:** Less flexible schema changes than MongoDB, but order structure is stable and well-defined.

### ORM: Prisma

**Why:** TypeScript-first design, auto-generated types, excellent DX, migration management.

**Trade-off:** Smaller ecosystem than Sequelize, but superior type safety and modern tooling.

### Authentication: JWT + X-Registration-Key

**Why:** Stateless authentication (scales horizontally), industry standard, simple RBAC implementation.

**Trade-off:** X-Registration-Key is for demo purposes only. Production should use admin-only user creation or OAuth2/OIDC.

### Concurrency: Optimistic Locking

**Why:** Prevents overselling without external dependencies, good performance for typical traffic, uses PostgreSQL native features.

**Trade-off:** Requires retry on conflict (rare). For flash sales or high contention, switch to pessimistic locking or queue-based processing.

**How it works:**
```typescript
// Only update if stock is still sufficient (atomic check + update)
await product.updateMany({
  where: { id: productId, stock: { gte: quantity } },
  data: { stock: { decrement: quantity } }
});
```

### Rate Limiting: Tiered In-Memory Strategy

**Why:** Prevents brute force attacks, API abuse protection, user-based tracking (can't bypass by changing IP).

**Trade-off:** In-memory store resets on restart, not suitable for multi-instance deployment. For production at scale, it would be better to use Redis store (mentioned on "Next steps").

### Pagination: Cursor-Based

**Why:** Efficient for large datasets (no offset counting), consistent results during concurrent writes, scales well.

**Trade-off:** Can't jump to specific page number, but offset pagination has worse performance and consistency issues at scale.

---

## Next Steps and Improvements

### Development Process
- Implement more granular git commits with clear, atomic changes (time constraints of the challenge prevented following this best practice)

### Performance Optimization
- Add Redis for distributed rate limiting across multiple instances
- Implement caching layer (Redis) for frequently accessed data
- Implement connection pooling tuning for high traffic

### Security Enhancements
- Replace X-Registration-Key with proper admin-only user management
- Add JWT refresh token mechanism
- Implement password reset flow
- Implement CORS configuration

### Feature Additions
- Add product routes, making it available to search and filter it
- Add bulk order operations

### Testing
- Add integration tests with Supertest
- Implement E2E tests with Playwright or Cypress

### Scalability
- Add database read replicas for read-heavy workloads
- Implement horizontal pod autoscaling (Kubernetes)
- Implement message queue for async operations (RabbitMQ/SQS)
- Add database sharding strategy for multi-tenant scenarios
- Implement event-driven architecture for decoupling

### DevOps
- Add CI/CD pipeline (GitHub Actions/GitLab CI)
- Implement automated testing in pipeline
- Add containerized testing environment
- Implement blue-green or canary deployments
- Add infrastructure as code (Terraform)

---

## Support

For issues or questions, please check:
- Swagger documentation: http://localhost:3000/api-docs
- Health endpoint: http://localhost:3000/health
- Test with Postman collection: `postman-collection.json`
