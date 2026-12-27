# SahaayFix Firestore Security Specification (RBAC + Complete Production Rules)

## 1. Data Invariants & Role-Based Access Control (RBAC)
1. **Three Enforced Roles (`customer`, `partner`, `admin`)**:
   - **Customer (default)**: Every newly registered `/users/{userId}` document MUST start with `role == 'customer'` (unless `isBootstrapAdmin()` is verified at `neoadix757@gmail.com` with `email_verified == true`). Self-updating `role` is strictly forbidden.
   - **Partner (`/providers/{providerId}` + `/users/{uid}.role == 'partner'`)**: Users registering via `/partner` MUST create `/providers/{uid}` with `approvalStatus == 'pending'`, `idProofVerified == false`, and `reviewNote == ''`. Users CANNOT approve themselves, set `idProofVerified: true`, or set `role: 'partner'`. Only an `isAdmin()` user can approve a partner application (atomically updating `approvalStatus: 'approved'`, `idProofVerified: true`, and `/users/{uid}.role = 'partner'`).
   - **Admin (`isBootstrapAdmin()` or `/admins/{uid}`)**: Admin identity is verified ONLY via `request.auth.token.email == 'neoadix757@gmail.com' && email_verified == true` OR an existing `/admins/{request.auth.uid}` grant written by an existing `isAdmin()`. No non-admin user can read `/admins` list or create/modify `/admins/{uid}`.
2. **Strict Storefront & Dispatch Enforcement**:
   - Public `/providers` list/get queries ONLY return `approvalStatus == 'approved'` partners (plus owner-only self-view and admin view).
   - Only `isApprovedPartner(request.auth.uid)` (requiring BOTH `users/$(uid).role in ['partner', 'admin']` AND `providers/$(uid).approvalStatus == 'approved'`) can read `openInstant == true` dispatch jobs, claim instant bookings, accept/reject/complete bookings, or unlock `/dispatchContacts/{dispatchId}`.
3. **Private ID Proof Isolation**: `/users/{userId}/providerPrivate/idProof` is strictly restricted to `isOwner(userId) || isAdmin()`, with `list: false`, `delete: false`, and immutable `status == 'submitted'`.
4. **Double-Booking Prevention & Verified Reviews**: Atomic `/bookingSlots/{slotId}` prevents double booking; `/reviews/{reviewId}` requires `status == 'completed'` and customer ownership.
5. **Customer Support Moderation**: Customers create `/users/{uid}/supportMessages/{msgId}` starting at `status == 'open'`. Only `isAdmin()` can list collectionGroup `supportMessages` and update `status` / `adminReply`.

## 2. Adversarial "Dirty Dozen" Payloads Verified Against Rules
1. Customer setting `role: 'admin'` or `role: 'partner'` on `/users/{uid}` create -> DENIED (`incoming().role == 'customer'`).
2. Customer/Partner updating their own `/users/{uid}` to elevate `role` to `'admin'` or `'partner'` -> DENIED (`incoming().role == existing().role`).
3. Customer writing `/admins/{uid}` to make themselves admin -> DENIED (`isAdmin()` required).
4. User creating `/providers/{uid}` with `approvalStatus: 'approved'` or `idProofVerified: true` -> DENIED (`approvalStatus == 'pending' && idProofVerified == false`).
5. Pending Partner updating their own `/providers/{uid}` to `approvalStatus: 'approved'` or `idProofVerified: true` -> DENIED (owner update forbids changing `approvalStatus`, `idProofVerified`, `reviewNote`).
6. Unapproved/Pending Partner claiming an `openInstant` dispatch request or reading `openInstant == true` jobs -> DENIED (`isApprovedPartner(request.auth.uid)` required).
7. Unapproved user reading another user's `/users/{uid}` profile or `/users/{uid}/providerPrivate/idProof` -> DENIED (`isOwner || isAdmin()`).
8. Unverified email spoof (`email: 'neoadix757@gmail.com'`, `email_verified: false`) -> DENIED (`email_verified == true` required in `isBootstrapAdmin()`).
9. Posting a fake review without a completed booking -> DENIED.
10. Customer marking their own support message `status: 'replied'` or injecting `adminReply` on create -> DENIED (`status == 'open'` and `!('adminReply' in incoming())`).
11. Injecting shadow/ghost fields (`hasOnly(...)`) or forged timestamps (`!= request.time`) -> DENIED.
12. Poisoning document IDs with oversized or invalid characters -> DENIED (`isValidId()`).
