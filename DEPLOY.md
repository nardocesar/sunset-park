# Deployment Guide for Sunset Park

## Prerequisites

Before deploying to production, you need:

1. **Domain**: Configure DNS for your domain (e.g., `playsunsetpark.com`)
2. **Abacate Pay Account**: Sign up at https://abacatepay.com with CNPJ
3. **Email Service**: Sign up for Resend (https://resend.com) for magic link emails
4. **Railway Account**: For hosting (or Fly.io/Render with WebSocket support)

## Environment Variables

Copy `.env.example` to `.env` and fill in all values:

### Required for Production

```bash
# Database (provided by Railway Postgres)
DATABASE_URL=postgres://...

# Site configuration
SITE_URL=https://playsunsetpark.com
NEXT_PUBLIC_SUPPORT_EMAIL=contato@playsunsetpark.com
NEXT_PUBLIC_WHATSAPP_NUMBER=5511999999999  # Your support WhatsApp (optional, leave empty to hide)

# JWT secret (generate with: openssl rand -base64 32)
JWT_SECRET=<long-random-string>  # required, 32+ chars: openssl rand -base64 48 (without it sign-in is disabled)

# Abacate Pay (from https://dashboard.abacatepay.com)
ABACATEPAY_API_KEY=<your-api-key>
ABACATEPAY_WEBHOOK_SECRET=<your-webhook-secret>

# Email (from https://resend.com/api-keys)
RESEND_API_KEY=<your-resend-key>
FROM_EMAIL=noreply@playsunsetpark.com

# Analytics (first-party, stored in Postgres)
ANALYTICS_SALT=<random-string>  # generate with: openssl rand -base64 32
ADMIN_STATS_TOKEN=<secure-token>  # generate with: openssl rand -base64 32
```

## Railway Deployment

### 1. Create Railway Project

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login
railway login

# Create project
railway init
```

### 2. Add Postgres Database

In Railway dashboard:
1. Click "New" → "Database" → "PostgreSQL"
2. The `DATABASE_URL` will be automatically set

### 3. Configure Environment Variables

Add all variables from `.env.example` in Railway dashboard under "Variables".

### 4. Deploy

```bash
# Push to GitHub
git push origin cursor/launch-ready-monetization-6fad

# Railway will auto-deploy on merge to master
# Or deploy manually:
railway up
```

### 5. Configure Webhook URL

In Abacate Pay dashboard, set webhook URL to:
```
https://your-domain.com/api/webhooks/abacatepay?webhookSecret=<YOUR_WEBHOOK_SECRET>
```

## Domain Configuration

### DNS Records

Point your domain to Railway:

```
Type: CNAME
Name: @
Value: <your-railway-app>.up.railway.app
```

In Railway, go to Settings → Domains → Add Custom Domain.

## Abacate Pay Setup

### 1. Verification Requirements

Your site must have (already included in this codebase):
- Terms of Use page (`/terms`)
- Privacy Policy page (`/privacy`)
- Contact page (`/contact`)
- Footer with CNPJ
- Working domain with HTTPS

### 2. Account Approval

1. Submit verification at https://dashboard.abacatepay.com
2. Wait up to 3 business days
3. Test in sandbox mode while waiting

### 3. Sandbox Testing

Before going live, test with sandbox credentials:

```bash
# Use sandbox API key
ABACATEPAY_API_KEY=sandbox_test_...

# Create a test checkout via the app
# Abacate Pay sandbox simulates payments instantly
```

## Post-Deployment Checklist

- [ ] Database migrations ran successfully
- [ ] All 65 levels seeded to database
- [ ] SSL certificate active (HTTPS)
- [ ] Magic link emails sending correctly
- [ ] Abacate Pay webhook responding (test with sandbox)
- [ ] Legal pages accessible
- [ ] Footer showing correct CNPJ
- [ ] SEO meta tags rendering
- [ ] `sitemap.xml` and `robots.txt` accessible
- [ ] Analytics configured (if using)

## Analytics

The game includes first-party, cookie-less analytics stored in Postgres. No third-party tracking or cookies.

### Tracked Data

**Pageviews**: path, referrer host, UTM params, country (from headers), device type, daily-rotating visitor hash (no raw IPs stored)

**Events**: 
- `room_created` - User creates a game room
- `room_joined` - User joins an existing room
- `level_started` - Level begins
- `level_cleared` - Level completed
- `pass_clicked` - User clicks Sunset Pass purchase button
- `checkout_started` - Payment checkout initiated
- `pass_paid` - Payment confirmed (server-side on webhook)

### Viewing Stats

Access the stats endpoint (requires `ADMIN_STATS_TOKEN`):

```bash
# Only via header (a token in the URL would end up in proxy logs and browser history)
curl -H "Authorization: Bearer YOUR_TOKEN" "https://your-domain.com/api/admin/stats"
```

Returns:
- Daily/7-day/30-day unique visitors and pageviews
- Top referrers and UTM sources
- Event counts
- Funnel conversion rates

### Bot Filtering

The system automatically filters common crawlers and bots (Googlebot, Lighthouse, curl, etc.) to keep stats accurate.

## Monitoring

Check Railway logs for:
- Webhook events (should return 200)
- Email sending (check for errors)
- WebSocket connections
- Database query performance
- Analytics events (non-blocking, logged on error)

## Scaling Considerations

**Current limitations (single-instance deployment):**
- Rooms are stored in memory
- Server restart drops all active rooms
- No horizontal scaling (WebSocket sticky sessions needed)

For production traffic beyond 100 concurrent rooms, consider:
1. Redis for room state persistence
2. Railway sticky sessions or Fly.io's built-in WebSocket support
3. Multiple instances with load balancing

## Troubleshooting

### Database Migration Fails
```bash
# SSH into Railway container
railway run bash

# Run migrations manually
npm run db:migrate
npm run db:seed
```

### Webhook Not Working
- Verify `ABACATEPAY_WEBHOOK_SECRET` matches dashboard
- Check webhook URL is HTTPS
- Test with Abacate Pay webhook simulator

### Magic Link Emails Not Sending
- Verify `RESEND_API_KEY` is valid
- Check domain is verified in Resend dashboard
- For testing, check console logs (emails logged in dev mode)

## Security Notes

1. **Never commit secrets** to git
2. Keep `JWT_SECRET` secret and rotate if compromised
3. Webhook signature verification is critical (implemented)
4. HTTPS is required for production
5. Rate limit the magic link endpoint if needed
