# Sunset Park - Launch Readiness Summary

**Date**: December 5, 2026  
**Pull Request**: https://github.com/nardocesar/sunset-park/pull/19  
**Branch**: `cursor/launch-ready-monetization-6fad`

## ✅ Completed

All priorities from the plan have been implemented:

### 1. IP Hygiene ✅
- Removed `docs/re/` and `tools/il2cpp_*` from repository tree
- Replaced all PICO PARK/TECOPARK references with generic language
- Updated README disclaimer from "fan project, non-commercial" to "original game"
- **Note**: Git history still contains removed files (see Remaining Risks below)

### 2. Monetization ✅
**Core Infrastructure:**
- PostgreSQL schema with Drizzle migrations for players, purchases, cosmetics
- Abacate Pay v2 SDK integration (Pix payments, R$ 9.90 Sunset Pass)
- Passwordless authentication via email magic links
- JWT-based sessions (httpOnly cookies) and entitlement tokens
- Webhook handler with HMAC signature verification (idempotent)

**API Routes:**
- `POST /api/checkout` - Create Abacate Pay checkout
- `POST /api/webhooks/abacatepay` - Handle payment webhooks
- `POST /api/auth/magic-link/send` - Send magic link email
- `GET /api/auth/magic-link/verify` - Verify and authenticate
- `GET /api/player/me` - Get player entitlements
- `POST /api/player/equip` - Equip cosmetics

**Feature Flag**: Payments disabled by default; works without `ABACATEPAY_API_KEY`

### 3. Launch Basics ✅
**i18n**: PT-BR (default) + EN translations

**SEO**:
- Comprehensive metadata (OpenGraph, Twitter cards, JSON-LD structured data)
- `sitemap.xml` and `robots.txt`
- hreflang for bilingual content
- Server-rendered landing content with keywords

**Legal Pages** (PT-BR + EN):
- Terms of Use (`/terms`)
- Privacy Policy LGPD-compliant (`/privacy`)
- Contact page with email + WhatsApp (`/contact`)

**Footer**: CNPJ 59.161.274/0001-05, company name, legal links, support email

### 4. Optional
- **Cosmetics UI** ✅: CosmeticsPicker component, equip hats/colors/trails
- **OG Image** ✅: Dynamic generation via Next.js ImageResponse
- Solo/practice mode - deferred (requires bot AI on client, complex)
- Touch controls - deferred (can be added later)

### 5. Railway Deployment ✅
- Updated `railway.json` with migrations + seed on start
- Comprehensive `DEPLOY.md` with step-by-step instructions
- Production build verified (Next.js 16.4.0)

## 🔧 Technical Details

### New Dependencies
- `abacatepay-nodejs-sdk` - Payment processing
- `jsonwebtoken` - JWT tokens for sessions
- `bcryptjs` - Utility (password hashing, though not used yet)

### Database Schema (New Tables)
- `players` - User accounts (email, UUID)
- `magic_links` - Passwordless auth tokens
- `purchases` - Transaction records
- `player_cosmetics` - Owned items per player
- `player_equipped` - Currently equipped cosmetics

### Environment Variables (13 new)
See `.env.example` for complete list. Key ones:
- `SITE_URL` - Your domain
- `ABACATEPAY_API_KEY` - Payment processor
- `ABACATEPAY_WEBHOOK_SECRET` - Webhook security
- `JWT_SECRET` - Session encryption
- `RESEND_API_KEY` - Email delivery
- `SUPPORT_EMAIL` - Contact email
- `WHATSAPP_NUMBER` - Support WhatsApp

## ⚠️ Remaining Risks & Actions

### IP/Legal (Most Important)
**Risk**: Reverse-engineering documentation remains in git history

**Current Status**:
- Public-facing branding cleaned (no PICO PARK mentions)
- RE docs removed from tree but accessible via git history
- Levels and art are original work

**Recommended Actions**:
1. **Consider repo visibility**: Make private OR rewrite history to remove RE commits
2. **Optional lawyer consultation**: 30-minute Brazilian IP/software lawyer review (~R$ 200-500)
3. **Abacate Pay note**: They review businesses; mention it's an original browser game with cosmetic items

### Technical

**OG Image**:
- ✅ Dynamic OpenGraph image at `/opengraph-image` (auto-generated)
- Shows Sunset Park branding with sunset gradient

