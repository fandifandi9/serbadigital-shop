import { Resend } from "resend"
import { render } from "react-email"
import { EMAIL_CONFIG } from "../config"
import type { EmailPayload, EmailTemplateName } from "../types"
import { getEmailTemplate } from "./emailTemplates"

const resendApiKey = process.env.RESEND_API_KEY?.trim() || ""
const resend = resendApiKey ? new Resend(resendApiKey) : null

export function isResendConfigured(): boolean {
  return Boolean(resendApiKey)
}

export interface SendResult {
  success: boolean
  resendId?: string
  error?: string
}

/**
 * Send an email immediately using Resend.
 * For queued/retry sending, use emailQueue instead.
 */
export async function sendEmail(payload: EmailPayload): Promise<SendResult> {
  try {
    if (!resend) {
      return {
        success: false,
        error: "RESEND_API_KEY belum dikonfigurasi di server (.env / VPS).",
      }
    }

    const fromAddress = EMAIL_CONFIG.from[payload.from || "noreply"]
    const template = getEmailTemplate(payload.template, payload.templateData)

    if (!template) {
      return { success: false, error: `Unknown template: ${payload.template}` }
    }

    const html = await render(template)

    const { data, error } = await resend.emails.send({
      from: fromAddress,
      to: payload.to,
      subject: payload.subject,
      html,
      tags: payload.tags,
    })

    if (error) {
      console.error(`[Email] Failed to send "${payload.template}" to ${payload.to}:`, error)
      return { success: false, error: error.message }
    }

    return { success: true, resendId: data?.id }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error(`[Email] Exception sending "${payload.template}" to ${payload.to}:`, message)
    return { success: false, error: message }
  }
}

/**
 * Send an email immediately for high-priority auth flows.
 * Skips queue, sends directly.
 */
export async function sendAuthEmail(
  to: string,
  template: EmailTemplateName,
  templateData: Record<string, unknown>,
  subject: string,
): Promise<SendResult> {
  return sendEmail({
    to,
    subject,
    template,
    templateData,
    from: template === "forgot-password" ? "noreply" : "noreply",
    priority: "high",
  })
}
