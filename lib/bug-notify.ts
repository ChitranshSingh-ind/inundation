const DEFAULT_OWNER_EMAIL = "chitranshsingh4174@gmail.com";
const NOTIFY_TIMEOUT_MS = 10_000;

export interface BugTicketNotificationPayload {
  id: string;
  title: string;
  category: string;
  severity: string;
  description: string;
  pageUrl: string;
  userEmail: string;
  userName: string | null;
  userAgent?: string | null;
  createdAt: string;
}

export interface BugNotificationResult {
  channels: string[];
  recipientEmail: string;
}

export function getBugReportRecipientEmail(): string {
  return process.env.BUG_REPORT_EMAIL?.trim() || DEFAULT_OWNER_EMAIL;
}

export function getConfiguredBugChannels(): string[] {
  const configured: string[] = [];
  if (process.env.RESEND_API_KEY?.trim()) configured.push("email");
  if (process.env.BUG_REPORT_WEBHOOK_URL?.trim()) configured.push("webhook");
  if (
    process.env.TELEGRAM_BOT_TOKEN?.trim() &&
    process.env.TELEGRAM_CHAT_ID?.trim()
  ) {
    configured.push("telegram");
  }
  return configured;
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

async function sendViaResend(
  ticket: BugTicketNotificationPayload,
  recipientEmail: string
): Promise<string> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) throw new Error("RESEND_NOT_CONFIGURED");

  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "Inundation Bug Bot <onboarding@resend.dev>";

  const subject = `[Inundation ${ticket.severity}] ${ticket.category}: ${ticket.title}`;
  const textBody = [
    `New Bug Ticket Submitted`,
    `Ticket ID: ${ticket.id}`,
    `Severity: ${ticket.severity}`,
    `Category: ${ticket.category}`,
    `Reporter: ${ticket.userName ?? "User"} <${ticket.userEmail}>`,
    `Page: ${ticket.pageUrl || "N/A"}`,
    `Time: ${ticket.createdAt}`,
    ``,
    `Description:`,
    ticket.description,
    ticket.userAgent ? `\nBrowser: ${ticket.userAgent}` : "",
  ].join("\n");

  const htmlBody = `
    <div style="font-family: ui-sans-serif, system-ui, sans-serif; color: #1A1A18; background: #F7F5F0; padding: 20px;">
      <div style="max-width: 580px; margin: 0 auto; background: #FAF8F4; border: 1px solid #1A1A18; padding: 24px;">
        <p style="font-family: ui-monospace, monospace; font-size: 11px; letter-spacing: 0.08em; color: #D94E2A; margin: 0 0 8px;">
          INUNDATION · BUG TICKET · ${escapeHtml(ticket.severity)}
        </p>
        <h2 style="margin: 0 0 12px; font-size: 20px;">${escapeHtml(ticket.title)}</h2>
        <p style="font-size: 13px; color: #5C5A54; margin: 0 0 16px;">
          <strong>ID:</strong> ${escapeHtml(ticket.id)} &nbsp;·&nbsp;
          <strong>Category:</strong> ${escapeHtml(ticket.category)}<br/>
          <strong>Reporter:</strong> ${escapeHtml(ticket.userName ?? "User")} (${escapeHtml(ticket.userEmail)})<br/>
          <strong>Page:</strong> ${escapeHtml(ticket.pageUrl || "N/A")}
        </p>
        <div style="border-top: 1px dashed #DCD8CF; padding-top: 14px; font-size: 14px; white-space: pre-wrap;">${escapeHtml(ticket.description)}</div>
        ${ticket.userAgent ? `<p style="margin-top: 14px; font-size: 11px; color: #5C5A54;"><strong>Browser:</strong> ${escapeHtml(ticket.userAgent)}</p>` : ""}
      </div>
    </div>
  `;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(NOTIFY_TIMEOUT_MS),
    body: JSON.stringify({
      from: fromEmail,
      to: [recipientEmail],
      reply_to: ticket.userEmail,
      subject,
      text: textBody,
      html: htmlBody,
    }),
  });

  if (!res.ok) {
    throw new Error(`RESEND_HTTP_${res.status}`);
  }
  return "email";
}

