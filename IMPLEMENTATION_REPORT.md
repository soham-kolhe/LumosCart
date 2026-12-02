# LumosCart – Implementation Report

**Assessment:** Lumos Logic Full Stack Developer Internship Technical Assessment  
**Project:** LumosCart (Role-Based E-Commerce Platform)  
**Repository:** https://github.com/soham-kolhe/LumosCart  
**Live Frontend:** https://lumos-cart.vercel.app  
**Live Backend:** https://lumoscart.onrender.com  

---

## 1. Project Overview

LumosCart is a full-stack, role-based e-commerce web application built on the MERN stack. It supports three distinct user roles with strict backend-enforced permissions:

- **Admin:** Full platform administration—manage all products, assign user roles (`admin`, `sales`, `user`), view all orders, manage order fulfillment transitions, and inspect revenue/inventory statistics.
- **Sales:** Seller capabilities—create products with Cloudinary image uploads, edit/delete only their own products, and view orders containing their products.
- **User:** Customer capabilities—browse, search, and filter products, manage persistent cart and wishlist items, complete Razorpay Test Mode checkout in INR, and track personal order history.

---

## 2. Technology Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`).
- **Backend:** Node.js (ES Modules), Express 5, `helmet`, `cors`, `express-rate-limit`, `dotenv`.
- **Database:** MongoDB Atlas with Mongoose 9 (including multi-document ACID transactions).
- **Authentication:** `bcryptjs` password hashing and `jsonwebtoken` (JWT Bearer tokens).
- **Media Storage:** Cloudinary (`cloudinary` v2 SDK) with signed direct browser uploads.
- **Payments:** Razorpay Node SDK (`razorpay`) + Razorpay Standard Checkout in Test Mode (INR).
- **Deployment:** Render (backend) and Vercel (frontend).

---

## 3. System Architecture

```mermaid
flowchart TD
    Client["React + Vite SPA (Vercel)"] -->|"HTTPS JSON + Bearer JWT"| API["Express 5 API (Render)"]

    subgraph Modules["Backend Architecture (server/src)"]
        Routes["Routes\n(auth, users, products, uploads, cart, wishlist, payment, orders, dashboard)"]
        Middleware["Middleware\n(helmet, cors, loginLimiter, protect, authorize, errorHandler)"]
        Controllers["Controllers & Models\n(User, Product, Cart, Wishlist, Order)"]
        Routes --> Middleware --> Controllers
    end

    API --> Modules
    Controllers -->|"Mongoose + Sessions"| Atlas[("MongoDB Atlas")]
    Controllers -->|"Signed Upload Params"| Cloudinary["Cloudinary"]
    Client -->|"Direct Image Upload"| Cloudinary
    Controllers -->|"Orders Create & Payments Fetch"| Razorpay["Razorpay API (Test Mode)"]
    Client -->|"Checkout Modal"| Razorpay
```

### Request Flow
1. Incoming HTTP requests pass through `helmet()`, explicit-allowlist `cors()`, and `express.json()` / `express.urlencoded()`.
2. Public endpoints (`/api/health`, `GET /api/products`, `POST /api/auth/register`, `POST /api/auth/login`) execute directly (with `loginLimiter` protecting `/api/auth/login`).
3. Protected endpoints pass through `protect` (verifies Bearer JWT and loads the current user from MongoDB) and, where required, `authorize(...roles)`.
4. Unmatched routes hit `notFound`, and all operational/validation/JWT/MongoDB errors route to centralized `errorHandler`.

---

## 4. Database Design

