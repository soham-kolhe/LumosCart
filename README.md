# LumosCart

A role-based MERN e-commerce platform featuring product management, JWT authentication, Cloudinary signed image uploads, Razorpay Test Mode checkout, persistent shopping cart and wishlist, transactional inventory management, and role-based order/sales dashboards.

![React](https://img.shields.io/badge/React-19.3-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.4-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express_5-339933?logo=node.js&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_9-47A248?logo=mongodb&logoColor=white)
![Razorpay](https://img.shields.io/badge/Payments-Razorpay_Test_Mode-02042B)

- **Live Frontend (Vercel):** https://lumos-cart.vercel.app
- **Live Backend (Render):** https://lumoscart.onrender.com
- **GitHub Repository:** https://github.com/soham-kolhe/LumosCart

---

## Features

### Authentication & Authorization
- Public user registration (`role` forced server-side to `user`) and rate-limited login.
- Password hashing via `bcryptjs` (12 salt rounds) with `select: false` on query results.
- Stateless JWT authentication (`jsonwebtoken`) with `protect` and `authorize` middleware.
- Idempotent admin seeding CLI (`npm run seed:admin`) — no public admin registration endpoint.
- Admin-only user listing and role assignment (`admin`, `sales`, `user`), preventing self-role changes.

### Product Management & Media
- Product CRUD with Admin full access and Sales seller-ownership enforcement (`seller: req.user._id`).
- Public catalog with keyword search, case-insensitive category filtering, `minPrice`/`maxPrice` range validation, and pagination.
- Cloudinary signed direct browser uploads (`POST /api/uploads/signature`) scoped to `lumoscart/products` (`jpg`, `jpeg`, `png`, `webp`) without exposing `CLOUDINARY_API_SECRET`.

### Shopping Cart & Wishlist
- Per-user persistent MongoDB cart (`Cart` model with unique `user` index) and wishlist (`Wishlist` model with unique `user` index and atomic `$addToSet`).
- Positive integer quantity validation, stock limit enforcement, and out-of-stock rejection.
- Selective cart synchronization on verified payment (removes only purchased quantities, preserving newly added items and extra quantities).

### Payments, Inventory & Orders
- Razorpay Test Mode order creation (`POST /api/payment/create-order`) with server-side INR-to-paise integer calculation.
- Timing-safe HMAC SHA-256 signature verification (`crypto.timingSafeEqual`) + server-side Razorpay `payments.fetch` verification (`status === 'captured'`, `order_id`, `amount`, `currency`).
- Idempotent payment verification (`POST /api/payment/verify`) preventing duplicate finalization.
- MongoDB multi-document transactions (`session.withTransaction`) atomically claiming the pending order, deducting `Product.stock` conditionally (`stock >= quantity`), and syncing the cart.
- Explicit `refund_required` / `insufficient_stock` manual-review state if a captured payment cannot be fulfilled due to insufficient stock.
- Role-scoped order history (`GET /api/orders`, `GET /api/orders/:id`) and strict Admin-only status transitions (`pending_payment`, `processing`, `shipped`, `delivered`, `cancelled`, `refund_required`).

### Dashboards
- Admin dashboard (`GET /api/dashboard/stats`) separating `fulfilledSalesInr` from `capturedPaymentsInr`, reporting `refundRequiredOrders`, total orders, users, and products.
- Sales-specific product filtering (`My Products`) and order visibility for orders containing their products.

---

## Screenshots

### Storefront
![LumosCart Storefront](docs/screenshots/storefront.png)

### Shopping Cart
![LumosCart Shopping Cart](docs/screenshots/cart.png)

### Admin Dashboard
The Admin dashboard provides platform-wide order management, sales statistics and user management.
![LumosCart Admin Dashboard](docs/screenshots/admin-dashboard.png)

### Sales Workspace
The Sales role can manage its own products and access orders containing its products.
![LumosCart Sales Workspace](docs/screenshots/sales-dashboard.png)

- `docs/screenshots/storefront.png` — Storefront product listing, filters, and role actions
- `docs/screenshots/cart-or-orders.png` — Shopping cart with Razorpay checkout or Order history view
- `docs/screenshots/admin-dashboard.png` — Admin dashboard KPI cards and order breakdown

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React (`^19.3.1`), Vite (`^8.4.0`), Tailwind CSS (`^4.3.5`, `@tailwindcss/vite`) |
| **Backend** | Node.js (ES Modules), Express.js (`^5.3.0`), Helmet (`^8.3.0`), CORS (`^2.8.6`), `express-rate-limit` (`^8.7.5`), `dotenv` (`^18.0.10`) |
| **Database** | MongoDB Atlas, Mongoose (`^9.13.1`) |
| **Auth & Security** | `jsonwebtoken` (`^9.0.3`), `bcryptjs` (`^3.0.3`) |
| **Media Storage** | Cloudinary (`^2.11.0`) |
| **Payments** | Razorpay Node SDK (`^2.9.8`) + Razorpay Standard Checkout (Test Mode) |
| **Deployment & VCS** | Vercel (Frontend), Render (Backend), Git & GitHub |

---

## Architecture Diagram

```mermaid
flowchart TD
    Client["React + Vite Frontend (Vercel)"] -->|"REST API + Bearer JWT"| API["Express Backend (Render)"]

    subgraph BackendModules["Backend Modules (server/src)"]
        Auth["Authentication & RBAC\n(auth, users, protect/authorize)"]
        Products["Products & Cloudinary\n(products, uploads/signature)"]
        Shopping["Cart & Wishlist\n(cart, wishlist)"]
        Checkout["Payments, Inventory & Orders\n(payment, orders, dashboard)"]
    end

    API --> BackendModules
    BackendModules -->|"Mongoose + ACID Transactions"| MongoDB[("MongoDB Atlas")]
    Products -->|"Signed Upload Params"| Cloudinary["Cloudinary"]
    Client -->|"Direct Image Upload"| Cloudinary
    Checkout -->|"Orders API & Payment Fetch"| Razorpay["Razorpay (Test Mode)"]
    Client -->|"Standard Checkout Modal"| Razorpay
```

---

## Demo Login Credentials

Use the following demo accounts to explore the application's role-based functionality.

| Role | Email | Password |
|---|---|---|
| Admin | admin@gmail.com | Admin@123 |
| Sales Person | sales@gmail.com | Sales@123 |
| User | user@test.com | user@1234 |

**Role access:**
- **Admin:** Full product, user, role and order management with dashboard statistics.
- **Sales Person:** Manage own products and view orders containing their products.
- **User:** Browse products, manage cart and wishlist, complete checkout and view personal orders.

> These are dedicated demo accounts for assessment purposes. Please avoid storing personal or sensitive information in the demo environment.

---

## Role Permission Matrix

| Capability | Admin | Sales | User |
| :--- | :---: | :---: | :---: |
| Browse, search & filter products | Yes | Yes | Yes |
| Manage cart & wishlist | Yes | Yes | Yes |
| Checkout & view own orders | Yes | Yes | Yes |
| Create products & generate upload signatures | Yes | Yes | No |
| Edit / delete any product | Yes | Own products only | No |
| View orders containing own products | All orders | Own-product orders | Own orders |
| Update order status | Yes | No | No |
| Manage users & assign roles | Yes | No | No |
| View Admin dashboard stats | Yes | No | No |

---

## Local Setup Instructions (Windows PowerShell)

### 1. Clone the repository
```powershell
git clone https://github.com/soham-kolhe/LumosCart.git
cd LumosCart
```

### 2. Install dependencies
```powershell
npm --prefix server install
npm --prefix client install
```

### 3. Configure environment variables
```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```
Edit `server\.env` and fill in your credentials for:
- **MongoDB Atlas** (`MONGO_URI` — replica set required for multi-document transactions)
- **JWT** (`JWT_SECRET`, `JWT_EXPIRES_IN`)
- **Cloudinary** (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`)
- **Razorpay Test Mode** (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`)
- **Initial Admin** (`ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`)

### 4. Seed the initial Admin account
```powershell
npm --prefix server run seed:admin
```

### 5. Run backend and frontend in separate terminals
Terminal 1 (Backend):
```powershell
# Development (with nodemon)
npm --prefix server run dev

# Production
npm --prefix server start
```

Terminal 2 (Frontend):
```powershell
npm --prefix client run dev
```

Frontend runs at `http://localhost:5173` and backend at `http://localhost:5000`.

---

## Environment Variables

### Backend (`server/.env.example`)
All variables below are **backend-only** and must never be committed or exposed to the browser:

| Variable | Description |
| :--- | :--- |
| `PORT` | HTTP port (default `5000`) |
| `NODE_ENV` | `development` or `production` |
| `CLIENT_URL` | Allowed frontend origin(s), comma-separated |
| `MONGO_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | Secret key for signing/verifying JWTs |
| `JWT_EXPIRES_IN` | Token lifetime (e.g. `7d`) |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret (never exposed to client) |
| `RAZORPAY_KEY_ID` | Razorpay Test Mode key ID |
| `RAZORPAY_KEY_SECRET` | Razorpay Test Mode key secret (never exposed to client) |
| `ADMIN_NAME` | Seed script initial admin name |
| `ADMIN_EMAIL` | Seed script initial admin email |
| `ADMIN_PASSWORD` | Seed script initial admin password |

### Frontend (`client/.env.example`)
Vite exposes only variables prefixed with `VITE_` to browser code:

| Variable | Description |
| :--- | :--- |
| `VITE_API_URL` | Backend API base URL including `/api` (e.g. `http://localhost:5000/api`) |

---

## API Reference

### Health
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Health check |

### Authentication
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register user (`role` forced to `user`) |
| `POST` | `/api/auth/login` | Public (Rate-limited) | Authenticate and return JWT |
| `GET` | `/api/auth/me` | Authenticated | Return current user profile |

### Users
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/users` | Admin | List all users (without passwords) |
| `PATCH` | `/api/users/:id/role` | Admin | Update user role (self-change blocked) |

### Products
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/products` | Public | List products (`search`, `category`, `minPrice`, `maxPrice`, `page`, `limit`) |
| `GET` | `/api/products/:id` | Public | Get single product |
| `POST` | `/api/products` | Admin, Sales | Create product (`seller` set from JWT user) |
| `PUT` | `/api/products/:id` | Admin, Sales (Owner) | Update product |
| `DELETE` | `/api/products/:id` | Admin, Sales (Owner) | Delete product |

### Uploads
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/uploads/signature` | Admin, Sales | Generate signed Cloudinary upload payload |

### Cart
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/cart` | Authenticated | Get current user's cart |
| `POST` | `/api/cart` | Authenticated | Add item or increment quantity |
| `PATCH` | `/api/cart/:productId` | Authenticated | Set item quantity |
| `DELETE` | `/api/cart/:productId` | Authenticated | Remove item from cart |
| `DELETE` | `/api/cart` | Authenticated | Clear cart |

### Wishlist
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/wishlist` | Authenticated | Get current user's wishlist |
| `POST` | `/api/wishlist` | Authenticated | Add product to wishlist (deduplicated) |
| `DELETE` | `/api/wishlist/:productId` | Authenticated | Remove product from wishlist |

### Payments
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/payment/create-order` | Authenticated | Create Razorpay order & local `pending_payment` order |
| `POST` | `/api/payment/verify` | Authenticated | Verify signature & captured payment; deduct stock & sync cart |

### Orders
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/orders` | Authenticated | List orders scoped by role (`admin`, `sales`, `user`) |
| `GET` | `/api/orders/:id` | Authenticated | Get order enforcing role/ownership |
| `PATCH` | `/api/orders/:id/status` | Admin | Update order status with payment/inventory guards |

### Dashboard
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/dashboard/stats` | Admin | Fulfilled sales, captured payments, and entity counts |

---

## Deployment

### Backend (Render)
- **Root Directory:** `server`
- **Build Command:** `npm install`
- **Start Command:** `npm start` (`node src/server.js`)
- **Environment Variables:** Set `NODE_ENV=production`, `CLIENT_URL=https://lumos-cart.vercel.app`, `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLOUDINARY_*`, and `RAZORPAY_*`.

### Frontend (Vercel)
- **Root Directory:** `client`
- **Framework Preset:** Vite (`npm run build` -> `dist`)
- **Environment Variables:** Set `VITE_API_URL=https://lumoscart.onrender.com/api`.

*(Ensure MongoDB Atlas network access allows Render outbound connections, Cloudinary upload settings permit `jpg,jpeg,png,webp`, and Razorpay is kept in Test Mode.)*

---

## Known Limitations

- Authenticated end-to-end production flows (login, Cloudinary upload, cart/wishlist, Razorpay verification, orders, and dashboard) were verified primarily in local integration runs against MongoDB Atlas; only public health, product listing, CORS preflight, and frontend static serving were probed externally after deployment.
- The newest server-side `razorpay.payments.fetch` verification and transactional stock deduction logic was tested against MongoDB Atlas with a mocked `payments.fetch` callback for synthetic IDs rather than a new live Razorpay API call.
- Automated Razorpay refund execution and Razorpay webhook reconciliation for failed/abandoned payments are not implemented; `refund_required` orders require manual review.
- `server/src/server.js` calls `app.listen(PORT)` without explicitly passing `'0.0.0.0'`.
