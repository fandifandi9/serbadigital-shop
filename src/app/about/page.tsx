"use client"

import { useApp } from "@/context/AppContext"

const whyId = [
  "Produk elektronik dan aksesoris berkualitas.",
  "Pilihan produk lengkap dan terus diperbarui.",
  "Harga kompetitif serta transparan.",
  "Pengiriman cepat ke seluruh Indonesia.",
  "Pelayanan responsif dan profesional.",
  "Berpengalaman berjualan online sejak 2015.",
  "Fokus pada kepuasan dan kepercayaan pelanggan.",
]

const whyEn = [
  "Quality electronics and camera accessories.",
  "Complete and continuously updated catalog.",
  "Competitive and transparent pricing.",
  "Fast delivery across Indonesia.",
  "Responsive and professional customer support.",
  "Trusted online seller since 2015.",
  "Strong focus on customer satisfaction and trust.",
]

export default function AboutPage() {
  const { lang } = useApp()
  const isEn = lang === "EN"

  return (
    <section className="mx-auto max-w-5xl px-6 py-12 md:py-16">
      <header className="mb-8 md:mb-10">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
          {isEn ? "About SERBADIGITAL.ID" : "Tentang SERBADIGITAL.ID"}
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600 md:text-base">
          {isEn
            ? "SERBADIGITAL.ID is a trusted Indonesian online store for electronics, camera accessories, gadgets, and modern digital equipment."
            : "SERBADIGITAL.ID adalah toko online terpercaya untuk kebutuhan elektronik, aksesoris kamera, gadget, dan perlengkapan digital modern di Indonesia."}
        </p>
      </header>

      <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
        <p className="text-sm leading-7 text-slate-700 md:text-base">
          {isEn
            ? "Since 2015, SERBADIGITAL.ID has served customers across Indonesia through marketplace and e-commerce channels with a strong commitment to product quality, professional service, and a secure shopping experience."
            : "Sejak tahun 2015, SERBADIGITAL.ID telah melayani pelanggan dari berbagai wilayah di Indonesia melalui marketplace dan platform e-commerce dengan komitmen menghadirkan produk berkualitas, pelayanan profesional, serta pengalaman belanja online yang aman dan terpercaya."}
        </p>

        <p className="text-sm leading-7 text-slate-700 md:text-base">
          {isEn
            ? "With years of experience in e-commerce and digital marketplaces, we understand how important product quality, shipping speed, and responsive support are. We continue to grow so customers can shop practically, comfortably, and confidently."
            : "Dengan pengalaman bertahun-tahun di dunia e-commerce dan digital marketplace, kami memahami pentingnya kualitas produk, kecepatan pengiriman, serta pelayanan yang responsif. Karena itu, kami terus berkembang untuk memberikan solusi belanja online yang praktis, nyaman, dan sesuai kebutuhan pelanggan masa kini."}
        </p>

        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {isEn ? "Why Choose SERBADIGITAL.ID?" : "Kenapa Memilih SERBADIGITAL.ID?"}
          </h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-7 text-slate-700 md:text-base">
            {(isEn ? whyEn : whyId).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        <p className="text-sm leading-7 text-slate-700 md:text-base">
          {isEn
            ? "SERBADIGITAL.ID is not only an online store, but also a trusted partner for your technology and digital equipment needs. We consistently maintain service quality, ensure products match descriptions, and keep improving every transaction experience."
            : "SERBADIGITAL.ID hadir bukan hanya sebagai toko online, tetapi juga sebagai partner terpercaya untuk memenuhi kebutuhan teknologi dan perlengkapan digital Anda. Kami selalu berupaya memberikan produk terbaik dengan standar pelayanan yang konsisten agar pelanggan dapat berbelanja dengan nyaman dan percaya diri."}
        </p>

        <p className="text-sm leading-7 text-slate-700 md:text-base">
          {isEn
            ? "Customer trust is our top priority. Thank you for choosing SERBADIGITAL.ID as your trusted destination for electronics and digital shopping needs."
            : "Kepercayaan pelanggan adalah prioritas utama kami. Terima kasih telah mempercayai SERBADIGITAL.ID sebagai pilihan belanja elektronik dan kebutuhan digital Anda."}
        </p>

        <p className="border-t border-slate-100 pt-4 text-sm font-semibold text-slate-900 md:text-base">
          {isEn
            ? "SERBADIGITAL.ID — Trusted Electronics & Digital Shopping Solution Since 2015."
            : "SERBADIGITAL.ID — Solusi Belanja Elektronik & Digital Terpercaya Sejak 2015."}
        </p>
      </div>
    </section>
  )
}

