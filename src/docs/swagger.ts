import swaggerJsdoc from "swagger-jsdoc";

const bearerSecurity = [{ bearerAuth: [] }];

const errorResponse = {
  type: "object",
  properties: {
    status: { type: "boolean", example: false },
    message: { type: "string", example: "Error message" },
  },
};

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: "3.0.3",
    info: {
      title: "Circle Apps REST API",
      version: "1.0.0",
      description:
        "Interactive REST API documentation for Circle Apps (Auth, Users, Profiles, Threads, Replies, Reposts, Pinned Threads, Likes, Follows, Notifications, Bookmarks, Direct Messages, and Server Telemetry).",
    },
    servers: [
      {
        url: "/",
        description: "Current server",
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "Enter JWT token obtained from POST /login",
        },
      },
      schemas: {
        ErrorResponse: errorResponse,
        RegisterRequest: {
          type: "object",
          required: ["fullname", "username", "email", "password"],
          properties: {
            fullname: { type: "string", example: "Jane Doe" },
            username: { type: "string", example: "janedoe" },
            email: { type: "string", format: "email", example: "jane@example.com" },
            password: { type: "string", format: "password", example: "Secret123!" },
          },
        },
        LoginRequest: {
          type: "object",
          required: ["username", "password"],
          properties: {
            username: { type: "string", example: "janedoe" },
            password: { type: "string", format: "password", example: "Secret123!" },
          },
        },
        ForgotPasswordRequest: {
          type: "object",
          required: ["email"],
          properties: {
            email: { type: "string", format: "email", example: "jane@example.com" },
          },
        },
        ResetPasswordRequest: {
          type: "object",
          required: ["token", "newPassword"],
          properties: {
            token: { type: "string", example: "reset-token-string" },
            newPassword: { type: "string", format: "password", example: "NewSecret123!" },
          },
        },
        ThreadIdBody: {
          type: "object",
          required: ["threadId"],
          properties: {
            threadId: { type: "integer", example: 1 },
          },
        },
        RepostBody: {
          type: "object",
          required: ["threadId"],
          properties: {
            threadId: { type: "integer", example: 1 },
            content: {
              type: "string",
              nullable: true,
              example: "Optional quote comment",
            },
          },
        },
        UpdateThreadBody: {
          type: "object",
          required: ["content"],
          properties: {
            content: { type: "string", example: "Updated thread content" },
          },
        },
        FollowBody: {
          type: "object",
          required: ["followingId"],
          properties: {
            followingId: { type: "integer", example: 2 },
          },
        },
        SendMessageBody: {
          type: "object",
          required: ["receiverId", "content"],
          properties: {
            receiverId: { type: "integer", example: 2 },
            content: { type: "string", example: "Hello!" },
          },
        },
      },
    },
    tags: [
      { name: "Auth", description: "Authentication & password recovery" },
      { name: "Users", description: "User directory & search" },
      { name: "Profile", description: "User profile & avatar/cover uploads" },
      { name: "Threads", description: "Threads, replies, reposts, pinning & search" },
      { name: "Likes", description: "Thread likes" },
      { name: "Follows", description: "Followers & following relationships" },
      { name: "Notifications", description: "User notifications" },
      { name: "Bookmarks", description: "Saved thread bookmarks" },
      { name: "Messages", description: "Direct messages" },
      { name: "Moderation", description: "Block, mute users, and report threads" },
      { name: "Admin", description: "Admin panel: word filter & reports" },
      { name: "System", description: "Server telemetry" },
    ],
    paths: {
      "/register": {
        post: {
          tags: ["Auth"],
          summary: "Register a new user",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/RegisterRequest" },
              },
            },
          },
          responses: {
            201: { description: "User registered successfully" },
            400: { description: "Validation or duplicate user error" },
          },
        },
      },
      "/login": {
        post: {
          tags: ["Auth"],
          summary: "Login and obtain JWT token",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/LoginRequest" },
              },
            },
          },
          responses: {
            200: { description: "Authenticated with JWT token" },
            401: { description: "Invalid credentials" },
          },
        },
      },
      "/auth/change-password": {
        patch: {
          tags: ["Auth"],
          summary: "Change password while logged in",
          security: bearerSecurity,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["currentPassword", "newPassword"],
                  properties: {
                    currentPassword: { type: "string", format: "password" },
                    newPassword: { type: "string", format: "password" },
                  },
                },
              },
            },
          },
          responses: {
            200: { description: "Password updated successfully" },
            400: { description: "Invalid current password or short new password" },
          },
        },
      },

      "/auth/check": {
        get: {
          tags: ["Auth"],
          summary: "Verify current JWT token",
          security: bearerSecurity,
          responses: {
            200: { description: "Token is valid" },
            401: { description: "Unauthorized" },
          },
        },
      },
      "/forgot-password": {
        post: {
          tags: ["Auth"],
          summary: "Request password reset email",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForgotPasswordRequest" },
              },
            },
          },
          responses: {
            200: { description: "Reset email processed" },
          },
        },
      },
      "/reset-password": {
        post: {
          tags: ["Auth"],
          summary: "Reset password with token",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ResetPasswordRequest" },
              },
            },
          },
          responses: {
            200: { description: "Password reset successfully" },
            400: { description: "Invalid or expired token" },
          },
        },
      },

      "/users": {
        get: {
          tags: ["Users"],
          summary: "List users",
          security: bearerSecurity,
          responses: { 200: { description: "List of users" } },
        },
      },
      "/search-user": {
        get: {
          tags: ["Users"],
          summary: "Search users by query",
          parameters: [
            {
              name: "query",
              in: "query",
              required: false,
              schema: { type: "string" },
            },
          ],
          responses: { 200: { description: "Matching users" } },
        },
      },
      "/user-detail/{userId}": {
        get: {
          tags: ["Users"],
          summary: "Get user details by ID",
          parameters: [
            {
              name: "userId",
              in: "path",
              required: true,
              schema: { type: "integer" },
            },
          ],
          responses: { 200: { description: "User detail" } },
        },
      },
      "/user-username/{username}": {
        get: {
          tags: ["Users"],
          summary: "Get user by username",
          parameters: [
            {
              name: "username",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: { 200: { description: "User detail" } },
        },
      },
      "/user-suggest": {
        get: {
          tags: ["Users"],
          summary: "Get suggested users to follow",
          security: bearerSecurity,
          responses: { 200: { description: "Suggested users" } },
        },
      },

      "/profile": {
        get: {
          tags: ["Profile"],
          summary: "Get authenticated user's profile",
          security: bearerSecurity,
          responses: { 200: { description: "Current user profile" } },
        },
        patch: {
          tags: ["Profile"],
          summary: "Update profile (bio, fullname, username, avatar, cover)",
          security: bearerSecurity,
          requestBody: {
            content: {
              "multipart/form-data": {
                schema: {
                  type: "object",
                  properties: {
                    fullname: { type: "string" },
                    username: { type: "string" },
                    bio: { type: "string" },
                    avatar: { type: "string", format: "binary" },
                    cover: { type: "string", format: "binary" },
                  },
                },
              },
            },
          },
          responses: { 200: { description: "Profile updated" } },
        },
      },
      "/profile/{id}": {
        get: {
          tags: ["Profile"],
          summary: "Get profile by user ID (authenticated)",
          security: bearerSecurity,
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "integer" } },
          ],
          responses: { 200: { description: "User profile" } },
        },
      },
      "/detail-profile/{userId}": {
        get: {
          tags: ["Profile"],
          summary: "Get public profile details by user ID",
          parameters: [
            {
              name: "userId",
              in: "path",
              required: true,
              schema: { type: "integer" },
            },
          ],
          responses: { 200: { description: "Public profile details" } },
        },
      },
      "/all-profile": {
        get: {
          tags: ["Profile"],
          summary: "Get all user profiles",
          responses: { 200: { description: "All profiles" } },
        },
      },

      "/thread": {
        post: {
          tags: ["Threads"],
          summary: "Create a thread or reply (supports image uploads)",
          security: bearerSecurity,
          requestBody: {
            content: {
              "multipart/form-data": {
                schema: {
                  type: "object",
                  properties: {
                    content: { type: "string" },
                    threadId: {
                      type: "integer",
                      description: "Parent thread ID when posting a reply",
                    },
                    image: {
                      type: "array",
                      items: { type: "string", format: "binary" },
                    },
                  },
                },
              },
            },
          },
          responses: { 201: { description: "Thread created" } },
        },
      },
      "/thread/poll/vote": {
        post: {
          tags: ["Threads"],
          summary: "Vote on a thread poll option",
          security: bearerSecurity,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["pollId", "optionId"],
                  properties: {
                    pollId: { type: "integer", example: 1 },
                    optionId: { type: "integer", example: 2 },
                  },
                },
              },
            },
          },
          responses: {
            200: { description: "Vote recorded" },
            400: { description: "Poll ended or already voted" },
          },
        },
      },

      "/thread/repost": {
        post: {
          tags: ["Threads"],
          summary: "Repost or Quote a thread",
          security: bearerSecurity,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/RepostBody" },
              },
            },
          },
          responses: { 200: { description: "Repost toggled or quote created" } },
        },
      },
      "/threads": {
        get: {
          tags: ["Threads"],
          summary: "Get paginated feed threads",
          parameters: [
            { name: "page", in: "query", schema: { type: "integer", default: 1 } },
            { name: "limit", in: "query", schema: { type: "integer", default: 10 } },
          ],
          responses: { 200: { description: "List of threads" } },
        },
      },
      "/threads/following": {
        get: {
          tags: ["Threads"],
          summary: "Get threads from followed users",
          security: bearerSecurity,
          parameters: [
            { name: "page", in: "query", schema: { type: "integer", default: 1 } },
            { name: "limit", in: "query", schema: { type: "integer", default: 10 } },
          ],
          responses: { 200: { description: "Following feed threads" } },
        },
      },
      "/search-threads": {
        get: {
          tags: ["Threads"],
          summary: "Search threads by text or media filter",
          parameters: [
            { name: "query", in: "query", schema: { type: "string" } },
            { name: "media", in: "query", schema: { type: "boolean" } },
          ],
          responses: { 200: { description: "Matching threads" } },
        },
      },
      "/threads/trending": {
        get: {
          tags: ["Threads"],
          summary: "Get trending hashtags",
          parameters: [
            { name: "limit", in: "query", schema: { type: "integer", default: 5 } },
          ],
          responses: { 200: { description: "Trending hashtags" } },
        },
      },
      "/threads/hashtag/{tag}": {
        get: {
          tags: ["Threads"],
          summary: "Get threads by hashtag",
          parameters: [
            { name: "tag", in: "path", required: true, schema: { type: "string" } },
          ],
          responses: { 200: { description: "Threads matching hashtag" } },
        },
      },
      "/thread/{id}": {
        get: {
          tags: ["Threads"],
          summary: "Get single thread detail",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "integer" } },
          ],
          responses: { 200: { description: "Thread detail" } },
        },
      },
      "/my-thread": {
        get: {
          tags: ["Threads"],
          summary: "Get authenticated user's threads",
          security: bearerSecurity,
          responses: { 200: { description: "User threads" } },
        },
      },
      "/thread-user/{userId}": {
        get: {
          tags: ["Threads"],
          summary: "Get threads by user ID (with pinned thread first)",
          parameters: [
            {
              name: "userId",
              in: "path",
              required: true,
              schema: { type: "integer" },
            },
          ],
          responses: { 200: { description: "User threads" } },
        },
      },
      "/replies/{id}": {
        get: {
          tags: ["Threads"],
          summary: "Get replies for a thread",
          security: bearerSecurity,
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "integer" } },
            { name: "page", in: "query", schema: { type: "integer" } },
            { name: "limit", in: "query", schema: { type: "integer" } },
          ],
          responses: { 200: { description: "Thread replies" } },
        },
      },
      "/thread/{threadId}": {
        patch: {
          tags: ["Threads"],
          summary: "Update own thread content",
          security: bearerSecurity,
          parameters: [
            {
              name: "threadId",
              in: "path",
              required: true,
              schema: { type: "integer" },
            },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UpdateThreadBody" },
              },
            },
          },
          responses: { 200: { description: "Thread updated" } },
        },
        delete: {
          tags: ["Threads"],
          summary: "Delete own thread",
          security: bearerSecurity,
          parameters: [
            {
              name: "threadId",
              in: "path",
              required: true,
              schema: { type: "integer" },
            },
          ],
          responses: { 200: { description: "Thread deleted" } },
        },
      },
      "/thread/{threadId}/pin": {
        patch: {
          tags: ["Threads"],
          summary: "Pin or unpin a thread on author's profile",
          security: bearerSecurity,
          parameters: [
            {
              name: "threadId",
              in: "path",
              required: true,
              schema: { type: "integer" },
            },
          ],
          responses: { 200: { description: "Pin state toggled" } },
        },
      },

      "/like": {
        post: {
          tags: ["Likes"],
          summary: "Toggle like on a thread",
          security: bearerSecurity,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ThreadIdBody" },
              },
            },
          },
          responses: { 200: { description: "Like toggled" } },
        },
      },
      "/likes/{threadId}": {
        get: {
          tags: ["Likes"],
          summary: "Get all likes for a thread",
          security: bearerSecurity,
          parameters: [
            {
              name: "threadId",
              in: "path",
              required: true,
              schema: { type: "integer" },
            },
          ],
          responses: { 200: { description: "Likes list" } },
        },
      },
      "/like/{threadId}": {
        get: {
          tags: ["Likes"],
          summary: "Check current user's like status on a thread",
          security: bearerSecurity,
          parameters: [
            {
              name: "threadId",
              in: "path",
              required: true,
              schema: { type: "integer" },
            },
          ],
          responses: { 200: { description: "Current like status" } },
        },
      },

      "/follow": {
        post: {
          tags: ["Follows"],
          summary: "Toggle follow/unfollow a user",
          security: bearerSecurity,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/FollowBody" },
              },
            },
          },
          responses: { 200: { description: "Follow toggled" } },
        },
      },
      "/follower": {
        get: {
          tags: ["Follows"],
          summary: "Get followers of authenticated user",
          security: bearerSecurity,
          responses: { 200: { description: "Followers list" } },
        },
      },
      "/following": {
        get: {
          tags: ["Follows"],
          summary: "Get users followed by authenticated user",
          security: bearerSecurity,
          responses: { 200: { description: "Following list" } },
        },
      },
      "/following-by-id": {
        post: {
          tags: ["Follows"],
          summary: "Check follow status by followingId",
          security: bearerSecurity,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/FollowBody" },
              },
            },
          },
          responses: { 200: { description: "Follow status" } },
        },
      },
      "/user-not-follow": {
        post: {
          tags: ["Follows"],
          summary: "Get users not yet followed",
          security: bearerSecurity,
          responses: { 200: { description: "Unfollowed users" } },
        },
      },

      "/notifications": {
        get: {
          tags: ["Notifications"],
          summary: "Get notifications for authenticated user",
          security: bearerSecurity,
          responses: { 200: { description: "Notifications list" } },
        },
      },
      "/notifications/read-all": {
        patch: {
          tags: ["Notifications"],
          summary: "Mark all notifications as read",
          security: bearerSecurity,
          responses: { 200: { description: "All notifications marked read" } },
        },
      },
      "/notifications/{id}/read": {
        patch: {
          tags: ["Notifications"],
          summary: "Mark a notification as read",
          security: bearerSecurity,
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "integer" } },
          ],
          responses: { 200: { description: "Notification marked read" } },
        },
      },

      "/bookmark": {
        post: {
          tags: ["Bookmarks"],
          summary: "Toggle bookmark on a thread",
          security: bearerSecurity,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ThreadIdBody" },
              },
            },
          },
          responses: { 200: { description: "Bookmark toggled" } },
        },
      },
      "/bookmarks": {
        get: {
          tags: ["Bookmarks"],
          summary: "Get authenticated user's bookmarked threads",
          security: bearerSecurity,
          responses: { 200: { description: "Bookmarked threads" } },
        },
      },
      "/bookmark/{threadId}": {
        get: {
          tags: ["Bookmarks"],
          summary: "Get bookmark status for a thread",
          security: bearerSecurity,
          parameters: [
            {
              name: "threadId",
              in: "path",
              required: true,
              schema: { type: "integer" },
            },
          ],
          responses: { 200: { description: "Bookmark status" } },
        },
      },

      "/messages/conversations": {
        get: {
          tags: ["Messages"],
          summary: "Get DM conversations",
          security: bearerSecurity,
          responses: { 200: { description: "Conversations list" } },
        },
      },
      "/messages/{partnerId}": {
        get: {
          tags: ["Messages"],
          summary: "Get DM messages with a specific user",
          security: bearerSecurity,
          parameters: [
            {
              name: "partnerId",
              in: "path",
              required: true,
              schema: { type: "integer" },
            },
          ],
          responses: { 200: { description: "Messages list" } },
        },
      },
      "/push/vapid-public-key": {
        get: {
          tags: ["Notifications"],
          summary: "Get VAPID public key for Web Push subscriptions",
          responses: { 200: { description: "VAPID public key" } },
        },
      },
      "/push/subscribe": {
        post: {
          tags: ["Notifications"],
          summary: "Save a browser Web Push subscription",
          security: bearerSecurity,
          responses: { 201: { description: "Push subscription saved" }, 400: { description: "Invalid payload" } },
        },
      },
      "/push/unsubscribe": {
        delete: {
          tags: ["Notifications"],
          summary: "Remove a browser Web Push subscription",
          security: bearerSecurity,
          responses: { 200: { description: "Push subscription removed" }, 400: { description: "Endpoint required" } },
        },
      },
      "/messages": {
        post: {
          tags: ["Messages"],
          summary: "Send a direct message (text and/or image/video attachment)",
          security: bearerSecurity,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/SendMessageBody" },
              },
              "multipart/form-data": {
                schema: {
                  type: "object",
                  properties: {
                    receiverId: { type: "integer" },
                    content: { type: "string" },
                    media: { type: "string", format: "binary" },
                  },
                },
              },
            },
          },
          responses: { 200: { description: "Message sent" } },
        },
      },
      "/messages/{messageId}": {
        delete: {
          tags: ["Messages"],
          summary: "Unsend/delete your own direct message",
          security: bearerSecurity,
          parameters: [{ name: "messageId", in: "path", required: true, schema: { type: "integer" } }],
          responses: { 200: { description: "Message deleted" }, 403: { description: "Forbidden" }, 404: { description: "Message not found" } },
        },
      },

      "/moderation/block": {
        post: {
          tags: ["Moderation"],
          summary: "Block or unblock a user",
          security: bearerSecurity,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["targetUserId"],
                  properties: { targetUserId: { type: "integer", example: 2 } },
                },
              },
            },
          },
          responses: { 200: { description: "Block status toggled" } },
        },
      },
      "/moderation/mute": {
        post: {
          tags: ["Moderation"],
          summary: "Mute or unmute a user",
          security: bearerSecurity,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["targetUserId"],
                  properties: { targetUserId: { type: "integer", example: 2 } },
                },
              },
            },
          },
          responses: { 200: { description: "Mute status toggled" } },
        },
      },
      "/moderation/blocked": {
        get: {
          tags: ["Moderation"],
          summary: "List users blocked by the authenticated user",
          security: bearerSecurity,
          responses: { 200: { description: "Blocked users list" } },
        },
      },
      "/moderation/muted": {
        get: {
          tags: ["Moderation"],
          summary: "List users muted by the authenticated user",
          security: bearerSecurity,
          responses: { 200: { description: "Muted users list" } },
        },
      },
      "/moderation/status/{targetUserId}": {
        get: {
          tags: ["Moderation"],
          summary: "Get block & mute status for a target user",
          security: bearerSecurity,
          parameters: [
            { name: "targetUserId", in: "path", required: true, schema: { type: "integer" } },
          ],
          responses: { 200: { description: "Moderation status" } },
        },
      },
      "/moderation/report": {
        post: {
          tags: ["Moderation"],
          summary: "Report a thread",
          security: bearerSecurity,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["threadId", "reason"],
                  properties: {
                    threadId: { type: "integer", example: 1 },
                    reason: { type: "string", example: "Spam" },
                    details: { type: "string", example: "Repeated promotional links" },
                  },
                },
              },
            },
          },
          responses: { 201: { description: "Thread reported" } },
        },
      },

      "/link-preview": {
        get: {
          tags: ["Threads"],
          summary: "Fetch Open Graph metadata preview for an external URL",
          parameters: [
            {
              name: "url",
              in: "query",
              required: true,
              schema: { type: "string", format: "uri" },
            },
          ],
          responses: {
            200: { description: "Open Graph metadata preview" },
            400: { description: "Invalid or disallowed URL" },
          },
        },
      },

      "/admin/blocked-words": {
        get: {
          tags: ["Admin"],
          summary: "List all configured filter words (Admin only)",
          security: bearerSecurity,
          responses: { 200: { description: "List of filter words" }, 403: { description: "Admin access required" } },
        },
        post: {
          tags: ["Admin"],
          summary: "Add a restricted word to the filter list (Admin only)",
          security: bearerSecurity,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { type: "object", required: ["word"], properties: { word: { type: "string", example: "bunuh" } } },
              },
            },
          },
          responses: { 201: { description: "Word added" } },
        },
      },
      "/admin/blocked-words/{id}/toggle": {
        patch: {
          tags: ["Admin"],
          summary: "Toggle a word between blocked and allowed (Admin only)",
          security: bearerSecurity,
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
          responses: { 200: { description: "Word status toggled" } },
        },
      },
      "/admin/blocked-words/{id}": {
        delete: {
          tags: ["Admin"],
          summary: "Delete a word from the filter list (Admin only)",
          security: bearerSecurity,
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
          responses: { 200: { description: "Word deleted" } },
        },
      },
      "/admin/reports": {
        get: {
          tags: ["Admin"],
          summary: "List all thread reports (Admin only)",
          security: bearerSecurity,
          responses: { 200: { description: "Thread reports list" } },
        },
      },
      "/admin/reports/{id}": {
        delete: {
          tags: ["Admin"],
          summary: "Dismiss/close a thread report (Admin only)",
          security: bearerSecurity,
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
          responses: { 200: { description: "Report dismissed" }, 404: { description: "Report not found" } },
        },
      },
      "/admin/threads/{threadId}": {
        delete: {
          tags: ["Admin"],
          summary: "Delete a reported thread (Admin only)",
          security: bearerSecurity,
          parameters: [{ name: "threadId", in: "path", required: true, schema: { type: "integer" } }],
          responses: { 200: { description: "Thread deleted" }, 404: { description: "Thread not found" } },
        },
      },

      "/admin/users": {
        get: {
          tags: ["Admin"],
          summary: "List users for moderation (Admin only)",
          security: bearerSecurity,
          parameters: [
            { name: "search", in: "query", schema: { type: "string" } },
            { name: "status", in: "query", schema: { type: "string", enum: ["all", "active", "suspended", "admin"] } },
            { name: "page", in: "query", schema: { type: "integer", default: 1 } },
            { name: "limit", in: "query", schema: { type: "integer", default: 10 } },
          ],
          responses: { 200: { description: "Users list" } },
        },
      },
      "/admin/users/{id}/suspend": {
        patch: {
          tags: ["Admin"],
          summary: "Suspend a user account for 1 to 1825 days (Admin only)",
          security: bearerSecurity,
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
          requestBody: {
            required: true,
            content: { "application/json": { schema: { type: "object", properties: { days: { type: "integer", minimum: 1, maximum: 1825 }, reason: { type: "string" } }, required: ["days"] } } },
          },
          responses: { 200: { description: "User suspended" }, 400: { description: "Invalid input" }, 404: { description: "User not found" } },
        },
      },
      "/admin/users/{id}/unsuspend": {
        patch: {
          tags: ["Admin"],
          summary: "Lift suspension on a user account (Admin only)",
          security: bearerSecurity,
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
          responses: { 200: { description: "Suspension lifted" }, 404: { description: "User not found" } },
        },
      },
      "/admin/users/{id}/ban": {
        delete: {
          tags: ["Admin"],
          summary: "Permanently ban and delete a user and block their email (Admin only)",
          security: bearerSecurity,
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
          requestBody: {
            content: { "application/json": { schema: { type: "object", properties: { reason: { type: "string" } } } } },
          },
          responses: { 200: { description: "User banned and deleted" }, 400: { description: "Invalid action" }, 404: { description: "User not found" } },
        },
      },
      "/admin/users/{id}/role": {
        patch: {
          tags: ["Admin"],
          summary: "Update a user role between USER and ADMIN (Admin only)",
          security: bearerSecurity,
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
          requestBody: {
            required: true,
            content: { "application/json": { schema: { type: "object", properties: { role: { type: "string", enum: ["USER", "ADMIN"] } }, required: ["role"] } } },
          },
          responses: { 200: { description: "User role updated" }, 400: { description: "Invalid action" }, 404: { description: "User not found" } },
        },
      },
      "/admin/banned-emails": {
        get: {
          tags: ["Admin"],
          summary: "List permanently banned emails (Admin only)",
          security: bearerSecurity,
          responses: { 200: { description: "Banned emails list" } },
        },
      },
      "/admin/banned-emails/{id}": {
        delete: {
          tags: ["Admin"],
          summary: "Unban an email address so it can register again (Admin only)",
          security: bearerSecurity,
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
          responses: { 200: { description: "Email unbanned" }, 404: { description: "Banned email not found" } },
        },
      },

      "/api/v1/health": {
        get: {
          tags: ["System"],
          summary: "Check PostgreSQL connection, uptime, and memory health",
          responses: {
            200: { description: "Service and PostgreSQL are healthy" },
            503: { description: "PostgreSQL connection failed" },
          },
        },
      },

      "/api/server-stats": {
        get: {
          tags: ["System"],
          summary: "Get server telemetry snapshot",
          responses: { 200: { description: "Telemetry snapshot JSON" } },
        },
      },
    },
  },
  apis: [],
};

export const swaggerSpec = swaggerJsdoc(options);
