# Vaniga Valagam — Business Owner Email Guide

This guide explains what emails Vaniga Valagam sends to Business Owners (and customers), how they are delivered, and what to do if an email does not arrive.

---

## 1. Purpose of Email Notifications

Email keeps you informed about important account, business verification, security, and subscription events — such as when your business is approved, when your trial is ending, or when your subscription payment is confirmed.

---

## 2. How Vaniga Valagam Sends Business Emails

All platform emails are managed centrally by Vaniga Valagam through **two mechanisms**:
1. **Platform-managed Transactional Email (Brevo):** Sends business registration welcomes, verification link copies, business approval/status updates, password reset completion notices, subscription reminders, and subscription payment confirmations.
2. **Firebase Authentication Email:** Sends account **email verification** emails and **password reset links** directly from Firebase Auth.

> **Important:** Business Owners do **not** configure or enter their own Brevo API keys, SMTP credentials, or custom sender addresses. All platform emails are sent from Vaniga Valagam's verified global sender identity.

---

## 3. Business Registration Notification

When you register a new business account, Vaniga Valagam sends a **Welcome** email (`registration` template) confirming your business name, assigned plan, and trial/validity period, along with a link to your dashboard.

If you submit an additional business for review, you receive a **Business Application Submitted** email (`business_created`).

---

## 4. Email Verification

When you sign up (or request a resend from the sign-in screen), Vaniga Valagam triggers:
- An email verification message sent by **Firebase Auth**.
- A transactional copy (`email_verification`) sent via **Brevo** when configured.

Click the verification link in the email, then return to the sign-in screen to refresh your verification status or sign in.

---

## 5. Business Approval Notification

When the Vaniga Valagam team approves your business application, you receive both:
- An **in-app notification** in your dashboard.
- A **Business Application Approved** email (`business_approved`) with a link to open your dashboard.

---

## 6. Business Rejection Notification

If your business application is rejected, you receive both an in-app notification and a **Business Application Rejected** email (`business_rejected`) explaining the status update, any recorded reason, and a link to contact support.

---

## 7. Business Suspension, Blocking & Reactivation Notifications

Whenever Super Admin updates your business status, you receive independent in-app and email notifications:
- **Suspended:** `business_suspended` (with reason if provided and support link)
- **Blocked:** `business_blocked` (with reason if provided and support link)
- **Reactivated:** `business_reactivated` (with dashboard link)
- **Moved to Pending Review:** `business_marked_pending`

---

## 8. Subscription Trial Reminders

When your free trial is approaching its end, the automated subscription reminder job sends a **Trial Ending Soon** email (`trial_reminder`) showing how many days remain, your expiry date, and a link to review subscription plans.

---

## 9. Paid Subscription Renewal Reminders

Before a paid subscription expires, you receive a **Subscription Renewal Reminder** email (`paid_renewal_reminder`) showing your plan name, days remaining, and expiry date so you can renew before interruption.

---

## 10. Subscription Expiration Notifications

If a free trial or paid subscription expires, you receive a **Free Trial Expired** or **Subscription Expired** email (`subscription_expired`) with a link to renew or contact support.

---

## 11. Subscription Payment Confirmation & Payment Failure

- **Payment Confirmed:** When your SaaS subscription payment is verified, you receive a **Payment Confirmed** email (`payment_confirmation`) with the amount, billing cycle, payment reference (and invoice number if generated), and validity date, followed by a **Subscription Activated / Renewed** email (`subscription_activated`).
- **Payment Failed:** In the mock/sandbox payment failure flow, you receive a **Payment Failed** email (`payment_failure`) confirming no subscription changes were applied.

---

## 12. Account Recovery & Password Reset

- **Reset Request:** On `/forgot-password`, enter your registered email address. **Firebase Auth** sends the password reset link directly to your inbox. (Phone OTP password reset is not enabled.)
- **Reset Completed:** After you successfully change your password, active sessions are signed out and Vaniga Valagam sends a **Password Changed** security notice (`password_reset_success`) via **Brevo**.

---

## 13. Sender Identity & Recipient Behavior

- **Sender:** All platform transactional emails come from Vaniga Valagam's configured global sender (`EMAIL_FROM_NAME` / `EMAIL_FROM_ADDRESS`). Per-shop sender addresses are not supported.
- **Recipient:** Business governance and subscription emails are sent to the user(s) assigned the `BUSINESS_OWNER` role for that business.

---

## 14. How to Troubleshoot Missing Emails

1. Confirm the email address on your user profile is spelled correctly and verified.
2. Check Spam, Junk, Promotions, and Updates folders.
3. Wait a few minutes — receiving servers sometimes delay incoming emails.
4. For verification emails, use the **Resend Verification Email** option on the login screen (rate-limited).
5. If emails still do not arrive, contact platform support with the date, time, and type of email expected.

---

## 15. Inbox, Spam & Promotions Folder Checks

- Search your mailbox for `"Vaniga Valagam"`.
- Check **Spam / Junk** (Gmail: *Spam*; Outlook: *Junk Email*).
- In Gmail, check the **Promotions** or **Updates** tabs.
- If found in Spam, mark it **Not Spam** and add the sender address to your contacts.

---

## 16. Difference Between Email Sent and Email Delivered

- **Accepted / Sent:** Vaniga Valagam submitted the email to the provider (Brevo) and received confirmation (`messageId`).
- **Delivered:** Your email provider (e.g., Gmail or Outlook) accepted the email into your mailbox. An accepted email can still be delayed, filtered to Spam, or bounce if the address is invalid or full.

---

## 17. Current Limitations

- **No per-shop email settings:** Business Owners cannot connect their own SMTP server or Brevo API key.
- **No shop-specific sender address:** All emails use Vaniga Valagam's global sender identity.
- **No Business Owner email log viewer:** Only Super Admin can view platform email status and governance email delivery records.
- **Customer commerce emails are NOT implemented via email:** Storefront order confirmations, customer payment receipts, POS billing/invoice PDFs, order processing/ready/delivered updates, and customer refund emails are **not** sent by email today.
  - Customer accounts currently receive email **only** for **email verification** and **password reset** (via Firebase Auth + verification copy).
  - For customer order, payment, invoice, reservation, loyalty, and Khata notifications, Vaniga Valagam uses its separate **WhatsApp / SMS messaging engine**.
