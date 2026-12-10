# Payment integration

The billing page supports manual bank-transfer declarations and Paystack checkout.

## Configuration

Set these variables in the local `.env` and in the hosting provider's environment:

- `BANK_NAME`
- `BANK_ACCOUNT_NAME`
- `BANK_ACCOUNT_NUMBER`
- `PAYSTACK_SECRET_KEY`
- `PAYMENT_CURRENCY` (for example, `NGN`)
- `APP_URL`

Keep `PAYSTACK_SECRET_KEY` server-side; never expose it with a `NEXT_PUBLIC_` prefix. Use Paystack test credentials until checkout and verification have been tested.

## Database and webhook

Apply the new migration before deploying the updated application:

```powershell
npx prisma migrate deploy
npx prisma generate
```

For local development, use `npx prisma migrate dev` instead of `migrate deploy`.

Configure the Paystack webhook URL as `https://YOUR-DOMAIN/api/webhooks/paystack`.
Manual transfers to the displayed bank account still require an administrator to verify the bank credit.
