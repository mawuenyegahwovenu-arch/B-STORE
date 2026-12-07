# B STORE seller storefront setup

This update adds public seller shop pages at `/store/:slug`.

## 1. Apply the Supabase migration

Before deploying the frontend, open the B STORE Supabase project and go to **SQL Editor → New query**. Copy and run the complete contents of:

`supabase/migrations/202612030001_seller_storefronts.sql`

The migration:
- Adds store name, unique slug, description, logo/banner URL and storefront-enabled fields to `sellers`.
- Gives existing sellers a unique starting store slug.
- Creates `get_public_storefront`, a public read-only RPC that returns only approved seller storefront details and approved/active/non-deleted products.
- Creates `update_my_storefront`, an authenticated RPC that lets a seller update only their storefront fields. It does not grant broad update access to the seller record.

## 2. Run locally

```bash
npm install
npm run dev
```

Sign in with an approved seller account, open **Seller Dashboard → MY STOREFRONT**, edit the shop details, and save. The seller can then copy or open the public link.

## 3. Test before deploying

- Open a saved `/store/<slug>` link in a private/incognito browser window while signed out.
- Confirm only that seller's approved, active and non-deleted products appear.
- Confirm a pending or suspended seller's store is unavailable.
- Confirm product cards open the existing product detail page and Add to Cart works.
- Confirm two sellers cannot save the same store slug.
- Confirm a signed-out visitor cannot call the seller-update RPC successfully.

## Important

The SQL migration must be run in Supabase before the new frontend is deployed. This project update does not change the live Supabase database, deploy to Vercel, or push to GitHub.
