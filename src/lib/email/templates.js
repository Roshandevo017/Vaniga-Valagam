/**
 * Transactional HTML + plain-text email templates for Vaniga Valagam.
 * All dynamic variables are HTML-escaped before interpolation.
 */

export const EMAIL_TEMPLATE_NAMES = [
  "registration",
  "email_verification",
  "password_reset_success",
  "trial_reminder",
  "paid_renewal_reminder",
  "subscription_expired",
  "subscription_expiry",
  "payment_confirmation",
  "subscription_activated",
  "payment_failure",
  "business_created",
  "business_approved",
  "business_rejected",
  "business_suspended",
  "business_blocked",
  "business_reactivated",
  "business_marked_pending",
];

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatAmount(amount, currency = "INR") {
  const num = Number(amount || 0);
  const symbol = currency === "INR" ? "₹" : `${currency} `;
  return `${symbol}${num.toFixed(2)}`;
}

function wrapHtml({
  heading,
  badge,
  bodyHtml,
  ctaLabel,
  ctaUrl,
  supportEmail = "support@vanigavalagam.local",
  supportUrl = "http://localhost:8080/dashboard/support",
}) {
  const safeHeading = escapeHtml(heading);
  const safeBadge = badge ? escapeHtml(badge) : "";
  const safeCtaLabel = ctaLabel ? escapeHtml(ctaLabel) : "";
  const safeCtaUrl = ctaUrl ? escapeHtml(ctaUrl) : "";
  const safeSupportEmail = escapeHtml(supportEmail);
  const safeSupportUrl = escapeHtml(supportUrl);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeHeading}</title>