**Scaling Limitation** (OK for launch, address later):
- Rooms stored in memory (single Railway instance)
- Server restart drops active rooms
- For >100 concurrent rooms: Add Redis + sticky sessions

### Pre-Launch Checklist

**Domain** (~R$ 40-120/year):
- [ ] Purchase `sunsetpark.com.br` via registro.br (requires CNPJ)
- [ ] Configure DNS to point to Railway
- [ ] Add custom domain in Railway dashboard
- [ ] Verify HTTPS certificate active

**Abacate Pay** (requires live site first):
- [ ] Sign up at https://dashboard.abacatepay.com
- [ ] Deploy site with legal pages + footer first
- [ ] Submit verification (up to 3 business days)
- [ ] Add webhook: `https://sunsetpark.com.br/api/webhooks/abacatepay?webhookSecret=<SECRET>`
- [ ] Test in sandbox mode
- [ ] Confirm cosmetic digital goods allowed

**Resend** (free tier):
- [ ] Sign up at https://resend.com
- [ ] Get API key
- [ ] Verify sending domain

**Railway**:
- [ ] Create project + Postgres database
- [ ] Set all environment variables
- [ ] Deploy and verify migrations run
- [ ] Check logs for errors

**Testing** (after deploy):
- [ ] Magic link emails arrive
- [ ] Sandbox checkout works
- [ ] Webhook grants cosmetics correctly
- [ ] Legal pages accessible
- [ ] SEO meta tags render
- [ ] Footer shows correct CNPJ

**Compliance**:
- [ ] Accountant: Confirm CNAE covers digital goods
- [ ] Accountant: Review tax treatment (Simples Nacional)

**Marketing Prep**:
- [ ] Add Google Search Console
- [ ] Configure analytics (Plausible/Umami if desired)
- [ ] Prepare launch announcement
- [ ] Screenshot/GIF for social media

## 📊 Test Results

```
✅ All 384 tests passing (levels, bots, netcode, auth, payments)
✅ TypeScript compilation clean
✅ ESLint passing
✅ Production build successful
```

## 📁 Files Changed

**9 commits, 30+ files changed:**
- Removed: `docs/re/*` (10 files), `tools/il2cpp_*` (3 files)
- Added: 30+ new files (API routes, lib utilities, legal pages, tests, UI components)
- Modified: README, layouts, configs, Title component

**Key Files**:
- `src/db/schema.ts` - 5 new tables
- `src/lib/abacate.ts` - Abacate Pay client
- `src/lib/auth.ts` - JWT + magic links
- `src/lib/email.ts` - Email sender abstraction
- `src/app/api/**/*.ts` - 7 API routes
- Legal pages: `src/app/{terms,privacy,contact}/page.tsx`
- UI components: `AuthModal`, `SunsetPassModal`, `CosmeticsPicker`
- `src/hooks/usePlayer.ts` - Player state management
- `src/game/cosmetics.ts` - Cosmetics definitions
- `src/app/opengraph-image.tsx` - Dynamic OG image
- `DEPLOY.md` - Deployment guide

## 💰 Revenue Model

**Free Forever**: All 65 levels, 2-8 players, online rooms

**Sunset Pass** (R$ 9.90 one-time via Pix):
- Exclusive cowboy hats
- Extra color variants
- Supporter badge
- Private rooms with custom names

**Abacate Pay fees**: R$ 0.80 flat per Pix transaction (~8% at R$ 9.90)

**Expected Revenue** (from plan):
- Break-even: ~10-20 sales/month (covers Railway hosting)
- Realistic first quarter: Tens to a few hundred BRL
- Traffic-dependent; validate with 60-day review

## 🚀 Next Steps

1. **Review and merge** PR #19
2. **Complete pre-launch checklist** (see above)
3. **Deploy to Railway** with all env vars
4. **Wait for Abacate verification** (up to 3 business days)
5. **Test full payment flow** in sandbox
6. **Launch!** Share on HN, Reddit, Twitter, BR communities
7. **Monitor** for 60 days, then decide on additional features

## 📞 Support

For questions about this implementation:
- Review `DEPLOY.md` for deployment details
- Check API route files for endpoint documentation
- Test with `ABACATEPAY_API_KEY` unset (payments disabled mode)

**The game is ready to go live once domain and payment verification complete.**

---

Built with Next.js 16, React 19, Tailwind 4, Postgres, Drizzle ORM, Abacate Pay, and rollback netcode.
