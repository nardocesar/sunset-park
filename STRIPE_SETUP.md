# Stripe Payment Integration

This document explains how to set up and test the Stripe payment integration for Sunset Park.

## Overview

Sunset Park now supports two payment providers:
- **AbacatePay**: For Brazilian players, accepting Pix payments in BRL
- **Stripe**: For international players, accepting credit/debit cards in USD

The system automatically detects the player's country and suggests the appropriate payment method, with a manual override option.

## Environment Variables

Add these environment variables to your `.env` file:

### Required for Stripe

```bash
# Stripe Secret Key (from https://dashboard.stripe.com/test/apikeys)
STRIPE_SECRET_KEY=sk_test_...

# Stripe Webhook Secret (from https://dashboard.stripe.com/test/webhooks)
STRIPE_WEBHOOK_SECRET=whsec_...
```

### Optional

```bash
# Stripe Publishable Key (not currently used, but may be needed for future features)
STRIPE_PUBLISHABLE_KEY=pk_test_...
```

## Webhook Setup

### Production Webhook URL

Register the following webhook endpoint in your Stripe Dashboard:

```
https://playsunsetpark.com/api/webhooks/stripe
```

### Events to Subscribe

Subscribe to these webhook events:
- `checkout.session.completed` - **Required**: Triggered when a checkout is completed
- `checkout.session.async_payment_succeeded` - **Required**: For async payment methods (e.g., SEPA, ACH)
- `checkout.session.async_payment_failed` - Recommended: For async payment failures
- `charge.refunded` - Recommended: full refunds revoke the Sunset Pass
- `charge.dispute.created` / `charge.dispute.closed` - Recommended: chargebacks revoke the Sunset Pass; a won dispute restores it

### Test Mode Webhook (Local Development)

For local testing, use the Stripe CLI to forward webhooks:

```bash
# Install Stripe CLI (https://stripe.com/docs/stripe-cli)
# macOS:
brew install stripe/stripe-cli/stripe

# Login to your Stripe account
stripe login

# Forward webhooks to your local server
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

The CLI will output a webhook signing secret (`whsec_...`). Add this to your `.env` as `STRIPE_WEBHOOK_SECRET`.

## Pricing Configuration

Prices are centralized in `src/lib/payments.ts`:

```typescript
export const PRICING = {
  sunset_pass: {
    BRL: 990, // R$ 9,90
    USD: 499, // US$ 4,99
  },
};
```

To change prices, update this configuration file. The prices are automatically applied to both the checkout API and the UI.

## Country Detection

The system detects the player's country using:
1. `cf-ipcountry` header (Cloudflare)
2. `x-vercel-ip-country` header (Vercel)
3. `Accept-Language` header (fallback)

If the detected country is `BR` (Brazil), the system defaults to AbacatePay. Otherwise, it defaults to Stripe.

Players can manually override the payment method in the UI by selecting either:
- 🇧🇷 Pix (R$ 9,90)
- 💳 International card (US$ 4,99)

## Testing

### Manual Testing with Stripe Test Mode

1. **Set up environment variables**:
   ```bash
   cp .env.example .env
   # Add your Stripe test keys to .env
   ```

2. **Start the development server**:
   ```bash
   npm run dev
   ```

3. **Start Stripe webhook forwarding** (in a separate terminal):
   ```bash
   stripe listen --forward-to localhost:3000/api/webhooks/stripe
   ```

4. **Test the checkout flow**:
   - Go to http://localhost:3000
   - Sign in with an email
   - Open the Sunset Pass modal
   - Select "💳 International card (US$ 4,99)"
   - Click "Buy with card"
   - Use a Stripe test card: `4242 4242 4242 4242`
   - Use any future expiry date and any 3-digit CVC
   - Complete the checkout

5. **Test async payment methods** (optional):
   - Use test card for delayed notification: `4000 0000 0000 3220`
   - Checkout will complete but payment will be "processing"
   - Webhook `checkout.session.async_payment_succeeded` will fire when payment completes

6. **Verify the purchase**:
   - Check that you're redirected back to the site with `?checkout=success`
   - Check that the cosmetics are granted in the database
   - Check the Stripe CLI output for the webhook event
   - Verify `stripe_payment_intent_id` is stored in the purchase record

### Testing with Stripe CLI Triggers

You can simulate webhook events without going through the full checkout flow:

```bash
# Trigger a successful checkout completion
stripe trigger checkout.session.completed

# Trigger an async payment success
stripe trigger checkout.session.async_payment_succeeded

