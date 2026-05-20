/** Syarat program affiliate (langkah 1 pendaftaran) — konten statis; syarat pencairan ada di koleksi PB. */

export type ProgramTermsSection = {
  titleId: string
  titleEn: string
  itemsId: string[]
  itemsEn: string[]
}

export const AFFILIATE_PROGRAM_TERMS_SECTIONS: ProgramTermsSection[] = [
  {
    titleId: "1. Persyaratan Umum",
    titleEn: "1. General Requirements",
    itemsId: [
      "Warga Negara Indonesia berusia minimal 18 tahun.",
      "Memiliki akun media sosial aktif (Instagram, TikTok, YouTube, atau platform lainnya).",
      "Minimal 1.000 followers/subscribers aktif (di salah satu platform).",
      "Konten yang dipublikasikan harus relevan dan berkualitas.",
      "Tidak sedang terlibat dalam program affiliate kompetitor langsung tanpa persetujuan admin.",
    ],
    itemsEn: [
      "Indonesian citizen, at least 18 years old.",
      "Active social media account (Instagram, TikTok, YouTube, or others).",
      "At least 1,000 active followers/subscribers on one platform.",
      "Published content must be relevant and high quality.",
      "Not actively promoting direct competitors without admin approval.",
    ],
  },
  {
    titleId: "2. Ketentuan Komisi",
    titleEn: "2. Commission Terms",
    itemsId: [
      "Komisi dihitung per produk sesuai aturan yang ditetapkan admin (persentase atau nominal tetap).",
      "Komisi dikreditkan setelah pesanan berstatus selesai dan melewati masa hold yang berlaku.",
      "Komisi tidak berlaku untuk pembelian menggunakan link referral sendiri.",
    ],
    itemsEn: [
      "Commission is calculated per product as set by admin (percentage or fixed amount).",
      "Commission is credited after the order is completed and the hold period has passed.",
      "Commission does not apply to purchases made with your own referral link.",
    ],
  },
  {
    titleId: "3. Kewajiban Affiliate",
    titleEn: "3. Affiliate Obligations",
    itemsId: [
      "Menjaga reputasi merek Serbadigital dalam promosi.",
      "Tidak membuat klaim palsu tentang produk (spesifikasi, garansi, harga).",
      "Menggunakan materi promosi resmi bila disediakan admin.",
    ],
    itemsEn: [
      "Maintain Serbadigital brand reputation in promotions.",
      "Do not make false claims about products (specs, warranty, price).",
      "Use official promo materials when provided by admin.",
    ],
  },
  {
    titleId: "4. Pemutusan Kerjasama",
    titleEn: "4. Termination",
    itemsId: [
      "Admin dapat menangguhkan atau menghentikan kerjasama jika terjadi pelanggaran syarat.",
      "Affiliate dapat mengundurkan diri dengan pemberitahuan minimal 14 hari.",
      "Komisi yang sudah confirmed tetap diproses sesuai syarat pencairan.",
    ],
    itemsEn: [
      "Admin may suspend or end the partnership if terms are violated.",
      "Affiliate may withdraw with at least 14 days notice.",
      "Confirmed commissions are still processed per payout terms.",
    ],
  },
]

export const AFFILIATE_TERMS_ACCEPTED_KEY = "serbadigital_affiliate_program_terms_v1"
