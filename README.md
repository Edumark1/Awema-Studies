# Awema Studies Help: setup guide

## Structure
- `public/index.html`: the website. Settings are in the `CONFIG` block near the bottom.
- `public/catalog.json`: all services and prices. This is the single source for both the site and the server.
- `public/admin.html`: the admin dashboard (open `/admin.html`).
- `netlify/functions/`: server code (orders, payment verification, click tracking, admin data).
- `tests/run.mjs`: automated checks (`npm install && node tests/run.mjs`).

## Deploying (Netlify, free)
1. Create a free GitHub account and a new repository. Upload the contents of this folder (not `node_modules`) with "Add file > Upload files".
2. In Netlify, open the project and choose Project configuration > Build & deploy > Link repository, then pick the repository. Netlify installs the dependencies and builds the functions automatically.
3. Add the environment variables listed below, then trigger a deploy.

## 1. Card payments (Paystack)
1. Create a Paystack account (Kenya) and open Settings > API Keys & Webhooks.
2. Copy the **Public key** (`pk_test_...` for testing, `pk_live_...` for real money) into `CONFIG.paystackPublicKey`.
3. Add the **Secret key** to Netlify as the environment variable `PAYSTACK_SECRET_KEY`. Never place it in any file.
4. If the account cannot charge USD, set `CARD_CURRENCY` and `USD_TO_KES` (below) to charge cards in Kenyan shillings. Otherwise confirm that USD is enabled (Settings > Preferences). Also confirm that settlement goes to your M-Pesa or bank account.
5. Test with Paystack's test cards before switching to live keys.

## 2. Environment variables (Netlify > Site configuration > Environment variables)
| Name | Purpose |
|---|---|
| `PAYSTACK_SECRET_KEY` | Verifies card payments on the server |
| `CARD_CURRENCY` | Optional. `KES` charges cards in Kenyan shillings; the site still shows USD |
| `USD_TO_KES` | Needed with `CARD_CURRENCY=KES`. KES per 1 USD, as a plain number from 50 to 500. Update it as the rate changes, then redeploy. If it is missing or invalid, cards are charged in USD |
| `ADMIN_PASSWORD` | Password for `/admin.html`. Use at least 10 characters; a long passphrase is best |
| `RESEND_API_KEY` | Sends the new-order emails (free account at resend.com) |
| `NOTIFY_EMAIL` | The address that receives the notifications |
| `NOTIFY_FROM` | Optional. Leave unset to use Resend's test sender, which delivers only to the Resend account owner's address |

## 3. Live chat (Tawk.to)
1. Create a free account at tawk.to and add a property for the site.
2. In Administration > Channels > Chat Widget, copy the widget code. It contains an address like `embed.tawk.to/PROPERTY_ID/WIDGET_ID`.
3. Enter the two IDs in `CONFIG.tawk`. The site loads the widget and counts chats started.
4. In Tawk.to's notification settings, enable email alerts for new chats and offline messages, and install the Tawk.to mobile app for instant alerts. Chat emails are sent by Tawk.to itself.
5. Chat and card payments only work from the published web address, not from a downloaded copy of the page.

## 4. Admin dashboard
Open `https://YOUR-SITE/admin.html` and sign in. It shows orders (newest first), paid revenue, page views, button clicks, WhatsApp/email clicks and chats started, with a 7-day table. Each order has a payment status and a progress status that can be changed. Card attempts that were never paid are hidden by default.
A new order creates an email to `NOTIFY_EMAIL`. Card orders are emailed once payment has been verified.

## 5. Replace placeholders
`CONFIG.email`, `CONFIG.mpesaName`, and (if desired) business name and Terms wording. Have the Terms & Conditions reviewed by a lawyer in Kenya before launch.

## How pricing and security work
- The server calculates every order total from `catalog.json`. A card payment is accepted only if Paystack confirms the exact amount, currency and order number.
- Orders, statuses and click counts are stored in Netlify Blobs.
- The admin endpoint rejects any request without the correct password and slows repeated guesses.
- All client text is escaped in emails and in the dashboard.
- Security headers and a Content-Security-Policy are set in `netlify.toml`.
- Click tracking stores counts only, with no personal data.
- Turn on two-factor sign-in for Paystack, Netlify, Resend, Tawk.to and your email.
