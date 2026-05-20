import crypto from "crypto"



/** Path endpoint Checkout DOKU (tanpa host, harus sama persis dengan path URL). */

export const DOKU_CHECKOUT_TARGET = "/checkout/v1/payment"



export function dokuCheckoutApiUrl(isProduction: boolean): string {

  return isProduction ? "https://api.doku.com/checkout/v1/payment" : "https://api-sandbox.doku.com/checkout/v1/payment"

}



/** Secret untuk HMAC: UTF-8, trim, tanpa BOM (sering penyebab invalid_signature). */

export function normalizeDokuSecretKey(secret: string): string {

  return String(secret ?? "")

    .replace(/^\uFEFF/, "")

    .replace(/\u200B/g, "")

    .trim()

}



/** Digest: SHA-256 atas raw body UTF-8, lalu Base64 (satu baris, tanpa CRLF). */

export function dokuDigestBody(bodyString: string): string {

  return crypto.createHash("sha256").update(bodyString, "utf8").digest("base64")

}



export function dokuSignComponentString(params: {

  clientId: string

  requestId: string

  requestTimestamp: string

  requestTarget: string

  digestBase64: string

}): string {

  const clientId = params.clientId.trim()

  const requestId = params.requestId.trim()

  const requestTimestamp = params.requestTimestamp.trim()

  const requestTarget = params.requestTarget.trim()

  const digestBase64 = params.digestBase64.trim()

  const lines = [

    `Client-Id:${clientId}`,

    `Request-Id:${requestId}`,

    `Request-Timestamp:${requestTimestamp}`,

    `Request-Target:${requestTarget}`,

    `Digest:${digestBase64}`,

  ]

  return lines.join("\n")

}



export type DokuBuiltSignature = {

  digestBase64: string

  stringToSign: string

  signatureHeader: string

}



/**

 * Satu jalur: digest dari `bodyString` persis sama dengan yang dikirim di fetch body.

 * stringToSign memakai pemisah LF (\n) saja, urutan sesuai dokumentasi DOKU.

 */

export function dokuBuildCheckoutSignature(params: {

  clientId: string

  requestId: string

  requestTimestamp: string

  requestTarget: string

  bodyString: string

  secretKey: string

}): DokuBuiltSignature {

  const secret = normalizeDokuSecretKey(params.secretKey)

  const digestBase64 = dokuDigestBody(params.bodyString)

  const stringToSign = dokuSignComponentString({

    clientId: params.clientId,

    requestId: params.requestId,

    requestTimestamp: params.requestTimestamp,

    requestTarget: params.requestTarget,

    digestBase64,

  })

  if (stringToSign.includes("\r")) {

    console.warn("[DOKU] stringToSign contains CR; DOKU expects LF-only newlines between components")

  }

  const mac = crypto.createHmac("sha256", secret).update(stringToSign, "utf8").digest("base64")

  return {

    digestBase64,

    stringToSign,

    signatureHeader: `HMACSHA256=${mac}`,

  }

}



/** Header Signature untuk request ke API DOKU. */

export function dokuSignRequest(params: {

  clientId: string

  requestId: string

  requestTimestamp: string

  requestTarget: string

  bodyString: string

  secretKey: string

}): string {

  return dokuBuildCheckoutSignature(params).signatureHeader

}



/** Verifikasi notifikasi HTTP dari DOKU (header + body mentah). */

export function dokuVerifyNotificationSignature(params: {

  clientId: string

  requestId: string

  requestTimestamp: string

  requestTargetPath: string

  rawBody: string

  signatureHeader: string

  secretKey: string

}): boolean {

  const secret = normalizeDokuSecretKey(params.secretKey)

  const digestBase64 = dokuDigestBody(params.rawBody)

  const raw = dokuSignComponentString({

    clientId: params.clientId,

    requestId: params.requestId,

    requestTimestamp: params.requestTimestamp,

    requestTarget: params.requestTargetPath,

    digestBase64,

  })

  const mac = crypto.createHmac("sha256", secret).update(raw, "utf8").digest("base64")

  const expected = `HMACSHA256=${mac}`

  const received = params.signatureHeader.trim()

  const a = Buffer.from(expected)

  const b = Buffer.from(received)

  if (a.length !== b.length) return false

  return crypto.timingSafeEqual(a, b)

}



/** Timestamp UTC ISO-8601 tanpa milidetik: YYYY-MM-DDTHH:mm:ssZ */

export function dokuUtcTimestamp(): string {

  return new Date().toISOString().replace(/\.\d{3}Z$/, "Z")

}


