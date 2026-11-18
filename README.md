# Jebel Ali Business Hub – Global Commodity Notice Board

A commodity trade notice board for Jebel Ali, Dubai. Sellers sign up with their WhatsApp number, buy an ad plan, and post offers. Buyers browse the board and contact sellers on WhatsApp. The admin approves every ad and activates paid plans.

Runs free on **Cloudflare Pages + D1** (same account as LessonMate is fine). AI (Claude Haiku) is optional.

## What it does

| Area | Features |
|---|---|
| Board | Cork-board sticky notes (4 per row on large screens, 3 on laptops, 2 on phones) with big photo and posted date, newest first, 20 at a time with "Show more". Menu: Home · Region · For Sale · Buy Requests · Recent Posts · Categories (built from live ads, with counts) · Search · Post. Tap a note for the detail window (big photo, all details, More details, seller, days left, WhatsApp / Call / Share) |
| Sellers | Sign up / log in with WhatsApp number + password · 3 free ads per WhatsApp number (once) · Post an ad: Ad type (For Sale / Buy Request), Product name, Specification, Origin, Region = market where the seller wants to sell (14, Dubai first; not asked for buy requests), Quantity, Price, Location, Payment term, WhatsApp number (automatic), Photo (optional), More details (optional, 500 characters) · Live preview · My account: ads left, plans, ads and their status |
| Plans | Free: 3 ads, no expiry · Basic $10 (AED 36.73): 20 ads, 90 days · Pro $20 (AED 73.45): 50 ads, 90 days · Each ad shows for 3 days after approval |
| Payment | Seller pays on your Payoneer link, then taps "I have paid" with the reference. You activate the plan in Admin. |
| Admin | Approve / reject ads (edit the category before approving; a rejected ad goes back to the seller's balance) · Activate / reject payments · Sales totals in AED and USD |
| AI (optional) | Haiku tidies the text (e.g. "50000 mt" → "50,000 MT"), picks a short category name (e.g. Rice, Copper), and checks the seller's photo matches the product (ads without a photo show no picture) |
| Automatic | Ads disappear after 3 days · Unused paid ads expire after 90 days · Photos of expired ads are deleted |

| Messages | In-app chat: buyers ↔ sellers ("Message seller" in the detail window) and any user ↔ admin ("Contact admin"). Unread count shows in the header |
| App | Installable from the website ("Install app" on Android, "Add to Home Screen" on iPhone) – works like an app, with the gold-buildings icon |

| Languages | English, Arabic and Chinese (switch at the top right; same layout for all). Ads are translated automatically by Claude Haiku when posted (needs ANTHROPIC_API_KEY). Edit the app's words in public/i18n.js |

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