</head>
<body style="margin:0;padding:24px;background-color:#f4f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;border:1px solid #e5e7eb;overflow:hidden;">
    <tr>
      <td style="padding:24px 28px;background:linear-gradient(135deg,#00c4cc 0%,#5b3df5 52%,#7d2ae8 100%);color:#ffffff;">
        <div style="font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;opacity:0.9;">Vaniga Valagam</div>
        <h1 style="margin:8px 0 0;font-size:20px;line-height:1.3;font-weight:800;">${safeHeading}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 28px;font-size:14px;line-height:1.6;color:#374151;">
        ${safeBadge ? `<div style="display:inline-block;margin-bottom:14px;padding:4px 10px;border-radius:999px;background:#f5f0ff;color:#631ec2;font-size:11px;font-weight:700;">${safeBadge}</div>` : ""}
        ${bodyHtml}
        ${safeCtaLabel && safeCtaUrl ? `<div style="margin-top:22px;"><a href="${safeCtaUrl}" style="display:inline-block;padding:10px 20px;border-radius:999px;background:#7d2ae8;color:#ffffff;font-size:13px;font-weight:700;text-decoration:none;">${safeCtaLabel}</a></div>` : ""}
      </td>
    </tr>
    <tr>
      <td style="padding:16px 28px;background:#fafafc;border-top:1px solid #e5e7eb;font-size:12px;line-height:1.5;color:#6b7280;">
        <div>Need help? Contact <a href="mailto:${safeSupportEmail}" style="color:#631ec2;text-decoration:none;font-weight:600;">${safeSupportEmail}</a> or visit <a href="${safeSupportUrl}" style="color:#631ec2;text-decoration:none;font-weight:600;">Business Support</a>.</div>
        <div style="margin-top:4px;font-size:11px;color:#9ca3af;">Automated subscription notification from Vaniga Valagam.</div>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function renderEmailTemplate(templateName, vars = {}) {
  const ownerName = vars.ownerName || "Business Owner";
  const businessName = vars.businessName || "Your Business";
  const planName = vars.planName || vars.planCode || "Subscription Plan";
  const appUrl = String(vars.appUrl || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:8080").replace(/\/+$/, "");
  const supportEmail = vars.supportEmail || process.env.SUPPORT_EMAIL || "support@vanigavalagam.local";
  const supportUrl = `${appUrl}/dashboard/support`;
  const subscriptionUrl = `${appUrl}/dashboard/subscription`;

  switch (templateName) {
    case "password_reset_success": {
      const resetAt = vars.resetAt || new Date().toISOString();
      const subject = "Security Alert — Your Vaniga Valagam Password Was Changed";
      const text = [
        `Hello ${ownerName},`,
        "",
        "Your Vaniga Valagam account password was successfully reset.",
        `Time (UTC): ${resetAt}`,
        "",
        "For your security, all active sessions across your businesses were signed out.",
        "All your business ownership records and data remain safely intact.",
        "",
        "If you did not make this change, contact support immediately:",
        `${supportEmail} | ${appUrl}/contact?topic=account-recovery`,
      ].join("\n");
      const html = wrapHtml({
        heading: "Password Changed",
        badge: "Security Notice",
        bodyHtml: `
          <p style="margin:0 0 12px;">Hello <strong>${escapeHtml(ownerName)}</strong>,</p>
          <p style="margin:0 0 12px;">Your Vaniga Valagam account password was successfully reset at <strong>${escapeHtml(resetAt)}</strong>.</p>
          <p style="margin:0 0 12px;">For your security, all active sessions across your businesses have been signed out. None of your business ownership records or data were modified.</p>
          <p style="margin:0;">If you did not make this change, contact our support team immediately.</p>
        `,
        ctaLabel: "Sign In",
        ctaUrl: `${appUrl}/login`,
        supportEmail,
        supportUrl: `${appUrl}/contact?topic=account-recovery`,
      });
      return { subject, text, html, category: "security" };
    }

    case "registration": {
      const trialEndsAt = vars.trialEndsAt || "14 days from signup";
      const subject = `Welcome to Vaniga Valagam — ${businessName} Workspace Ready`;
      const text = [
        `Hello ${ownerName},`,
        "",
        `Your business workspace "${businessName}" has been registered on Vaniga Valagam.`,
        `Plan: ${planName}`,
        `Trial / Validity: ${trialEndsAt}`,
        "",
        `Open your dashboard: ${appUrl}/dashboard`,
        `Support: ${supportEmail} | ${supportUrl}`,
      ].join("\n");
      const html = wrapHtml({
        heading: "Welcome to Vaniga Valagam",
        badge: "Workspace Registered",
        bodyHtml: `
          <p style="margin:0 0 12px;">Hello <strong>${escapeHtml(ownerName)}</strong>,</p>
          <p style="margin:0 0 12px;">Your business workspace <strong>${escapeHtml(businessName)}</strong> is now active on Vaniga Valagam.</p>
          <p style="margin:0 0 8px;"><strong>Assigned Plan:</strong> ${escapeHtml(planName)}</p>
          <p style="margin:0;"><strong>Trial / Validity:</strong> ${escapeHtml(trialEndsAt)}</p>
        `,
        ctaLabel: "Open Business Dashboard",
        ctaUrl: `${appUrl}/dashboard`,
        supportEmail,
        supportUrl,
      });
      return { subject, text, html, category: "registration" };
    }

    case "email_verification": {
      const recipientName = vars.fullName || vars.ownerName || "there";
      const verificationLink = vars.verificationLink || `${appUrl}/login`;
      const contextLabel = vars.storeName || vars.businessName || "Vaniga Valagam";
      const subject = `Verify your email address — ${contextLabel}`;
      const text = [
        `Hello ${recipientName},`,
        "",
        `Please verify your email address to activate your ${contextLabel} account on Vaniga Valagam.`,
        "",
        `Verification link: ${verificationLink}`,
        "",
        `If you did not create this account, you can safely ignore this email.`,
      ].join("\n");
      const html = wrapHtml({
        heading: "Verify Your Email Address",
        badge: "Email Verification",
        bodyHtml: `
          <p style="margin:0 0 12px;">Hello <strong>${escapeHtml(recipientName)}</strong>,</p>
          <p style="margin:0 0 12px;">Please verify your email address to activate your <strong>${escapeHtml(contextLabel)}</strong> account.</p>
          <p style="margin:0;color:#6b7280;font-size:13px;">Once verified, return to the sign-in screen and click <strong>Refresh Verification Status</strong> or sign in directly.</p>
        `,
        ctaLabel: "Verify Email Address",
        ctaUrl: verificationLink,
        supportEmail,
        supportUrl,
      });
      return { subject, text, html, category: "email_verification" };
    }

    case "trial_reminder": {
      const daysRemaining = Number(vars.daysRemaining ?? 2);
      const expiryDate = vars.expiryDate || "soon";
      const dayLabel = daysRemaining === 1 ? "1 day" : `${daysRemaining} days`;
      const subject = `Trial Ending Soon: ${dayLabel} left for ${businessName}`;
      const text = [
        `Hello ${ownerName},`,
        "",
        `Your free trial for "${businessName}" on the ${planName} plan ends in ${dayLabel} (${expiryDate}).`,
        "Choose a plan or contact your platform administrator to avoid service interruption.",
        "",
        `Manage subscription: ${subscriptionUrl}`,
        `Support: ${supportEmail} | ${supportUrl}`,
      ].join("\n");
      const html = wrapHtml({
        heading: `Your Free Trial Ends in ${dayLabel}`,
        badge: "Trial Ending Soon",
        bodyHtml: `
          <p style="margin:0 0 12px;">Hello <strong>${escapeHtml(ownerName)}</strong>,</p>
          <p style="margin:0 0 12px;">Your free trial for <strong>${escapeHtml(businessName)}</strong> on the <strong>${escapeHtml(planName)}</strong> plan will expire in <strong>${escapeHtml(dayLabel)}</strong> (<strong>${escapeHtml(expiryDate)}</strong>).</p>
          <p style="margin:0;">Review your subscription options before expiry to keep your branches, POS, inventory, and GST workflows uninterrupted.</p>
        `,
        ctaLabel: "Review Subscription Plans",
        ctaUrl: subscriptionUrl,
        supportEmail,
        supportUrl,
      });
      return { subject, text, html, category: "trial_reminder" };
    }

    case "paid_renewal_reminder": {
      const daysRemaining = Number(vars.daysRemaining ?? 4);
      const expiryDate = vars.expiryDate || "soon";
      const dayLabel = daysRemaining === 1 ? "1 day" : `${daysRemaining} days`;
      const subject = `Subscription Renewal Reminder (${dayLabel} left) — ${businessName}`;
      const text = [
        `Hello ${ownerName},`,
        "",
        `Your paid ${planName} subscription for "${businessName}" is due for renewal in ${dayLabel} (expires ${expiryDate}).`,
        "Renew or contact your platform administrator before the expiry date to avoid interruption.",
        "",
        `Manage subscription: ${subscriptionUrl}`,
        `Support: ${supportEmail} | ${supportUrl}`,
      ].join("\n");
      const html = wrapHtml({
        heading: `Renewal Due in ${dayLabel}`,
        badge: "Renewal Reminder",
        bodyHtml: `
          <p style="margin:0 0 12px;">Hello <strong>${escapeHtml(ownerName)}</strong>,</p>
          <p style="margin:0 0 12px;">Your paid <strong>${escapeHtml(planName)}</strong> subscription for <strong>${escapeHtml(businessName)}</strong> is scheduled to expire in <strong>${escapeHtml(dayLabel)}</strong> (<strong>${escapeHtml(expiryDate)}</strong>).</p>
          <p style="margin:0;">Please arrange renewal before the expiry date to keep your workspace and branch quotas active.</p>
        `,
        ctaLabel: "Manage Subscription",
        ctaUrl: subscriptionUrl,
        supportEmail,
        supportUrl,
      });
      return { subject, text, html, category: "paid_renewal_reminder" };
    }

    case "subscription_expired":
    case "subscription_expiry": {
      const expiryDate = vars.expiryDate || "today";
      const wasTrial = Boolean(vars.wasTrial);
      const subject = wasTrial
        ? `Free Trial Expired — ${businessName}`
        : `Subscription Expired — ${businessName}`;
      const text = [
        `Hello ${ownerName},`,
        "",
        `Your ${wasTrial ? "free trial" : "subscription"} (${planName}) for "${businessName}" expired on ${expiryDate}.`,
        "Renew or contact your platform administrator to restore full access.",
        "",
        `Manage subscription: ${subscriptionUrl}`,
        `Support: ${supportEmail} | ${supportUrl}`,
      ].join("\n");
      const html = wrapHtml({
        heading: wasTrial ? "Your Free Trial Has Expired" : "Your Subscription Has Expired",
        badge: "Subscription Expired",
        bodyHtml: `
          <p style="margin:0 0 12px;">Hello <strong>${escapeHtml(ownerName)}</strong>,</p>
          <p style="margin:0 0 12px;">Your <strong>${escapeHtml(planName)}</strong> ${wasTrial ? "free trial" : "subscription"} for <strong>${escapeHtml(businessName)}</strong> expired on <strong>${escapeHtml(expiryDate)}</strong>.</p>
          <p style="margin:0;">Renew your plan or contact support to restore full branch, employee, and billing access.</p>
        `,
        ctaLabel: "Renew Subscription",
        ctaUrl: subscriptionUrl,
        supportEmail,
        supportUrl,
      });
      return { subject, text, html, category: "subscription_expired" };
    }

    case "payment_confirmation": {
      const formattedAmount = formatAmount(vars.amount, vars.currency || "INR");
      const billingCycle = vars.billingCycle || "MONTHLY";
      const paymentRef = vars.paymentReference || vars.paymentId || "-";
      const validUntil = vars.validUntil || vars.expiryDate || "-";
      const subject = `Payment Confirmed (${formattedAmount}) — ${businessName}`;
      const text = [
        `Hello ${ownerName},`,
        "",
        `We have verified your payment of ${formattedAmount} for "${businessName}".`,
        `Plan: ${planName} (${billingCycle})`,
        `Payment Reference: ${paymentRef}`,
        `Valid Until: ${validUntil}`,
        "",
        `View billing history: ${subscriptionUrl}`,
        `Support: ${supportEmail} | ${supportUrl}`,
      ].join("\n");
      const html = wrapHtml({
        heading: "Payment Confirmed",
        badge: "Payment Verified",
        bodyHtml: `
          <p style="margin:0 0 12px;">Hello <strong>${escapeHtml(ownerName)}</strong>,</p>
          <p style="margin:0 0 12px;">Your payment of <strong>${escapeHtml(formattedAmount)}</strong> for <strong>${escapeHtml(businessName)}</strong> has been verified.</p>
          <p style="margin:0 0 6px;"><strong>Plan:</strong> ${escapeHtml(planName)} (${escapeHtml(billingCycle)})</p>
          <p style="margin:0 0 6px;"><strong>Payment Reference:</strong> ${escapeHtml(paymentRef)}</p>
          <p style="margin:0;"><strong>Valid Until:</strong> ${escapeHtml(validUntil)}</p>
        `,
        ctaLabel: "View Billing History",
        ctaUrl: subscriptionUrl,
        supportEmail,
        supportUrl,
      });
      return { subject, text, html, category: "payment_confirmation" };
    }

    case "subscription_activated": {
      const billingCycle = vars.billingCycle || "MONTHLY";
      const expiryDate = vars.expiryDate || vars.validUntil || "-";
      const renewed = Boolean(vars.renewed);
      const subject = renewed
        ? `Subscription Renewed (${planName}) — ${businessName}`
        : `Subscription Activated (${planName}) — ${businessName}`;
      const text = [
        `Hello ${ownerName},`,
        "",
        `Your ${planName} (${billingCycle}) subscription for "${businessName}" is now ${renewed ? "renewed" : "active"}.`,
        `Valid Until: ${expiryDate}`,
        "",
        `Open subscription settings: ${subscriptionUrl}`,
        `Support: ${supportEmail} | ${supportUrl}`,
      ].join("\n");
      const html = wrapHtml({
        heading: renewed ? "Subscription Renewed" : "Subscription Activated",
        badge: renewed ? "Renewed" : "Active",
        bodyHtml: `
          <p style="margin:0 0 12px;">Hello <strong>${escapeHtml(ownerName)}</strong>,</p>
          <p style="margin:0 0 12px;">Your <strong>${escapeHtml(planName)}</strong> (${escapeHtml(billingCycle)}) subscription for <strong>${escapeHtml(businessName)}</strong> is now ${renewed ? "renewed" : "active"}.</p>
          <p style="margin:0;"><strong>Valid Until:</strong> ${escapeHtml(expiryDate)}</p>
        `,
        ctaLabel: "Manage Subscription",
        ctaUrl: subscriptionUrl,
        supportEmail,
        supportUrl,
      });
      return { subject, text, html, category: "subscription_activated" };
    }

    case "payment_failure": {
      const formattedAmount = formatAmount(vars.amount, vars.currency || "INR");
      const reason = vars.reason || "Payment could not be completed or verified.";
      const subject = `Payment Failed (${formattedAmount}) — ${businessName}`;
      const text = [
        `Hello ${ownerName},`,
        "",
        `Your subscription payment of ${formattedAmount} for "${businessName}" (${planName}) did not succeed.`,
        `Reason: ${reason}`,
        "Your existing subscription remains unchanged.",
        "",
        `Review subscription: ${subscriptionUrl}`,
        `Support: ${supportEmail} | ${supportUrl}`,
      ].join("\n");
      const html = wrapHtml({
        heading: "Subscription Payment Unsuccessful",
        badge: "Payment Failed",
        bodyHtml: `
          <p style="margin:0 0 12px;">Hello <strong>${escapeHtml(ownerName)}</strong>,</p>
          <p style="margin:0 0 12px;">Your payment of <strong>${escapeHtml(formattedAmount)}</strong> for <strong>${escapeHtml(businessName)}</strong> (${escapeHtml(planName)}) failed.</p>
          <p style="margin:0 0 12px;"><strong>Reason:</strong> ${escapeHtml(reason)}</p>
          <p style="margin:0;">No subscription changes were applied.</p>
        `,
        ctaLabel: "Review Subscription",
        ctaUrl: subscriptionUrl,
        supportEmail,
        supportUrl,
      });
      return { subject, text, html, category: "payment_failure" };
    }

    case "business_created":
    case "business_approved":
    case "business_rejected":
    case "business_suspended":
    case "business_blocked":
    case "business_reactivated":
    case "business_marked_pending": {
      const META = {
        business_created: {
          heading: "Business Application Submitted",
          badge: "Submitted",
          statusLabel: "Submitted",
          ctaLabel: "Open Dashboard",
          ctaPath: "/dashboard",
        },
        business_approved: {
          heading: "Business Application Approved",
          badge: "Approved",
          statusLabel: "Approved",
          ctaLabel: "Open Business Dashboard",
          ctaPath: "/dashboard",
        },
        business_rejected: {
          heading: "Business Application Rejected",
          badge: "Rejected",
          statusLabel: "Rejected",
          ctaLabel: "Contact Support",
          ctaPath: "/contact?topic=application-status",
        },
        business_suspended: {
          heading: "Business Suspended",
          badge: "Suspended",
          statusLabel: "Suspended",
          ctaLabel: "Contact Support",
          ctaPath: "/contact?topic=application-status",
        },
        business_blocked: {
          heading: "Business Blocked",
          badge: "Blocked",
          statusLabel: "Blocked",
          ctaLabel: "Contact Support",
          ctaPath: "/contact?topic=application-status",
        },
        business_reactivated: {
          heading: "Business Reactivated",
          badge: "Reactivated",
          statusLabel: "Reactivated",
          ctaLabel: "Open Business Dashboard",
          ctaPath: "/dashboard",
        },
        business_marked_pending: {
          heading: "Business Moved to Pending Review",
          badge: "Pending Review",
          statusLabel: "Pending Review",
          ctaLabel: "Open Dashboard",
          ctaPath: "/dashboard",
        },
      };
      const meta = META[templateName];
      const reason = vars.reason ? String(vars.reason).trim() : "";
      const eventTime = vars.eventTime || new Date().toISOString();
      const actionUrl = vars.actionUrl
        ? (String(vars.actionUrl).startsWith("http") ? String(vars.actionUrl) : `${appUrl}${vars.actionUrl}`)
        : `${appUrl}${meta.ctaPath}`;
      const subject = `${meta.heading} — ${businessName}`;
      const text = [
        `Hello ${ownerName},`,
        "",
        `Update for "${businessName}": status is now ${meta.statusLabel}.`,
        reason ? `Reason: ${reason}` : null,
        `Time (UTC): ${eventTime}`,
        "",
        `${meta.ctaLabel}: ${actionUrl}`,
        `Support: ${supportEmail}`,
      ]
        .filter((line) => line !== null)
        .join("\n");
      const html = wrapHtml({
        heading: meta.heading,
        badge: meta.badge,
        bodyHtml: `
          <p style="margin:0 0 12px;">Hello <strong>${escapeHtml(ownerName)}</strong>,</p>
          <p style="margin:0 0 12px;">Your business <strong>${escapeHtml(businessName)}</strong> status has been updated to <strong>${escapeHtml(meta.statusLabel)}</strong>.</p>
          ${reason ? `<p style="margin:0 0 12px;"><strong>Reason:</strong> ${escapeHtml(reason)}</p>` : ""}
          <p style="margin:0;font-size:12px;color:#6b7280;">Timestamp (UTC): ${escapeHtml(eventTime)}</p>
        `,
        ctaLabel: meta.ctaLabel,
        ctaUrl: actionUrl,
        supportEmail,
        supportUrl,
      });
      return { subject, text, html, category: templateName };
    }

    default:
      throw new Error(`Unknown email template: ${templateName}`);
  }
}
