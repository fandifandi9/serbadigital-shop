import { NextResponse } from "next/server"
import { createServerPocketBase, ensurePocketBaseAdmin } from "@/lib/pocketbaseServer"

/**
 * Setup PocketBase collections and fields needed for the email system.
 * 
 * Call POST /api/setup/email-collections once to create:
 * - email_queue collection
 * - email_logs collection
 * - email_verify_token + email_verify_expires fields on users
 * - password_reset_token + password_reset_expires fields on users
 * 
 * Safe to call multiple times (idempotent).
 */
export async function POST() {
  const pb = createServerPocketBase()
  const ok = await ensurePocketBaseAdmin(pb)
  if (!ok) {
    return NextResponse.json({ error: "Admin auth failed" }, { status: 500 })
  }

  const results: Record<string, string> = {}

  // 1. Create email_queue collection
  try {
    await pb.collections.getOne("email_queue")
    results.email_queue = "already exists"
  } catch {
    try {
      await pb.collections.create({
        name: "email_queue",
        type: "base",
        schema: [
          { name: "to", type: "email", required: true },
          { name: "subject", type: "text", required: true },
          { name: "template", type: "text", required: true },
          { name: "template_data", type: "json" },
          { name: "from_sender", type: "text" },
          { name: "status", type: "select", options: { values: ["pending", "processing", "sent", "failed", "cancelled"] } },
          { name: "priority", type: "select", options: { values: ["high", "normal", "low"] } },
          { name: "attempts", type: "number" },
          { name: "max_retries", type: "number" },
          { name: "last_error", type: "text" },
          { name: "scheduled_at", type: "date" },
          { name: "sent_at", type: "date" },
          { name: "resend_id", type: "text" },
          { name: "user_id", type: "text" },
        ],
      })
      results.email_queue = "created"
    } catch (e) {
      results.email_queue = `error: ${e instanceof Error ? e.message : String(e)}`
    }
  }

  // 2. Create email_logs collection
  try {
    await pb.collections.getOne("email_logs")
    results.email_logs = "already exists"
  } catch {
    try {
      await pb.collections.create({
        name: "email_logs",
        type: "base",
        schema: [
          { name: "resend_id", type: "text", required: true },
          { name: "to", type: "email", required: true },
          { name: "subject", type: "text" },
          { name: "template", type: "text" },
          { name: "status", type: "select", options: { values: ["sent", "delivered", "opened", "clicked", "bounced", "complained"] } },
          { name: "user_id", type: "text" },
          { name: "metadata", type: "json" },
        ],
      })
      results.email_logs = "created"
    } catch (e) {
      results.email_logs = `error: ${e instanceof Error ? e.message : String(e)}`
    }
  }

  // 3. Add email verification fields to users collection
  try {
    const usersCollection = await pb.collections.getOne("users")
    const existingFields = (usersCollection.schema || []).map((f: { name: string }) => f.name)
    const fieldsToAdd: Array<{ name: string; type: string }> = []

    if (!existingFields.includes("email_verify_token")) {
      fieldsToAdd.push({ name: "email_verify_token", type: "text" })
    }
    if (!existingFields.includes("email_verify_expires")) {
      fieldsToAdd.push({ name: "email_verify_expires", type: "text" })
    }
    if (!existingFields.includes("password_reset_token")) {
      fieldsToAdd.push({ name: "password_reset_token", type: "text" })
    }
    if (!existingFields.includes("password_reset_expires")) {
      fieldsToAdd.push({ name: "password_reset_expires", type: "text" })
    }

    if (fieldsToAdd.length > 0) {
      const updatedSchema = [...usersCollection.schema, ...fieldsToAdd]
      await pb.collections.update("users", { schema: updatedSchema })
      results.users_fields = `added: ${fieldsToAdd.map(f => f.name).join(", ")}`
    } else {
      results.users_fields = "all fields exist"
    }
  } catch (e) {
    results.users_fields = `error: ${e instanceof Error ? e.message : String(e)}`
  }

  return NextResponse.json({ results })
}