- **`User` (`server/src/models/User.js`):** `name`, `email` (unique, lowercase, trimmed), `password` (`select: false`, hashed via `pre('save')` with 12-round `bcryptjs` salt), `role` (`'admin' | 'sales' | 'user'`, default `'user'`).
- **`Product` (`server/src/models/Product.js`):** `name`, `description`, `price` (positive number), `category`, `imageUrl` (HTTP/HTTPS URL), `seller` (`ObjectId` ref `User`), `stock` (non-negative integer). Indexed on `{ category: 1, price: 1 }` and `{ seller: 1 }`.
- **`Cart` (`server/src/models/Cart.js`):** `user` (`ObjectId` ref `User`, `unique: true` enforcing one cart per user), `items` (`[{ product: ObjectId ref Product, quantity: positive integer }]`) with duplicate-product validation.
- **`Wishlist` (`server/src/models/Wishlist.js`):** `user` (`ObjectId` ref `User`, `unique: true`), `products` (`[ObjectId ref Product]`).
- **`Order` (`server/src/models/Order.js`):** `user` (`ObjectId` ref `User`), `items` (immutable snapshots: `product`, `seller`, `name`, `imageUrl`, `unitPricePaise`, `quantity`), `totalAmountPaise` (integer), `currency: 'INR'`, `razorpayOrderId` (unique), `razorpayPaymentId`, `paymentStatus` (`'pending' | 'paid' | 'failed'`), `orderStatus` (`'pending_payment' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'refund_required'`), `inventoryStatus` (`'pending' | 'deducted' | 'insufficient_stock'`), and `inventoryNote`. Indexed on `{ user: 1, createdAt: -1 }`, `{ 'items.seller': 1, createdAt: -1 }`, `paymentStatus`, and `orderStatus`.

---

## 5. Feature Implementation

### Authentication & RBAC
- `POST /api/auth/register` validates inputs, ignores any client-supplied `role`, and forces `role: 'user'`.
- `protect` verifies the JWT signature and loads the user from MongoDB (`User.findById(decoded.id).select('-password')`), ensuring deleted users or stale token claims cannot bypass access control.
- `authorize(...roles)` restricts routes by the database-backed `req.user.role`.
- `server/src/scripts/seedAdmin.js` (`npm run seed:admin`) idempotently creates the first admin from environment variables without logging secrets.
- `PATCH /api/users/:id/role` allows admins to assign roles while blocking self-role modification.

### Product Management & Cloudinary
- `GET /api/products` validates `page`, `limit`, `minPrice`, and `maxPrice`, escapes regex special characters for `search` and `category`, and returns paginated results with populated `seller` metadata.
- `POST /api/products` sets `seller: req.user._id` regardless of `req.body`. `PUT`/`DELETE` enforce `{ _id: id, seller: req.user._id }` in MongoDB queries for `sales` users while granting `admin` full access.
- `POST /api/uploads/signature` (`admin` and `sales` only) signs fixed server-controlled parameters (`timestamp`, `folder: 'lumoscart/products'`, `allowed_formats: 'jpg,jpeg,png,webp'`) with `CLOUDINARY_API_SECRET`. The browser uploads directly to Cloudinary and submits the returned `secure_url` as `imageUrl`.

### Cart & Wishlist
- All cart and wishlist queries scope strictly to `{ user: req.user._id }`.
- Cart additions and quantity updates validate product existence, `stock > 0`, and `quantity <= product.stock`, merging duplicate product additions.
- Wishlist additions use atomic `$addToSet` with `upsert: true`, preventing duplicates under concurrent calls.

### Razorpay Checkout & Transactional Inventory
- `POST /api/payment/create-order` computes totals exclusively from MongoDB `Product.price` converted to integer paise (`Math.round(price * 100)`), creates a Razorpay INR order, and saves a local `pending_payment` order.
- `POST /api/payment/verify`:
  1. Checks idempotency (`paymentStatus === 'paid'`) and rejects terminal `failed` orders.
  2. Verifies HMAC SHA-256 (`order.razorpayOrderId + '|' + razorpay_payment_id`) via `crypto.timingSafeEqual`.
  3. Fetches payment details from Razorpay (`rzp.client.payments.fetch`) **outside** the database transaction, verifying `order_id`, `status === 'captured'`, `amount`, and `currency`.
  4. Runs a Mongoose session transaction (`session.withTransaction`) to atomically claim the pending order (`paymentStatus: 'paid'`, `orderStatus: 'processing'`, `inventoryStatus: 'deducted'`), decrement each product's stock conditionally (`stock: { $gte: item.quantity }`), and selectively subtract only purchased quantities from the user's cart.
  5. If any item lacks stock, the transaction aborts and rolls back all prior deductions; the order is then conditionally updated to `paymentStatus: 'paid'`, `orderStatus: 'refund_required'`, `inventoryStatus: 'insufficient_stock'` with an `inventoryNote`, preserving the cart and returning an explicit manual-review notice.

