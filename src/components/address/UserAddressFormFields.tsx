"use client"

import type { ChangeEvent } from "react"
import type { UserAddressFormState } from "@/lib/userAddressForm"

type Props = {
  form: UserAddressFormState
  onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void
  inputClass: string
  labelClass?: string
  showDefaultCheckbox?: boolean
  en?: boolean
}

const defaultLabelClass = "text-xs font-semibold uppercase tracking-[0.18em] text-gray-400"

export default function UserAddressFormFields({
  form,
  onChange,
  inputClass,
  labelClass = defaultLabelClass,
  showDefaultCheckbox = false,
  en = false,
}: Props) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <div className={labelClass}>{en ? "Label" : "Label"}</div>
          <input name="label" value={form.label} onChange={onChange} className={inputClass} placeholder="Rumah" />
        </label>
        <label className="block">
          <div className={labelClass}>{en ? "Recipient name" : "Nama penerima"}</div>
          <input
            name="recipient_name"
            value={form.recipient_name}
            onChange={onChange}
            className={inputClass}
            autoComplete="name"
          />
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <div className={labelClass}>{en ? "Phone" : "No HP"}</div>
          <input
            name="phone"
            type="tel"
            value={form.phone}
            onChange={onChange}
            className={inputClass}
            autoComplete="tel"
            placeholder="08xxxxxxxxxx"
          />
        </label>
        <label className="block">
          <div className={labelClass}>Email</div>
          <input
            name="email"
            type="email"
            value={form.email}
            onChange={onChange}
            className={inputClass}
            autoComplete="email"
          />
        </label>
      </div>

      <label className="block">
        <div className={labelClass}>{en ? "Full address" : "Alamat lengkap"}</div>
        <textarea
          name="full_address"
          value={form.full_address}
          onChange={onChange}
          rows={3}
          className={`${inputClass} min-h-[88px] resize-y`}
          placeholder={en ? "Street, RT/RW, district" : "Jalan, RT/RW, kelurahan"}
        />
      </label>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block">
          <div className={labelClass}>{en ? "City" : "Kota"}</div>
          <input name="city" value={form.city} onChange={onChange} className={inputClass} />
        </label>
        <label className="block">
          <div className={labelClass}>{en ? "Province" : "Provinsi"}</div>
          <input name="province" value={form.province} onChange={onChange} className={inputClass} />
        </label>
        <label className="block">
          <div className={labelClass}>{en ? "Postal code" : "Kode pos"}</div>
          <input name="postal_code" value={form.postal_code} onChange={onChange} className={inputClass} />
        </label>
      </div>

      <label className="block">
        <div className={labelClass}>{en ? "Notes" : "Catatan"}</div>
        <textarea
          name="notes"
          value={form.notes}
          onChange={onChange}
          rows={2}
          className={`${inputClass} min-h-[72px] resize-y`}
          placeholder={en ? "Delivery instructions" : "Patokan / instruksi kurir"}
        />
      </label>

      {showDefaultCheckbox ? (
        <label className="flex items-center gap-3 text-sm font-semibold text-gray-700">
          <input type="checkbox" name="is_default" checked={form.is_default} onChange={onChange} />
          {en ? "Set as primary address" : "Jadikan alamat utama"}
        </label>
      ) : null}
    </div>
  )
}
