# Owner checklist — steps only you can do before charging money
- [ ] Buy/point a domain; set APP_URL + CORS_ORIGIN; terminate TLS (host or Cloudflare).
- [ ] Create Stripe account, products/prices for Pro/Team; set STRIPE_SECRET_KEY,
      STRIPE_PRICE_PRO, STRIPE_PRICE_TEAM; add webhook endpoint
      `https://<domain>/api/v1/billing/webhook` (events: checkout.session.completed,
      customer.subscription.deleted, invoice.paid, invoice.payment_failed);
      set STRIPE_WEBHOOK_SECRET. Test with Stripe test mode + card 4242…
- [ ] Transactional email (Resend/Postmark/SES…): set SMTP_*; verify SPF/DKIM.
- [ ] Hosting: deploy Docker image (Railway/Render/VPS — docs/DEPLOYMENT.md);
      set JWT_SECRET (long random), persistent volume for /data, backups cron.
- [ ] Change demo seed password or delete demo org; create your platform-admin.
- [ ] Legal review of docs/legal/* (terms, privacy, SLA) for your jurisdiction;
      register business/tax/VAT as required; decide refund policy.
- [ ] Support channel (email/helpdesk), status page, analytics + error tracking.
- [ ] Pricing validation with real customers; landing copy A/B; sales outreach.
- [ ] npm publish of the engine library if desired (`npm login`, name is free).
