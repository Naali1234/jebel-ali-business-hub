# Jebel Ali Business Hub – Global Commodity Notice Board

A commodity trade notice board for Jebel Ali, Dubai. Sellers sign up with their WhatsApp number, buy an ad plan, and post offers. Buyers browse the board and contact sellers on WhatsApp. The admin approves every ad and activates paid plans.

Runs free on **Cloudflare Pages + D1** (same account as LessonMate is fine). AI (Claude Haiku) is optional.

## What it does

| Area | Features |
|---|---|
| Board | Cork-board design, 4 notes per row on desktop, 2 on mobile, newest first, 20 at a time with "Show more", search, categories, Recent Posts (last 24 h) |
| Sellers | Sign up / log in with WhatsApp number + password · 1 free ad per WhatsApp number (ever) · Post an ad: Product name, Specification, Origin, Available quantity, Price, Location, Payment term, WhatsApp number (automatic), Photo (optional) · Live preview · My account: ads left, plans, ads and their status |
| Plans | Free: 1 ad, no expiry · Basic $10: 10 ads, 90 days · Pro $20: 25 ads, 90 days · Each ad shows for 5 days after approval |
| Payment | Seller pays on your Payoneer link, then taps "I have paid" with the reference. You activate the plan in Admin. |
| Admin | Approve / reject ads (a rejected ad goes back to the seller's balance) · Activate / reject payments · Sales totals in USD and QAR · Edit the "Latest Updates" text |
| AI (optional) | Haiku tidies the text (e.g. "50000 mt" → "50,000 MT"), picks the product picture category, and checks the seller's photo matches the product (ads without a photo show no picture) |
| Automatic | Ads disappear after 5 days · Unused paid ads expire after 90 days · Photos of expired ads are deleted |

## Files

```
public/index.html          the page
public/style.css           the design
public/app.js              the screens (board, post ad, account, admin)
public/logo.png, port.jpg   header logo and port photo
functions/api/[[route]].js the server (database, login, ads, admin, AI)
schema.sql                 database tables (readable version)
schema-one-line.sql        same tables as one line – paste this into the D1 Console
```

## Settings (Cloudflare → your Pages project → Settings)

| Name | Type | Value |
|---|---|---|
| `DB` | D1 binding | your D1 database `jebel-ali-db` |
| `ADMIN_PHONE` | Variable | your WhatsApp number, e.g. `+97455551234` |
| `PAYONEER_LINK_BASIC` | Variable | your Payoneer payment link for $10 |
| `PAYONEER_LINK_PRO` | Variable | your Payoneer payment link for $20 |
| `ANTHROPIC_API_KEY` | Secret (optional) | Claude API key – leave out to run without AI |
| `AI_MODEL` | Variable (optional) | defaults to `claude-haiku-5-5` |

See **DEPLOY.md** for the step-by-step setup.
