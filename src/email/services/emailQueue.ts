import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"
import { sendEmail } from "./emailService"
import { EMAIL_CONFIG } from "../config"
import type { EmailPayload, EmailQueueRecord } from "../types"

const COLLECTION = "email_queue"

/**
 * Add an email to the queue for background processing.
 * Used for non-urgent emails (orders, marketing, notifications).
 */
export async function queueEmail(payload: EmailPayload): Promise<string | null> {
  try {
    const pb = createServerPocketBase()
    const ok = await ensurePocketBaseAdmin(pb)
    if (!ok) {
      console.error("[EmailQueue] PocketBase admin auth failed, sending immediately")
      const result = await sendEmail(payload)
      return result.resendId || null
    }

    const record = await pb.collection(COLLECTION).create({
      to: payload.to,
      subject: payload.subject,
      template: payload.template,
      template_data: payload.templateData,
      from_sender: payload.from || "noreply",
      status: "pending",
      priority: payload.priority || "normal",
      attempts: 0,
      max_retries: EMAIL_CONFIG.queue.maxRetries,
      last_error: "",
      scheduled_at: payload.scheduledAt?.toISOString() || new Date().toISOString(),
      sent_at: "",
      resend_id: "",
      user_id: payload.userId || "",
    })

    return record.id
  } catch (err) {
    console.error("[EmailQueue] Failed to queue email, sending immediately:", err)
    const result = await sendEmail(payload)
    return result.resendId || null
  }
}

/**
 * Process pending emails in the queue.
 * Called by the cron endpoint.
 */
export async function processEmailQueue(): Promise<{
  processed: number
  succeeded: number
  failed: number
}> {
  const pb = createServerPocketBase()
  const ok = await ensurePocketBaseAdmin(pb)
  if (!ok) return { processed: 0, succeeded: 0, failed: 0 }

  const stats = { processed: 0, succeeded: 0, failed: 0 }

  try {
    const now = new Date().toISOString()

    const pendingEmails = await pb.collection(COLLECTION).getList<EmailQueueRecord>(1, EMAIL_CONFIG.queue.batchSize, {
      filter: `status = "pending" && scheduled_at <= "${now}"`,
      sort: `priority,created`,
    })

    for (const item of pendingEmails.items) {
      stats.processed++

      await pb.collection(COLLECTION).update(item.id, { status: "processing" })

      const result = await sendEmail({
        to: item.to,
        subject: item.subject,
        template: item.template,
        templateData: item.template_data,
        from: item.from_sender,
        priority: item.priority,
      })

      if (result.success) {
        stats.succeeded++
        await pb.collection(COLLECTION).update(item.id, {
          status: "sent",
          resend_id: result.resendId || "",
          sent_at: new Date().toISOString(),
          attempts: item.attempts + 1,
        })
      } else {
        stats.failed++
        const nextAttempt = item.attempts + 1

        if (nextAttempt >= item.max_retries) {
          await pb.collection(COLLECTION).update(item.id, {
            status: "failed",
            last_error: result.error || "Unknown error",
            attempts: nextAttempt,
          })
        } else {
          const delayMs = EMAIL_CONFIG.queue.retryDelaysMs[item.attempts] || 1_800_000
          const retryAt = new Date(Date.now() + delayMs).toISOString()

          await pb.collection(COLLECTION).update(item.id, {
            status: "pending",
            last_error: result.error || "Unknown error",
            attempts: nextAttempt,
            scheduled_at: retryAt,
          })
        }
      }
    }
  } catch (err) {
    console.error("[EmailQueue] Error processing queue:", err)
  }

  return stats
}
