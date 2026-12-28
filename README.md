# ⚙️ CIRCLE APP — BACKEND API

> **RESTful API & Real-Time WebSocket Server for the Circle Social Media Platform**  
> Engineered with **Node.js + Express + TypeScript**, backed by **PostgreSQL & Prisma ORM**, powered by **Socket.io**, **Cloudinary**, **Nodemailer**, **Helmet**, and **Express Rate Limit**.

---

<div align="center">

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.19.2-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5.3-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-5.22.0-2D3748?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Socket.io](https://img.shields.io/badge/Socket.io-4.8.4-010101?style=for-the-badge&logo=socketdotio&logoColor=white)](https://socket.io/)
[![Cloudinary](https://img.shields.io/badge/Cloudinary-2.2.0-3448C5?style=for-the-badge&logo=cloudinary&logoColor=white)](https://cloudinary.com/)

</div>

---

## 🌟 Overview

This is the backend service for **Circle App**, providing secure JWT authentication, thread/reply/edit management, pagination, hashtag & media search, bookmarks, real-time notifications & direct messaging via **Socket.io**, multi-image media uploads, social graph (follow/unfollow + `Follow Back` status), and a live **Server Telemetry Dashboard** on `GET /`.

---

## 🚀 Key Features

- 🔐 **JWT Authentication & Security Hardening**
  - Password hashing with `bcrypt`, payload validation with `Joi`, and unified `JWT_SECRET` verification middleware (`401 Unauthorized` on invalid/expired tokens).
  - HTTP security headers with **Helmet** (`helmet 8.3.0`).
  - Brute-force & email-spam protection with **Express Rate Limit** (`authLimiter`, `forgotPasswordLimiter`, and global `apiLimiter`).
  - Password reset flow via `Nodemailer` (Gmail SMTP) with a branded dark-luxury HTML email template and inline Circle logo (`cid:circle-logo`).

- ⚡ **Real-Time Engine (`Socket.io`)**
  - Authenticated WebSocket rooms (`user:${userId}`) for instant **Direct Messages** (`receive_message`), **Notifications** (`new_notification`), and **Follow/Followers** updates (`follow_updated`).

- 📊 **Live Server Telemetry Dashboard (`GET /`), Health Check & Graceful Shutdown**
  - Real-time Server-Sent Events (SSE) monitor with **GSAP SVG Motion** (animated Circle SVG logo & pulsing SVG metric icons), displaying **Success (`2xx/3xx`)**, **Warning (`4xx`)**, and **Error (`5xx`)** request counts, latency, RAM/DB health, HTML5 Canvas **Live Traffic Timeline**, and **Status Distribution** donut chart.
  - `GET /api/v1/health` checks PostgreSQL connectivity (`prisma.$queryRaw`), latency, uptime, and memory usage (`200` / `503`), while `SIGTERM`/`SIGINT` handlers gracefully close Socket.IO, HTTP server, Prisma, and PostgreSQL pool.
- 📚 **Interactive API Docs (`GET /api-docs` & `GET /api-docs.json`)**
  - Swagger / OpenAPI 3.0 interactive documentation powered by `swagger-jsdoc` and `swagger-ui-express` with JWT `BearerAuth` support.
  - `GET /api/v1/health` checks PostgreSQL connectivity (`prisma.$queryRaw`), latency, uptime, and memory usage (`200` / `503`), while `SIGTERM`/`SIGINT` handlers gracefully close Socket.IO, HTTP server, Prisma, and PostgreSQL pool.
- 📚 **Interactive API Docs (`GET /api-docs` & `GET /api-docs.json`)**
  - Swagger / OpenAPI 3.0 interactive documentation powered by `swagger-jsdoc` and `swagger-ui-express` with JWT `BearerAuth` support.
  - Real-time Server-Sent Events (SSE) monitor displaying **Success (`2xx/3xx`)**, **Warning (`4xx`)**, and **Error (`5xx`)** request counts, latency, RAM/DB health, HTML5 Canvas **Live Traffic Timeline**, and **Status Distribution** donut chart.

- 🖼️ **Media Upload Pipeline (`Multer` + `Cloudinary`)**
  - Supports unlimited multi-image and video uploads on threads (`image`), plus `avatar` and `cover` uploads, streamed via `os.tmpdir()` disk storage, 6 MB chunked Cloudinary `upload_large` for videos, sequential upload processing, Cloudinary quota `413` handling, and automatic temp-file cleanup.

- 🗳️ **Thread Polls, Link Previews & Moderation**
  - Thread **Poll / Voting** (`Poll`, `PollOption`, `PollVote`) with `POST /thread/poll/vote`.
  - **Open Graph Link Preview** (`GET /link-preview?url=...`) with 30m in-memory TTL cache and SSRF protection.
  - **Block / Mute User & Report Thread** (`/moderation/block`, `/moderation/mute`, `/moderation/blocked`, `/moderation/muted`, `/moderation/report`) with feed & DM enforcement.
  - **Admin Panel, Word Filter & Account Moderation** (`/admin/*` protected by `requireAdmin`): manage `BlockedWord` rules (enforced across threads, poll options, DMs, and profile bio/fullname/username), dismiss or delete reported threads, filter/paginate users (`status`, `page`, `limit`), suspend users (`1–1825` days with optional `suspendReason` shown on `403` responses), permanently ban/unban emails (`BannedEmail`), and promote/demote `USER` ↔ `ADMIN` roles. Covered by `tests/adminWordFilter.test.ts`.
- 💬 **DM Media, Unsend, Read Receipts & Web Push Notifications**
  - Direct Messages support **image/video attachments** (`Message.mediaUrl` via Cloudinary), **unsend/delete** (`DELETE /messages/:messageId` + `message_deleted` Socket.IO event), plus `typing`, `stop_typing`, `mark_read`, `messages_read`, and `user_status` events (`Message.readAt`, `User.lastSeen`).
  - **Web Push Notifications** (`web-push` + VAPID `PushSubscription`) deliver background browser alerts for `LIKE`, `REPLY`, `FOLLOW`, `REPOST`, and new DMs even when tabs are closed (tested in `tests/pushNotification.test.ts`).
- 🛡️ **Centralized Error Handling, Observability & Docker**
  - Global `notFoundHandler` (`404`) and `globalErrorHandler` (Multer `413`, invalid JSON `400`, production-safe `500`), structured logging with `X-Request-Id`, **Sentry (`@sentry/node`)** error & Express tracing (`SENTRY_DSN`), plus `Dockerfile` and root `docker-compose.yml`.
- 🗄️ **Database & ORM (`Prisma` + `PostgreSQL`)**
  - Includes `prisma/schema.prisma`, `prisma/seed.ts` (admin user seeding + `Role`), performance `@@index` directives, and `prisma/migrations/`.

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Runtime** | Node.js (with `SlowBuffer` polyfill for Node 25+ compatibility) |
| **Language** | TypeScript `5.5.3` |
| **Framework** | Express `4.19.2` |
| **Real-Time** | Socket.io `4.8.4` + Server-Sent Events (SSE) |
| **ORM & Database** | Prisma `5.22.0` + PostgreSQL (`pg 8.11.5`) |
| **Auth & Security** | `jsonwebtoken 9.0.2`, `bcrypt 5.1.1`, `helmet 8.3.0`, `express-rate-limit 8.7.5`, `cors 2.8.5`, `joi 17.12.3` |
| **Uploads & Storage** | `multer 1.4.5-lts.1`, `cloudinary 2.2.0` |
| **Email, Push & Observability** | `nodemailer 6.9.16`, `web-push 3.6.7`, `@sentry/node`, `date-fns 3.6.0`, `dotenv 16.4.5` |
| **API Docs** | `swagger-jsdoc`, `swagger-ui-express`, `@types/swagger-jsdoc`, `@types/swagger-ui-express` (`GET /api-docs` & `GET /api-docs.json`) |
| **Lint & Format** | `eslint`, `@typescript-eslint/*`, `prettier`, `eslint-config-prettier` |
| **Testing** | `vitest 5.1.2`, `vite`, `supertest`, `@types/supertest` |

---

## ⚡ Quick Start Guide

1. **Clone the repository:**
   ```bash
   git clone https://github.com/ravano-2464/Circle_Apps-Backend.git
   cd Circle_Apps-Backend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   Copy `.env-example` to `.env` and fill in your values:
   ```env
   PORT=3000
   DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE"
   POSTGRES_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE"
   JWT_SECRET="your_jwt_secret"
   SECRET_KEY="your_secret_key"

   CLOUDINARY_CLOUD_NAME="your_cloud_name"
   CLOUDINARY_API_KEY="your_api_key"
   CLOUDINARY_API_SECRET="your_api_secret"

   EMAIL_USER="your_email@gmail.com"
   EMAIL_PASSWORD="your_gmail_app_password"
   FRONTEND_URL="http://localhost:5173"

   # Optional Web Push (auto-generated fallback if omitted)
   VAPID_PUBLIC_KEY="your_vapid_public_key"
   VAPID_PRIVATE_KEY="your_vapid_private_key"
   VAPID_SUBJECT="mailto:admin@circleapp.local"

   # Optional Telemetry, Security, Multi-Instance & Sentry
   TELEMETRY_TOKEN="optional_telemetry_token"
   REDIS_URL=""
   TOTP_ENCRYPTION_KEY="optional_32_byte_key"
   REQUIRE_ADMIN_2FA=false
   SENTRY_DSN=""
   ```

4. **Run Prisma Migrations & Generate Prisma Client:**
   ```bash
   npx prisma migrate deploy
   npx prisma generate
   ```

5. **Run in development mode:**
   ```bash
   npm run dev
   ```

6. **Build & run for production:**
   ```bash
   npm run build
   npm start
   ```

---

## 📜 Available Scripts

| Script | Command | Description |
|---|---|---|
| `npm run dev` | `nodemon index.ts` | Start development server with hot reload |
| `npm run build` | `tsc` | Compile TypeScript to `dist/` |
| `npm run watch` | `tsc -w` | Watch and compile TypeScript files |
| `npm start` | `node dist/index.js` | Run compiled production server |
| `npm run migrate` | `prisma migrate deploy` | Apply pending Prisma migrations |
| `npm run postinstall` | `prisma generate` | Generate Prisma Client |
| `npm test` | `vitest run` | Run automated unit & API integration tests (including `adminWordFilter.test.ts` & `pushNotification.test.ts`) |
| `npm run test:watch` | `vitest` | Run tests in watch mode |
| `npm run lint` | `eslint . --ext .ts` | Check TypeScript code quality with ESLint |
| `npm run lint:fix` | `eslint . --ext .ts --fix` | Auto-fix ESLint issues |
| `npm run format` | `prettier --write "src/**/*.ts" "tests/**/*.ts"` | Format Backend source & test files with Prettier |
| `npm run format:check` | `prettier --check "src/**/*.ts" "tests/**/*.ts"` | Verify Prettier formatting |
| `npm run seed` | `ts-node prisma/seed.ts` | Seed initial ADMIN user and profile |
| `npm run sentry:sourcemaps` | `sentry sourcemaps inject ./dist && sentry sourcemaps upload ...` | Inject debug IDs and upload `dist/` source maps to Sentry (requires `SENTRY_AUTH_TOKEN`) |

---

## 🔌 API Endpoints

### Telemetry & Health
| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/` | `GET` | No | Live Server Telemetry HTML Dashboard |
| `/api/server-stats` | `GET` | No | JSON snapshot of server metrics & request logs |
| `/api/server-stats/stream` | `GET` | No | SSE real-time telemetry stream |
| `/api/v1/health` | `GET` | No | PostgreSQL (`$queryRaw`), uptime & memory health check |
| `/api-docs` | `GET` | No | Interactive Swagger / OpenAPI 3.0 UI |
| `/api-docs.json` | `GET` | No | Raw OpenAPI 3.0 JSON specification |

### User & Auth
| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/register` | `POST` | No | Register a new user (rate-limited) |
| `/login` | `POST` | No | Login and get JWT token (rate-limited) |
| `/auth/check` | `GET` | Yes | Validate active JWT token |
| `/users` | `GET` | Yes | Get all users |
| `/search-user` | `GET` | No | Search users by name or username |
| `/user-detail/:userId` | `GET` | No | Get user detail by ID |
| `/user-username/:username` | `GET` | No | Resolve `@username` to user ID |
| `/user-suggest` | `GET` | Yes | Get suggested users |
| `/forgot-password` | `POST` | No | Send password reset email (rate-limited) |
| `/reset-password` | `POST` | No | Reset password with token (rate-limited) |
| `/auth/change-password` | `PATCH` | Yes | Change password while logged in |

### Profile
| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/profile` | `GET` | Yes | Get current user's profile |
| `/profile/:id` | `GET` | Yes | Get profile |
| `/profile` | `PATCH` | Yes | Update profile, `avatar`, and `cover` |
| `/detail-profile/:userId` | `GET` | No | Get profile detail by user ID |
| `/all-profile` | `GET` | No | Get all user profiles |

### Threads, Search & Replies
| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/thread` | `POST` | Yes | Create thread or reply (up to 4 `image` files) |
| `/thread/repost` | `POST` | Yes | Repost or Quote Thread (with optional comment & `REPOST` notification) |
| `/thread/poll/vote` | `POST` | Yes | Vote on a thread poll option |
| `/link-preview` | `GET` | No | Fetch Open Graph preview for an external URL |
| `/threads` | `GET` | No | Get paginated public threads (`?page=&limit=`) |
| `/threads/following` | `GET` | Yes | Get paginated threads from followed users |
| `/threads/trending` | `GET` | No | Get top trending `#hashtags` |
| `/threads/hashtag/:tag` | `GET` | No | Get threads matching `#tag` |
| `/search-threads` | `GET` | No | Search threads by text/hashtag (`?query=&media=true&video=true`) |
| `/thread/:id` | `GET` | No | Get thread by ID |
| `/my-thread` | `GET` | Yes | Get current user's threads |
| `/thread-user/:userId` | `GET` | No | Get threads by user ID |
| `/replies/:id` | `GET` | Yes | Get paginated replies for a thread |
| `/thread/:threadId` | `PATCH` | Yes | Edit thread content (`isEdited: true`) |
| `/thread/:threadId/pin` | `PATCH` | Yes | Pin or unpin a thread on profile (`isPinned`) |
| `/thread/:threadId` | `DELETE` | Yes | Delete a thread |

### Likes, Follows & Bookmarks
| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/like` | `POST` | Yes | Toggle like on a thread |
| `/likes/:threadId` | `GET` | Yes | Get likes for a thread |
| `/like/:threadId` | `GET` | Yes | Get current user's like status |
| `/follow` | `POST` | Yes | Toggle follow/unfollow (emits `follow_updated`) |
| `/follower` | `GET` | Yes | Get followers list |
| `/following` | `GET` | Yes | Get following list |
| `/following-by-id` | `POST` | Yes | Get follow & `isFollowedBy` status |
| `/user-not-follow` | `POST` | Yes | Get users not yet followed |
| `/bookmark` | `POST` | Yes | Toggle bookmark on a thread |
| `/bookmarks` | `GET` | Yes | Get saved bookmarked threads |
| `/bookmark/:threadId` | `GET` | Yes | Get bookmark status for a thread |

### Notifications & Direct Messages
| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/notifications` | `GET` | Yes | Get user notifications & `unreadCount` |
| `/notifications/:id/read` | `PATCH` | Yes | Mark a notification as read |
| `/notifications/read-all` | `PATCH` | Yes | Mark all notifications as read |
| `/messages/conversations` | `GET` | Yes | Get DM conversation summaries & `totalUnread` |
| `/messages/:partnerId` | `GET` | Yes | Get 1-on-1 chat history with a user |
| `/messages` | `POST` | Yes | Send DM (text and/or image/video `media`) and emit `receive_message` |
| `/messages/:messageId` | `DELETE` | Yes | Unsend/delete own DM and emit real-time `message_deleted` |
| `/push/vapid-public-key` | `GET` | No | Get VAPID public key for Web Push subscriptions |
| `/push/subscribe` | `POST` | Yes | Save browser Web Push subscription |
| `/push/unsubscribe` | `DELETE` | Yes | Remove browser Web Push subscription |

### Moderation
| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/moderation/block` | `POST` | Yes | Block or unblock a user |
| `/moderation/mute` | `POST` | Yes | Mute or unmute a user |
| `/moderation/blocked` | `GET` | Yes | List users blocked by current user |
| `/moderation/muted` | `GET` | Yes | List users muted by current user |
| `/moderation/status/:targetUserId` | `GET` | Yes | Get block & mute status for a user |
| `/moderation/report` | `POST` | Yes | Report a thread |

### Admin (`ADMIN` Role Required)
| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/admin/blocked-words` | `GET` | Admin | List all configured `BlockedWord` filter rules |
| `/admin/blocked-words` | `POST` | Admin | Add a new blocked word (`409` if duplicate) |
| `/admin/blocked-words/:id/toggle` | `PATCH` | Admin | Toggle a blocked word active/inactive status |
| `/admin/blocked-words/:id` | `DELETE` | Admin | Delete a blocked word rule |
| `/admin/reports` | `GET` | Admin | List reported threads with reporter & author details |
| `/admin/reports/:id` | `DELETE` | Admin | Dismiss/close a thread report |
| `/admin/threads/:threadId` | `DELETE` | Admin | Delete a reported thread |
| `/admin/users` | `GET` | Admin | List users with `?search=`, `?status=` (`all\|active\|suspended\|admin`), & `?page=&limit=` |
| `/admin/users/:id/suspend` | `PATCH` | Admin | Suspend a user account (`days`: `1–1825`, optional `reason`) |
| `/admin/users/:id/unsuspend` | `PATCH` | Admin | Lift an active user suspension |
| `/admin/users/:id/ban` | `DELETE` | Admin | Permanently delete user & block email in `BannedEmail` |
| `/admin/users/:id/role` | `PATCH` | Admin | Update user role (`USER` or `ADMIN`) |
| `/admin/banned-emails` | `GET` | Admin | List permanently banned email addresses |
| `/admin/banned-emails/:id` | `DELETE` | Admin | Unban an email address so it can register again |

---

## 📄 License

Licensed under the **ISC License**.
