# ⚙️ CIRCLE APP — BACKEND API

> **RESTful API Server for the Circle Social Media Platform**  
> Engineered with **Node.js + Express + TypeScript**, backed by **PostgreSQL & Prisma ORM**, and integrated with **Cloudinary** & **Nodemailer**.

---

<div align="center">

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.19.2-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.5.3-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-5.22.0-2D3748?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Cloudinary](https://img.shields.io/badge/Cloudinary-2.2.0-3448C5?style=for-the-badge&logo=cloudinary&logoColor=white)](https://cloudinary.com/)

</div>

---

## 🌟 Overview

This is the backend service for **Circle App**, providing secure authentication, thread/reply management, multi-image media uploads, social graph (follow/unfollow), likes, user search, and profile customization.

---

## 🚀 Key Features

- 🔐 **JWT Authentication & Security**
  - Password hashing with `bcrypt`.
  - Request payload validation with `Joi`.
  - Bearer token verification middleware (`authentication.ts`).
  - Password reset flow via `Nodemailer` (Gmail transport) with 15-minute expiring JWT tokens.

- 🖼️ **Media Upload Pipeline (`Multer` + `Cloudinary`)**
  - Supports multi-file uploads (`image` up to 4 files, `avatar` 1 file, `cover` 1 file) with a **4 MB** per-file limit.
  - Automatically uploads assets to Cloudinary folders (`Threads` and `Profiles`) and attaches secure URLs to `req.body`.

- 🗄️ **Database & ORM**
  - Managed with **Prisma Client** (`@prisma/client`) and PostgreSQL (`pg`).

- ☁️ **Cloud Deployment Ready**
  - Pre-configured for **Railway** (`railway.json` with Nixpacks) and **Vercel** (`vercel.json`).

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Runtime** | Node.js |
| **Language** | TypeScript `5.5.3` |
| **Framework** | Express `4.19.2` |
| **ORM & Database** | Prisma `5.22.0` + PostgreSQL (`pg 8.11.5`) |
| **Auth & Security** | `jsonwebtoken 9.0.2`, `bcrypt 5.1.1`, `cors 2.8.5`, `joi 17.12.3` |
| **Uploads & Storage** | `multer 1.4.5-lts.1`, `cloudinary 2.2.0` |
| **Email** | `nodemailer 6.9.16` |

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
   Create a `.env` file in the root directory:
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
   EMAIL_PASSWORD="your_app_password"
   FRONTEND_URL="http://localhost:5173"
   ```

4. **Setup Prisma Schema & Generate Prisma Client:**
   > **Note:** This repository does not include a pre-committed `prisma/schema.prisma` file. Running `npx prisma generate` without it will show a warning (`We could not find your Prisma schema at prisma/schema.prisma`).

   - **If your PostgreSQL database already has existing tables** (e.g., Supabase / Railway / local PostgreSQL):
     ```bash
     npx prisma init --datasource-provider postgresql
     # Ensure DATABASE_URL in .env points to your PostgreSQL database, then introspect:
     npx prisma db pull
     npx prisma generate
     ```
   - **If you are starting from an empty database**, define your models (`User`, `Profile`, `Thread`, `ThreadImage`, `Like`, `Follow`) in `prisma/schema.prisma` and run:
     ```bash
     npx prisma migrate dev --name init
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

---

## 🔌 API Endpoints

### User & Auth
| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/register` | `POST` | No | Register a new user |
| `/login` | `POST` | No | Login and get JWT token |
| `/auth/check` | `GET` | Yes | Validate active JWT token |
| `/users` | `GET` | Yes | Get all users |
| `/search-user` | `GET` | No | Search users |
| `/user-detail/:userId` | `GET` | No | Get user detail by ID |
| `/user-suggest` | `GET` | Yes | Get suggested users |
| `/forgot-password` | `POST` | No | Send password reset email |
| `/reset-password` | `POST` | No | Reset password with token |

### Profile
| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/profile` | `GET` | Yes | Get current user's profile |
| `/profile/:id` | `GET` | Yes | Get profile |
| `/profile` | `PATCH` | Yes | Update profile, `avatar`, and `cover` |
| `/detail-profile/:userId` | `GET` | No | Get profile detail by user ID |
| `/all-profile` | `GET` | No | Get all user profiles |

### Threads & Replies
| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/thread` | `POST` | Yes | Create thread or reply (up to 4 `image` files) |
| `/threads` | `GET` | No | Get all threads |
| `/thread/:id` | `GET` | No | Get thread by ID |
| `/my-thread` | `GET` | Yes | Get current user's threads |
| `/thread-user/:userId` | `GET` | No | Get threads by user ID |
| `/replies/:id` | `GET` | Yes | Get replies for a thread |
| `/thread/:threadId` | `DELETE` | Yes | Delete a thread |

### Likes & Follows
| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/like` | `POST` | Yes | Toggle like on a thread |
| `/likes/:threadId` | `GET` | Yes | Get likes for a thread |
| `/like/:threadId` | `GET` | Yes | Get current user's like status |
| `/follow` | `POST` | Yes | Toggle follow/unfollow |
| `/follower` | `GET` | Yes | Get followers list |
| `/following` | `GET` | Yes | Get following list |
| `/following-by-id` | `POST` | Yes | Get following status by user ID |
| `/user-not-follow` | `POST` | Yes | Get users not yet followed |

---

## 📄 License

Licensed under the **ISC License**.