# Trigger an async payment failure
stripe trigger checkout.session.async_payment_failed

# Trigger a refund
stripe trigger charge.refunded
```

**Note**: These CLI triggers create synthetic events that may not match your database records. For end-to-end testing, use the manual checkout flow above.

### Database Verification

After a successful purchase, verify the database:

```sql
-- Check the purchase record (should have stripe_payment_intent_id populated)
SELECT * FROM purchases WHERE provider = 'stripe' ORDER BY created_at DESC LIMIT 1;

-- Check granted cosmetics
SELECT * FROM player_cosmetics WHERE player_id = '<player_id>';

-- Check equipped cosmetics
SELECT * FROM player_equipped WHERE player_id = '<player_id>';
```

### Testing Refunds

To test the refund webhook handler:

1. **Complete a test purchase** as described above and note the `stripe_payment_intent_id` from the database
2. **Issue a refund** in the Stripe Dashboard:
   - Go to https://dashboard.stripe.com/test/payments
   - Find the payment by payment intent ID
   - Click "Refund" and complete the refund
3. **Verify the webhook**:
   - Check the Stripe CLI output for `charge.refunded` event
   - Check the database: `SELECT * FROM purchases WHERE stripe_payment_intent_id = 'pi_...'`
   - Verify status changed to `refunded`
   - Verify only that specific purchase changed (other purchases remain `paid`)

**Important**: The refund handler matches purchases by `stripe_payment_intent_id` to ensure only the specific refunded purchase is affected. This prevents accidentally marking all Stripe purchases as refunded.

## Graceful Degradation

If Stripe environment variables are not set:
- The Stripe payment option is hidden from the UI
- The system falls back to AbacatePay (if available)
- If neither provider is configured, payments are disabled entirely with a 503 error

## Security Notes

1. **Webhook Signature Verification**: All Stripe webhooks are verified using `stripe.webhooks.constructEvent()` to prevent spoofing.

2. **Raw Body Required**: The Stripe webhook route uses `req.text()` to get the raw body, which is required for signature verification. Do not parse the body as JSON before verification.

3. **Idempotency**: The webhook handler is idempotent. If a webhook is delivered multiple times, it will only grant entitlements once.

4. **Metadata**: The Stripe checkout session includes metadata with `playerId` and `product` to link the payment back to our internal records. The `payment_intent_id` is stored in the database for refund matching.

5. **Payment Status Check**: The webhook handler only grants entitlements when `payment_status === 'paid'`. For async payment methods, the grant happens when `checkout.session.async_payment_succeeded` fires.

## Production Deployment

1. **Replace test keys with live keys**:
   - Get your live keys from https://dashboard.stripe.com/apikeys
   - Update `STRIPE_SECRET_KEY` in your production environment

2. **Register production webhook**:
   - Go to https://dashboard.stripe.com/webhooks
   - Add endpoint: `https://playsunsetpark.com/api/webhooks/stripe`
   - Subscribe to events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `charge.refunded`, `charge.dispute.created`, `charge.dispute.closed`
   - Copy the webhook signing secret to `STRIPE_WEBHOOK_SECRET`

3. **Test in production**:
   - Use Stripe test mode first to verify the integration
   - Then switch to live mode and test with a real card
   - Monitor webhook deliveries in the Stripe Dashboard

## Troubleshooting

### Webhook not receiving events

- Check that `STRIPE_WEBHOOK_SECRET` is set correctly
- Verify the webhook URL is correct in Stripe Dashboard
- Check the Stripe Dashboard webhook logs for delivery attempts
- Ensure the endpoint returns 200 OK within 5 seconds

### Signature verification failed

- Ensure you're using `req.text()` to get the raw body
- Verify `STRIPE_WEBHOOK_SECRET` matches the webhook in Stripe Dashboard
- Check that you're not parsing the body as JSON before verification

### Purchase not found

- This is normal for duplicate webhooks (idempotency)
- Check the database for existing purchase with the same `stripe_checkout_id`
- Verify the metadata in the checkout session includes `playerId` and `product`

### Country detection not working

- Check the request headers for `cf-ipcountry` or `x-vercel-ip-country`
- For local testing, manually override by selecting the payment method in the UI
- In production, these headers are set by Cloudflare/Vercel automatically

## Support

For issues with the Stripe integration, check:
1. Stripe Dashboard webhook logs: https://dashboard.stripe.com/webhooks
2. Application logs for webhook processing errors
3. Database purchase records for status and raw events
