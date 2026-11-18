# Put Jebel Ali Business Hub online – step by step

Cost: QAR 0. Uses Cloudflare's free plan and your existing GitHub account. Do the steps in this order.

---

## Step 1 – Upload the code to GitHub

1. Open **https://github.com/new**
2. Repository name: `jebel-ali-business-hub` → choose **Private** → click **Create repository**.
3. On the new page click **uploading an existing file**.
4. Unzip `jebel-ali-business-hub.zip` on your computer. Open the unzipped folder and drag **everything inside it** into the GitHub page:
   - `public` (folder)
   - `functions` (folder)
   - `schema.sql`
   - `README.md`
   - `DEPLOY.md`
5. Click **Commit changes**.
6. Check the repository shows `functions/api/[[route]].js` and `public/index.html`. If a folder is missing, drag it again.

## Step 2 – Create the database (Cloudflare D1)

1. Open **https://dash.cloudflare.com** → left menu **Storage & databases** → **D1 SQL database** → **Create database**.
2. Name: `jebel-ali-db` → **Create**.
3. Open the database → **Console** tab.
4. Open `schema-one-line.sql` (from the zip) in Notepad, copy **all** of it, paste it into the Console, click **Execute**. (The Console takes one line only.)
5. You should see the tables created (users, ads, credits, photos, sessions, settings, free_used).

## Step 3 – Create the website (Cloudflare Pages)

1. In Cloudflare → **Workers & Pages** → **Create** → choose the **Pages** tab → **Connect to Git** (Import an existing Git repository).
2. Choose your GitHub account and the `jebel-ali-business-hub` repository → **Begin setup**.
3. Build settings:
   - Framework preset: **None**
   - Build command: *(leave empty)*
   - Build output directory: `public`
4. Click **Save and Deploy**. Wait until it says **Success**.

## Step 4 – Connect the database to the website

1. Open the Pages project → **Settings** → **Bindings** → **Add** → **D1 database**.
2. Variable name: `DB` (capital letters) → database: `jebel-ali-db` → **Save**.

## Step 5 – Add your settings

Pages project → **Settings** → **Variables and Secrets** → **Add**:

| Name | Value |
|---|---|
| `ADMIN_PHONE` | your WhatsApp number with country code, e.g. `+97455551234` |
| `PAYONEER_LINK_BASIC` | your Payoneer payment link for **$10** |
| `PAYONEER_LINK_PRO` | your Payoneer payment link for **$20** |
| `ANTHROPIC_API_KEY` *(optional, choose type **Secret**)* | a new key from **https://console.anthropic.com/settings/keys** named `jebel-ali` |

No AI key? The app still works – ads are shown exactly as the seller typed them.

## Step 6 – Restart the website so settings take effect

Pages project → **Deployments** → on the latest deployment click **⋯** → **Retry deployment**.

## Step 7 – Open it and become admin

1. Open **https://jebel-ali-business-hub.pages.dev** (Cloudflare shows the exact address on the project page).
2. Click **Post Your Offer / Request** → **Create an account** using the **same WhatsApp number** as `ADMIN_PHONE`.
3. In **My account** you now see an **Admin** button.

---

## Daily use

- **New ad** → Admin → *Ads waiting approval* → **Approve** (goes live for 5 days) or **Reject** (ad returned to the seller).
- **Payment** → check it arrived in Payoneer → Admin → *Payments to check* → **Activate** (seller gets 10 or 25 ads for 90 days).
- **Latest Updates bar** → Admin → edit the text → **Save**.

## Updating the app later

Upload the changed file to the same place in GitHub (for example `public/app.js` into the `public` folder) and commit. Cloudflare publishes it automatically in about a minute.
