# Security Specification — Maison TALLIT Firestore Rules

## 1. Data Invariants
1. **Default Deny**: Any unmatched path is denied (`allow read, write: if false`).
2. **Two-Tier Admin RBAC (`super_admin` vs `admin`)**:
   - `isSuperAdmin()` requires verified Firebase Auth email matching the root founder email or an active `/users/staff_<email>` record with `role == 'super_admin'`.
   - `isAdmin()` matches `isSuperAdmin()` OR an active `/users/staff_<email>` record with `role == 'admin'`.
   - Only `isSuperAdmin()` may list `/users`, create/update/delete admin accounts in `/users`, manage `/settings/atelier`, or update order statuses.
   - `isAdmin()` (`super_admin` and `admin`) may create, update, and delete `/products/{productId}` and `/articles/{articleId}`, and update `deletedBuiltInIds` in `/settings/catalog_state`.
3. **Self-Assigned Role Prevention**: Regular users creating their `/users/{uid}` profile may only set `role == 'client'` and cannot escalate `role` on update.
4. **PII Isolation (`/users/{userId}` & `/orders/{orderId}`)**: Only the owning verified user (`isOwner(userId)` / `isStaffOwner(userId)`) or `isSuperAdmin()` may read a user document (including `passwordHash`). Blanket `isSignedIn()` reads or lists are strictly forbidden.
5. **Order Immutability & Master Gate (`/orders/{orderId}/items/{itemId}`)**: Order creation enforces `customerId == request.auth.uid`, `status == 'en_attente'`, server `request.time`, and batch atomicity via `getAfter`.

## 2. Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Order Create**: Creating `/orders/order_1` with `request.auth == null`.
2. **Unverified Email Order Create**: Creating `/orders/order_2` with `email_verified == false`.
3. **Identity Spoofing**: Creating `/orders/order_3` where `customerId != request.auth.uid`.
4. **Shadow / Ghost Field Injection**: Creating `/orders/order_4` or `/products/p1` with extra unknown keys.
5. **Client Timestamp Forgery**: Creating `/orders/order_5`, `/users/u1`, or `/articles/a1` where `createdAt != request.time`.
6. **Status Escalation on Create**: Creating `/orders/order_6` with `status: "confirmee"` instead of `"en_attente"`.
7. **PII Blanket List Scraping**: Querying `/users` as a regular user or simple `admin`, or querying `/orders` without matching `customerId == request.auth.uid`.
8. **Cross-User Profile / Order Read**: Reading `/users/otherUser` or `/orders/otherUserOrder` when not owner or `isSuperAdmin()`.
9. **Simple Admin Privilege Escalation**: A simple `admin` attempting to create/delete an account in `/users` or modify `/settings/atelier`.
10. **ID Poisoning (1.5KB ID)**: Targeting `/products/<200-char-id>`, `/articles/bad$id`, or `/users/<200-char-id>` failing `isValidId()`.
11. **Orphaned Order Item**: Creating `/orders/missingOrder/items/item_1` when parent order does not exist (`getAfter` fails).
12. **Self-Assigned Admin Role**: Regular user writing `role: "super_admin"` or `role: "admin"` inside `/users/{uid}`.