### Orders & Admin Dashboard
- `GET /api/orders` and `GET /api/orders/:id` enforce role-based visibility (`admin`: all, `sales`: `'items.seller': req.user._id`, `user`: `user: req.user._id`) and populate customer `name` and `email`.
- `PATCH /api/orders/:id/status` enforces strict state transitions on the backend: `'shipped'` is permitted only when `paymentStatus === 'paid'`, `inventoryStatus === 'deducted'`, and `orderStatus === 'processing'`. Unpaid orders (`pending_payment` or legacy unpaid `processing`) can only be cancelled.
- `GET /api/dashboard/stats` separates `fulfilledSalesInr` (paid orders excluding `refund_required` and `cancelled`) from `capturedPaymentsInr` (all `paid` orders) and reports `refundRequiredOrders` separately.

---

## 6. Security Measures

- Passwords hashed with `bcryptjs` (12 rounds) and excluded via `select: false` and `toJSON`.
- Role permissions (`admin`, `sales`, `user`) and ownership checks enforced on the backend.
- Login endpoint rate-limited (`10` requests per 15 minutes per IP) and security headers applied via `helmet()`.
- Secrets (`MONGO_URI`, `JWT_SECRET`, `CLOUDINARY_API_SECRET`, `RAZORPAY_KEY_SECRET`) kept solely in backend environment variables; `.env` files are excluded via `.gitignore`.
- Server-side price/paise calculation, timing-safe HMAC verification, and captured-payment verification.
- Explicit CORS allowlist (`http://localhost:5173`, `https://lumos-cart.vercel.app`, and `CLIENT_URL`) with `credentials: true` and no wildcard origin.

---

## 7. Testing and Verification

### A. Backend Integration Tests (MongoDB Atlas)
- **Auth & RBAC:** Verified registration (forced `role: 'user'`), duplicate email rejection (`409`), login, invalid password rejection (`401`), `/api/auth/me`, admin user listing, role assignment, and self-role protection (`400`).
- **Products & Ownership:** Verified public listing, search/category/price filtering, `403` for normal users and cross-seller `PUT`/`DELETE`, and `admin` override.
- **Cart & Wishlist:** Verified empty cart initialization, duplicate merge, stock/quantity validation, out-of-stock rejection, wishlist deduplication, and cross-user isolation.
- **Transactional Inventory & Order Transitions:** Executed against MongoDB Atlas with a mocked `payments.fetch` callback for synthetic IDs—verified multi-product stock deduction, transaction rollback on insufficient stock, `refund_required` flagging without clearing cart, selective cart sync preserving post-checkout additions, concurrent race-condition safety (zero negative stock), duplicate callback idempotency, and strict `PATCH /api/orders/:id/status` transition guards.

### B. Frontend Build and Lint
- `npm --prefix client run build` passed cleanly (`545ms`, Vite production bundle).
- `npm --prefix client run lint` passed cleanly (`eslint .`, 0 errors, 0 warnings).

### C. External Production Probes
- `GET https://lumoscart.onrender.com/api/health` returned `200`.
- `GET https://lumoscart.onrender.com/api/products?page=1&limit=3` returned `200`.
- `OPTIONS https://lumoscart.onrender.com/api/products` (`Origin: https://lumos-cart.vercel.app`) returned `204` with `Access-Control-Allow-Origin: https://lumos-cart.vercel.app`.
- `GET https://lumos-cart.vercel.app` returned `200`.
- **Unverified externally:** Authenticated production flows (login, cart/wishlist mutations, admin dashboard, and order transitions) were not executed against the live deployed URLs during the production audit.

