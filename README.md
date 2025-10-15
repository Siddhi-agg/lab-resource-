# Authentication Backend

A Node.js + Express + PostgreSQL backend with JWT-based authentication built with TypeScript.

## Features

- ✅ User registration with hashed passwords (bcrypt)
- ✅ User login with JWT token generation
- ✅ Role-based access control (Student, TA, Admin)
- ✅ JWT authentication middleware
- ✅ Role authorization middleware
- ✅ PostgreSQL database with Prisma ORM
- ✅ TypeScript for type safety
- ✅ Error handling middleware

## Tech Stack

- **Node.js** - Runtime environment
- **Express** - Web framework
- **PostgreSQL** - Database
- **Prisma** - ORM
- **JWT** - Authentication
- **bcrypt** - Password hashing
- **TypeScript** - Type safety

## Prerequisites

- Node.js (v16 or higher)
- PostgreSQL (v12 or higher)
- npm or yarn

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and update the values:

```bash
cp .env.example .env
```

Edit `.env` file:

```env
# Database - Update with your PostgreSQL credentials
DATABASE_URL="postgresql://username:password@localhost:5432/authdb?schema=public"

# JWT - Change the secret in production
JWT_SECRET="your-super-secret-jwt-key-change-this-in-production"
JWT_EXPIRES_IN="24h"

# Server
PORT=3000
NODE_ENV="development"
```

### 3. Set Up PostgreSQL Database

Make sure PostgreSQL is running and create the database:

```bash
# Connect to PostgreSQL
psql -U postgres

# Create database
CREATE DATABASE authdb;

# Exit psql
\q
```

### 4. Run Prisma Migrations

Generate Prisma Client and run migrations to create the database schema:

```bash
# Generate Prisma Client
npm run prisma:generate

# Run migrations
npm run prisma:migrate
```

When prompted, give your migration a name (e.g., "init").

### 5. Start the Server

**Development mode (with auto-reload):**

```bash
npm run dev
```

**Production mode:**

```bash
# Build TypeScript
npm run build

# Start server
npm start
```

The server will start on `http://localhost:3000`

## API Endpoints

### Authentication

#### Register User

```http
POST /api/auth/register
Content-Type: application/json

{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "password123",
  "role": "STUDENT"  // Optional: STUDENT (default), TA, or ADMIN
}
```

**Response:**

```json
{
  "success": true,
  "message": "User registered successfully",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "uuid",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "STUDENT"
  }
}
```

#### Login

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "password123"
}
```

**Response:**

```json
{
  "success": true,
  "message": "Login successful",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "uuid",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "STUDENT"
  }
}
```

### Protected Routes (Examples)

#### All Authenticated Users

```http
GET /api/student
Authorization: Bearer <your-jwt-token>
```

#### TA and Admin Only

```http
GET /api/ta
Authorization: Bearer <your-jwt-token>
```

#### Admin Only

```http
GET /api/admin
Authorization: Bearer <your-jwt-token>
```

### Health Check

```http
GET /health
```

## Database Schema

### Users Table

| Column        | Type     | Description              |
| ------------- | -------- | ------------------------ |
| id            | UUID     | Primary key              |
| name          | String   | User's full name         |
| email         | String   | Unique email address     |
| password_hash | String   | Hashed password (bcrypt) |
| role          | Enum     | STUDENT, TA, or ADMIN    |
| createdAt     | DateTime | Creation timestamp       |
| updatedAt     | DateTime | Last update timestamp    |

## Middleware

### authenticateJWT

Validates JWT token from Authorization header:

```typescript
import { authenticateJWT } from './middleware/auth';

app.get('/protected', authenticateJWT, (req, res) => {
  // req.user contains: { userId, email, role }
  res.json({ message: 'Protected route' });
});
```

### authorizeRole

Restricts access based on user role:

```typescript
import { authenticateJWT, authorizeRole } from './middleware/auth';
import { Role } from './types';

app.get(
  '/admin-only',
  authenticateJWT,
  authorizeRole(Role.ADMIN),
  (req, res) => {
    res.json({ message: 'Admin only route' });
  }
);
```

## Project Structure

```
.
├── prisma/
│   └── schema.prisma          # Database schema
├── src/
│   ├── middleware/
│   │   └── auth.ts            # JWT auth & role authorization
│   ├── routes/
│   │   └── auth.ts            # Authentication routes
│   ├── types/
│   │   └── index.ts           # TypeScript types
│   ├── utils/
│   │   └── errorHandler.ts   # Error handling utilities
│   └── index.ts               # Express app entry point
├── .env                       # Environment variables (not in git)
├── .env.example               # Environment template
├── .gitignore
├── package.json
├── tsconfig.json              # TypeScript configuration
└── README.md
```

## NPM Scripts

- `npm run dev` - Start development server with auto-reload
- `npm run build` - Build TypeScript to JavaScript
- `npm start` - Start production server
- `npm run prisma:generate` - Generate Prisma Client
- `npm run prisma:migrate` - Run database migrations
- `npm run prisma:studio` - Open Prisma Studio (database GUI)

## Testing with cURL

### Register a new user:

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"John Doe","email":"john@example.com","password":"password123"}'
```

### Login:

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"john@example.com","password":"password123"}'
```

### Access protected route:

```bash
curl http://localhost:3000/api/student \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

## Security Best Practices

1. **Change JWT_SECRET** in production to a strong random string
2. **Use HTTPS** in production
3. **Password requirements**: Minimum 6 characters (consider strengthening)
4. **JWT expiration**: Default 24 hours (adjust as needed)
5. **Bcrypt salt rounds**: 10 (good balance of security and performance)

## Troubleshooting

### Database connection error

- Verify PostgreSQL is running
- Check DATABASE_URL in .env file
- Ensure database exists

### JWT errors

- Verify JWT_SECRET is set in .env
- Check token format: `Bearer <token>`
- Token may have expired

### Prisma errors

- Run `npm run prisma:generate` after schema changes
- Run migrations: `npm run prisma:migrate`

## License

ISC