async function sendViaWebhook(
  ticket: BugTicketNotificationPayload
): Promise<string> {
  const webhookUrl = process.env.BUG_REPORT_WEBHOOK_URL?.trim();
  if (!webhookUrl) throw new Error("WEBHOOK_NOT_CONFIGURED");

  const summary = [
    `**[Inundation ${ticket.severity}] ${ticket.category}: ${ticket.title}**`,
    `ID: \`${ticket.id}\` · By: ${ticket.userName ?? "User"} (${ticket.userEmail})`,
    `Page: \`${ticket.pageUrl || "N/A"}\``,
    ticket.description.slice(0, 1200),
  ].join("\n");

  let payload: Record<string, unknown>;
  if (webhookUrl.includes("discord.com/api/webhooks") || webhookUrl.includes("discordapp.com/api/webhooks")) {
    payload = { content: summary.slice(0, 1950) };
  } else if (webhookUrl.includes("hooks.slack.com")) {
    payload = { text: summary.slice(0, 2900) };
  } else {
    payload = { event: "bug_ticket.created", ticket };
  }

  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(NOTIFY_TIMEOUT_MS),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(`WEBHOOK_HTTP_${res.status}`);
  }
  return "webhook";
}

async function sendViaTelegram(
  ticket: BugTicketNotificationPayload
): Promise<string> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chatId) throw new Error("TELEGRAM_NOT_CONFIGURED");

  const text = [
    `[Inundation ${ticket.severity}] ${ticket.category}`,
    `Title: ${ticket.title}`,
    `Ticket: ${ticket.id}`,
    `User: ${ticket.userName ?? "User"} <${ticket.userEmail}>`,
    `Page: ${ticket.pageUrl || "N/A"}`,
    ``,
    ticket.description.slice(0, 2500),
  ].join("\n");

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(NOTIFY_TIMEOUT_MS),
    body: JSON.stringify({
      chat_id: chatId,
      text,
      disable_web_page_preview: true,
    }),
  });

  if (!res.ok) {
    throw new Error(`TELEGRAM_HTTP_${res.status}`);
  }
  return "telegram";
}

/**
 * Dispatches bug ticket notifications across every configured server-side channel
 * (Resend email, Discord/Slack/generic webhook, and/or Telegram bot) without throwing.
 */
export async function notifyOwnerOfBugTicket(
  ticket: BugTicketNotificationPayload
): Promise<BugNotificationResult> {
  const recipientEmail = getBugReportRecipientEmail();
  const tasks: Array<Promise<string>> = [];

  if (process.env.RESEND_API_KEY?.trim()) {
    tasks.push(sendViaResend(ticket, recipientEmail));
  }
  if (process.env.BUG_REPORT_WEBHOOK_URL?.trim()) {
    tasks.push(sendViaWebhook(ticket));
  }
  if (
    process.env.TELEGRAM_BOT_TOKEN?.trim() &&
    process.env.TELEGRAM_CHAT_ID?.trim()
  ) {
    tasks.push(sendViaTelegram(ticket));
  }

  const results = await Promise.allSettled(tasks);
  const channels: string[] = [];

  for (const result of results) {
    if (result.status === "fulfilled") {
      channels.push(result.value);
    } else {
      console.error("[bug-notify]", {
        ticketId: ticket.id,
        error: result.reason instanceof Error ? result.reason.message : "UNKNOWN",
      });
    }
  }

  if (channels.length === 0) {
    console.warn("[bug-ticket]", {
      id: ticket.id,
      severity: ticket.severity,
      category: ticket.category,
      title: ticket.title,
      userEmail: ticket.userEmail,
      pageUrl: ticket.pageUrl,
      note: "No email/webhook/telegram env var configured; saved in DB/logs.",
    });
  }

  return { channels, recipientEmail };
}