### D. Manual Browser & External Service Verification
- **Cloudinary:** Direct browser upload was confirmed working by the developer; automated local test verified backend signature generation logic with in-memory credentials.
- **Razorpay Test Mode:** One domestic-card Razorpay Test Mode transaction was completed earlier in the project. However, the newer `rzp.client.payments.fetch` server-side verification step was tested locally with a mocked callback rather than a fresh live Razorpay API call, and the external failed-payment checkout lifecycle was not fully tested.

### E. Challenges and Solutions
1. **CORS Mismatch on Vercel:** Initial Render configuration returned `http://localhost:5173` when `CLIENT_URL` was unset. Solved by implementing a normalized explicit origin allowlist in `server/src/app.js`.
2. **Double Slashes & Missing `/api` Prefix:** Production requests hit `//products` when `VITE_API_URL` lacked `/api` or had a trailing slash. Solved via `normalizeApiBaseUrl` and `buildUrl` in `client/src/services/api.js`.
3. **Concurrent Inventory Overselling:** Simultaneous checkouts could race for the last unit. Solved using MongoDB ACID transactions with conditional `stock: { $gte: quantity }` updates and `refund_required` fallback for captured payments.
4. **Unpaid Order Shipping Bug:** Unpaid orders previously initialized as `processing` could show shipping actions. Solved by introducing `pending_payment` and enforcing `paymentStatus === 'paid' && inventoryStatus === 'deducted' && orderStatus === 'processing'` on the backend.

---

## 8. Git Workflow

The repository uses feature branches merged into `main` via GitHub Pull Requests:
- `7052864` — `Initial commit`
- `f9bcd73` — `chore: initialize MERN application`
- `027c49a` — `feat: implement authentication and role-based access`
- `f5379b2` — `feat: implement product management and cloudinary uploads`
- `bb99cb8` — `feat: add cart and wishlist functionality`
- `2ffb224` — `feat: integrate Razorpay for payment processing and add order management features`
- `1dd9b45` — `Merge pull request #1 from soham-kolhe/feat/cart-wishlist`
- `65ffafb` — `feat: enhance API URL normalization and improve CORS configuration`
- `6c8d99e` — `Merge pull request #2 from soham-kolhe/feat/cart-wishlist`
- `927ceaf` — `feat: implement transactional inventory management`
- `fe8cd7a` — `Merge pull request #3 from soham-kolhe/feat/cart-wishlist`
- Active branch `feat/frontend-polish` contains the UI/UX polish, Admin Order transition guards, and this final documentation ahead of PR merge to `main`.

---

## 9. Deployment

- **Frontend (Vercel):** https://lumos-cart.vercel.app (root `client`, `VITE_API_URL=https://lumoscart.onrender.com/api`).
- **Backend (Render):** https://lumoscart.onrender.com (root `server`, `npm start`).

---

## 10. Known Limitations and Future Improvements

- **Automated Refunds & Webhooks:** `refund_required` orders require manual refund handling; integrating Razorpay Refunds API and webhook listeners (`payment.captured`, `payment.failed`) would automate reconciliation.
- **Live Production E2E Verification:** Full authenticated flows and the updated `payments.fetch` verification should be exercised once end-to-end on the deployed Vercel + Render instances after merging `feat/frontend-polish`.
- **Server Host Binding:** `server/src/server.js` can be updated to explicitly bind `'0.0.0.0'` alongside `process.env.PORT`.
- **Sorting & Sales Filter Scope:** Storefront sorting and the Sales `My Products` toggle currently operate on the active paginated slice; moving `sort` and `seller` query parameters to `GET /api/products` would apply them across all pages.

---

## 11. Conclusion

LumosCart demonstrates end-to-end full-stack engineering across React, Express, and MongoDB Atlas—combining role-based access control, signed third-party media uploads, server-verified payment processing, ACID inventory transactions, and production deployment configuration.
