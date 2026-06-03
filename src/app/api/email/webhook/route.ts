import { NextResponse } from "next/server"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

interface ResendWebhookEvent {
  type: string
  created_at: string
  data: {
    email_id: string
    from: string
    to: string[]
    subject: string
    created_at: string
    [key: string]: unknown
  }
}

const EVENT_STATUS_MAP: Record<string, string> = {
  "email.sent": "sent",
  "email.delivered": "delivered",
  "email.opened": "opened",
  "email.clicked": "clicked",
  "email.bounced": "bounced",
  "email.complained": "complained",
}

export async function POST(req: Request) {
  try {
    const event: ResendWebhookEvent = await req.json()

    const status = EVENT_STATUS_MAP[event.type]
    if (!status) {
      return NextResponse.json({ ok: true })
    }

    const pb = createServerPocketBase()
    const ok = await ensurePocketBaseAdmin(pb)
    if (!ok) {
      console.error("[EmailWebhook] PocketBase admin auth failed")
      return NextResponse.json({ ok: true })
    }

    const resendId = event.data.email_id
    const to = event.data.to?.[0] || ""

    // Update email_queue status if exists
    try {
      const queueItems = await pb.collection("email_queue").getList(1, 1, {
        filter: `resend_id = "${resendId}"`,
      })
      if (queueItems.items.length > 0) {
        const updates: Record<string, string> = {}
        if (status === "bounced" || status === "complained") {
          updates.status = "failed"
          updates.last_error = `Email ${status}: ${event.type}`
        }
        if (Object.keys(updates).length > 0) {
          await pb.collection("email_queue").update(queueItems.items[0].id, updates)
        }
      }
    } catch {
      // Non-critical
    }

    // Create or update email_logs entry
    try {
      const existing = await pb.collection("email_logs").getList(1, 1, {
        filter: `resend_id = "${resendId}"`,
      })

      if (existing.items.length > 0) {
        await pb.collection("email_logs").update(existing.items[0].id, {
          status,
          metadata: { ...((existing.items[0] as Record<string, unknown>).metadata as Record<string, unknown> || {}), [`${status}_at`]: event.created_at },
        })
      } else {
        await pb.collection("email_logs").create({
          resend_id: resendId,
          to,
          subject: event.data.subject || "",
          template: "",
          status,
          user_id: "",
          metadata: { [`${status}_at`]: event.created_at },
        })
      }
    } catch (err) {
      console.error("[EmailWebhook] Failed to log event:", err)
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error("[EmailWebhook] Error:", err)
    return NextResponse.json({ ok: true })
  }
}
