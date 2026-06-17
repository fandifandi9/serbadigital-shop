export type LegalSubsection = {
  title: string
  paragraphs?: string[]
  list?: string[]
}

export type LegalSection = {
  title: string
  paragraphs?: string[]
  list?: string[]
  subsections?: LegalSubsection[]
}

export type LegalPageKey = "privacy" | "terms" | "shipping" | "warranty"

export type LegalPageCopy = {
  title: string
  intro?: string
  sections: LegalSection[]
  metaTitle: string
  metaDescription: string
}

export type LegalPageDef = {
  path: string
  navLabel: { id: string; en: string }
  id: LegalPageCopy
  en: LegalPageCopy
}

export const LEGAL_PAGES: Record<LegalPageKey, LegalPageDef> = {
  privacy: {
    path: "/kebijakan-privasi",
    navLabel: { id: "Kebijakan Privasi", en: "Privacy Policy" },
    id: {
      metaTitle: "Kebijakan Privasi",
      metaDescription:
        "Kebijakan privasi SERBADIGITAL.ID — bagaimana kami mengumpulkan, menggunakan, dan melindungi data pribadi pelanggan.",
      title: "Kebijakan Privasi SERBADIGITAL.ID",
      intro:
        "SERBADIGITAL.ID menghargai privasi pelanggan dan berkomitmen melindungi data pribadi yang diberikan melalui website.",
      sections: [
        {
          title: "Data yang Dikumpulkan",
          paragraphs: [
            "Dalam rangka menyediakan layanan belanja online, kami dapat mengumpulkan informasi berikut:",
          ],
          list: [
            "Nama lengkap",
            "Nomor telepon",
            "Alamat email",
            "Alamat pengiriman",
            "Riwayat pesanan",
            "Informasi akun pelanggan",
            "Data teknis seperti alamat IP dan jenis peramban (browser)",
          ],
        },
        {
          title: "Penggunaan Data",
          paragraphs: ["Data pelanggan digunakan untuk keperluan berikut:"],
          list: [
            "Memproses pesanan dan pengiriman",
            "Menghubungi pelanggan terkait transaksi atau layanan",
            "Memberikan layanan pelanggan dan dukungan purna jual",
            "Meningkatkan kualitas layanan dan pengalaman berbelanja",
            "Menjaga keamanan sistem dan mencegah penyalahgunaan",
          ],
        },
        {
          title: "Cookie dan Analitik",
          paragraphs: [
            "Website dapat menggunakan cookie serta layanan analitik seperti Google Analytics untuk memahami pola penggunaan website secara agregat dan meningkatkan performa layanan. Anda dapat mengatur preferensi cookie melalui pengaturan peramban Anda.",
          ],
        },
        {
          title: "Perlindungan dan Pembagian Data",
          paragraphs: [
            "SERBADIGITAL.ID tidak menjual data pelanggan kepada pihak ketiga.",
            "Data hanya dapat dibagikan kepada pihak yang diperlukan untuk menjalankan layanan, seperti jasa pengiriman, penyedia pembayaran, dan penyedia teknologi pendukung, dengan tetap mematuhi prinsip perlindungan data yang berlaku.",
          ],
        },
      ],
    },
    en: {
      metaTitle: "Privacy Policy",
      metaDescription:
        "SERBADIGITAL.ID privacy policy — how we collect, use, and protect customer personal data.",
      title: "Privacy Policy — SERBADIGITAL.ID",
      intro:
        "SERBADIGITAL.ID values customer privacy and is committed to protecting personal data submitted through our website.",
      sections: [
        {
          title: "Data We Collect",
          paragraphs: ["To provide our online shopping services, we may collect the following information:"],
          list: [
            "Full name",
            "Phone number",
            "Email address",
            "Shipping address",
            "Order history",
            "Customer account information",
            "Technical data such as IP address and browser type",
          ],
        },
        {
          title: "How We Use Data",
          paragraphs: ["Customer data is used for the following purposes:"],
          list: [
            "Processing orders and deliveries",
            "Contacting customers regarding transactions or services",
            "Providing customer service and after-sales support",
            "Improving service quality and shopping experience",
            "Maintaining system security and preventing misuse",
          ],
        },
        {
          title: "Cookies and Analytics",
          paragraphs: [
            "This website may use cookies and analytics services such as Google Analytics to understand aggregate usage patterns and improve performance. You can manage cookie preferences through your browser settings.",
          ],
        },
        {
          title: "Data Protection and Sharing",
          paragraphs: [
            "SERBADIGITAL.ID does not sell customer data to third parties.",
            "Data may only be shared with parties necessary to operate our services, such as courier partners, payment providers, and supporting technology providers, in compliance with applicable data protection principles.",
          ],
        },
      ],
    },
  },
  terms: {
    path: "/syarat-ketentuan",
    navLabel: { id: "Syarat & Ketentuan", en: "Terms of Use" },
    id: {
      metaTitle: "Syarat dan Ketentuan",
      metaDescription:
        "Syarat dan ketentuan penggunaan website SERBADIGITAL.ID — hak dan kewajiban pelanggan saat berbelanja.",
      title: "Syarat dan Ketentuan Penggunaan",
      intro:
        "Dengan mengakses dan menggunakan website SERBADIGITAL.ID, Anda dianggap telah membaca, memahami, dan menyetujui syarat dan ketentuan berikut.",
      sections: [
        {
          title: "Ketentuan Umum",
          list: [
            "Pengguna dianggap menyetujui syarat dan ketentuan ini saat menggunakan website.",
            "Informasi produk ditampilkan seakurat mungkin. Namun, kami berhak melakukan koreksi apabila terdapat kesalahan penulisan atau ketidaksesuaian data.",
            "Harga produk dapat berubah sewaktu-waktu tanpa pemberitahuan sebelumnya.",
            "Seluruh konten website (teks, gambar, logo, dan materi lainnya) merupakan milik SERBADIGITAL.ID dan tidak boleh digunakan tanpa izin tertulis.",
          ],
        },
        {
          title: "Pesanan dan Pembayaran",
          list: [
            "Pesanan dianggap sah setelah pembayaran dikonfirmasi oleh sistem atau tim kami.",
            "Saat ini pembayaran dapat dilakukan melalui transfer bank yang tersedia pada halaman checkout.",
            "Metode pembayaran lain dapat ditambahkan di kemudian hari sesuai kebijakan toko.",
            "Pembatalan pesanan hanya dapat dilakukan sebelum pesanan diproses untuk pengiriman.",
          ],
        },
        {
          title: "Hak dan Tanggung Jawab",
          paragraphs: [
            "Pelanggan wajib memberikan informasi yang benar dan lengkap saat melakukan pemesanan. SERBADIGITAL.ID berhak menolak atau membatalkan pesanan apabila ditemukan indikasi penyalahgunaan, kecurangan, atau pelanggaran ketentuan ini.",
          ],
        },
      ],
    },
    en: {
      metaTitle: "Terms of Use",
      metaDescription:
        "SERBADIGITAL.ID terms of use — customer rights and obligations when shopping on our website.",
      title: "Terms and Conditions of Use",
      intro:
        "By accessing and using SERBADIGITAL.ID, you are deemed to have read, understood, and agreed to the following terms and conditions.",
      sections: [
        {
          title: "General Terms",
          list: [
            "Users are deemed to accept these terms and conditions when using the website.",
            "Product information is displayed as accurately as possible. We reserve the right to correct errors or discrepancies.",
            "Product prices may change at any time without prior notice.",
            "All website content (text, images, logos, and other materials) is owned by SERBADIGITAL.ID and may not be used without written permission.",
          ],
        },
        {
          title: "Orders and Payment",
          list: [
            "An order is considered valid after payment is confirmed by our system or team.",
            "Currently, payment can be made via bank transfer options available at checkout.",
            "Additional payment methods may be added in the future according to store policy.",
            "Order cancellation is only possible before the order is processed for shipment.",
          ],
        },
        {
          title: "Rights and Responsibilities",
          paragraphs: [
            "Customers must provide accurate and complete information when placing an order. SERBADIGITAL.ID reserves the right to refuse or cancel orders in cases of misuse, fraud, or violation of these terms.",
          ],
        },
      ],
    },
  },
  shipping: {
    path: "/pengiriman-retur",
    navLabel: { id: "Pengiriman & Retur", en: "Shipping & Returns" },
    id: {
      metaTitle: "Pengiriman & Retur",
      metaDescription:
        "Kebijakan pengiriman dan retur SERBADIGITAL.ID — estimasi kirim, komplain barang, bukti unboxing, dan syarat retur.",
      title: "Kebijakan Pengiriman dan Retur",
      intro:
        "Kebijakan ini menjelaskan ketentuan pengiriman pesanan, pengajuan komplain, serta prosedur retur produk di SERBADIGITAL.ID.",
      sections: [
        {
          title: "Kebijakan Pengiriman",
          list: [
            "Operasional pengiriman: Senin sampai Sabtu.",
            "Pesanan yang telah dikonfirmasi sebelum pukul 14.00 WIB akan diproses pada hari yang sama untuk layanan Instant dan Same Day.",
            "Pesanan setelah pukul 14.00 WIB diproses pada hari kerja berikutnya.",
            "Nomor resi pengiriman diberikan setelah paket diserahkan ke ekspedisi.",
            "Estimasi waktu pengiriman mengikuti ketentuan masing-masing ekspedisi.",
          ],
        },
        {
          title: "Komplain Barang Diterima",
          paragraphs: [
            "Komplain dapat diajukan maksimal 7 (tujuh) hari kalender sejak status pengiriman dinyatakan diterima.",
            "Komplain berlaku untuk kondisi berikut:",
          ],
          list: [
            "Barang rusak saat diterima",
            "Barang kurang dari pesanan",
            "Barang tidak sesuai dengan pesanan",
            "Salah kirim produk",
          ],
        },
        {
          title: "Bukti Komplain",
          paragraphs: ["Pelanggan wajib menyediakan video unboxing yang memperlihatkan:"],
          list: [
            "Kondisi paket sebelum dibuka",
            "Label pengiriman yang terbaca jelas",
            "Proses pembukaan paket tanpa jeda atau penyuntingan",
            "Kondisi produk dan kelengkapan isi paket",
          ],
          subsections: [
            {
              title: "Video Unboxing sebagai Bukti Utama",
              paragraphs: [
                "Video unboxing merupakan bukti utama untuk klaim barang rusak, barang kurang, barang tidak sesuai pesanan, atau salah kirim.",
                "SERBADIGITAL.ID berhak menolak atau membatasi klaim apabila pelanggan tidak dapat memberikan bukti yang memadai.",
              ],
            },
          ],
        },
        {
          title: "Retur karena Berubah Pikiran",
          paragraphs: [
            "SERBADIGITAL.ID menerima retur karena berubah pikiran dengan syarat berikut:",
            "Pengajuan maksimal 7 (tujuh) hari kalender sejak barang diterima.",
            "Produk retur wajib memenuhi ketentuan berikut:",
          ],
          list: [
            "Belum digunakan",
            "Tidak rusak",
            "Kelengkapan produk masih utuh",
            "Kemasan masih lengkap",
            "Kondisi produk sama seperti saat diterima",
            "Dalam kondisi layak jual kembali",
            "Tidak terdapat goresan, modifikasi, noda, atau tanda penggunaan",
          ],
          subsections: [
            {
              title: "Kelengkapan Retur",
              paragraphs: [
                "Seluruh bonus, hadiah promosi, aksesoris tambahan, kartu garansi, buku panduan, dan kelengkapan lain yang diterima pelanggan wajib dikembalikan bersama produk utama.",
                "SERBADIGITAL.ID berhak menolak permohonan retur apabila produk yang dikembalikan tidak memenuhi ketentuan retur yang berlaku.",
              ],
            },
            {
              title: "Biaya Pengiriman Retur",
              paragraphs: [
                "Biaya pengiriman retur karena berubah pikiran sepenuhnya menjadi tanggung jawab pelanggan.",
              ],
            },
            {
              title: "Pengembalian Dana",
              paragraphs: [
                "Pengembalian dana hanya diproses setelah produk diterima kembali oleh SERBADIGITAL.ID dan lolos proses pemeriksaan sesuai kebijakan retur yang berlaku.",
              ],
            },
            {
              title: "Produk yang Tidak Dapat Diretur karena Berubah Pikiran",
              paragraphs: ["Produk berikut tidak dapat diretur karena berubah pikiran:"],
              list: [
                "Produk custom",
                "Produk pre-order",
                "Produk yang dibuat sesuai permintaan khusus pelanggan",
              ],
            },
          ],
        },
      ],
    },
    en: {
      metaTitle: "Shipping & Returns",
      metaDescription:
        "SERBADIGITAL.ID shipping and returns policy — delivery times, complaints, unboxing proof, and return conditions.",
      title: "Shipping and Returns Policy",
      intro:
        "This policy explains order shipping terms, complaint procedures, and product return requirements at SERBADIGITAL.ID.",
      sections: [
        {
          title: "Shipping Policy",
          list: [
            "Shipping operations: Monday to Saturday.",
            "Orders confirmed before 2:00 PM WIB are processed the same day for Instant and Same Day services.",
            "Orders after 2:00 PM WIB are processed on the next business day.",
            "Tracking numbers are provided after the package is handed to the courier.",
            "Delivery estimates follow each courier's terms and conditions.",
          ],
        },
        {
          title: "Complaints Upon Receipt",
          paragraphs: [
            "Complaints may be submitted within 7 (seven) calendar days from the delivered status.",
            "Complaints apply to the following conditions:",
          ],
          list: [
            "Damaged items upon receipt",
            "Missing items from the order",
            "Items not matching the order",
            "Wrong item shipped",
          ],
        },
        {
          title: "Complaint Evidence",
          paragraphs: ["Customers must provide an unboxing video showing:"],
          list: [
            "Package condition before opening",
            "Clearly readable shipping label",
            "Continuous package opening without cuts or edits",
            "Product condition and completeness of contents",
          ],
          subsections: [
            {
              title: "Unboxing Video as Primary Proof",
              paragraphs: [
                "The unboxing video is the primary evidence for claims of damage, missing items, incorrect items, or wrong shipments.",
                "SERBADIGITAL.ID reserves the right to reject or limit claims if adequate proof cannot be provided.",
              ],
            },
          ],
        },
        {
          title: "Change-of-Mind Returns",
          paragraphs: [
            "SERBADIGITAL.ID accepts change-of-mind returns under the following conditions:",
            "Requests must be submitted within 7 (seven) calendar days of receipt.",
            "Returned products must meet all of the following requirements:",
          ],
          list: [
            "Not yet used",
            "Not damaged",
            "All components and accessories are intact",
            "Original packaging is complete",
            "Product condition is the same as when received",
            "In resalable condition",
            "Free from scratches, modifications, stains, or signs of use",
          ],
          subsections: [
            {
              title: "Return Completeness",
              paragraphs: [
                "All promotional gifts, bonus items, accessories, warranty cards, manuals, and other included items must be returned together with the main product.",
                "SERBADIGITAL.ID reserves the right to reject return requests if the returned product does not meet the applicable return requirements.",
              ],
            },
            {
              title: "Return Shipping Costs",
              paragraphs: [
                "Return shipping costs for change-of-mind returns are fully borne by the customer.",
              ],
            },
            {
              title: "Refunds",
              paragraphs: [
                "Refunds will only be processed after the returned product has been received by SERBADIGITAL.ID and successfully passed the return inspection process.",
              ],
            },
            {
              title: "Non-Returnable Products (Change of Mind)",
              paragraphs: ["The following products cannot be returned for change of mind:"],
              list: [
                "Custom products",
                "Pre-order products",
                "Products made to customer-specific requirements",
              ],
            },
          ],
        },
      ],
    },
  },
  warranty: {
    path: "/garansi-produk",
    navLabel: { id: "Garansi Produk", en: "Product Warranty" },
    id: {
      metaTitle: "Garansi Produk",
      metaDescription:
        "Kebijakan garansi produk SERBADIGITAL.ID — garansi penerimaan, garansi toko, dan garansi resmi merek atau distributor.",
      title: "Kebijakan Garansi Produk",
      intro:
        "Kebijakan garansi menjelaskan perlindungan yang berlaku setelah produk diterima pelanggan, termasuk garansi penerimaan, garansi toko, dan garansi resmi dari merek atau distributor.",
      sections: [
        {
          title: "Garansi Penerimaan",
          paragraphs: [
            "Garansi penerimaan berlaku selama 7 (tujuh) hari kalender sejak status pengiriman dinyatakan diterima.",
            "Garansi penerimaan berlaku untuk:",
          ],
          list: [
            "Barang rusak saat diterima",
            "Barang kurang",
            "Barang tidak sesuai pesanan",
            "Salah kirim",
          ],
          subsections: [
            {
              title: "Bukti Klaim",
              paragraphs: [
                "Video unboxing merupakan bukti utama klaim garansi penerimaan, sesuai ketentuan pada halaman Kebijakan Pengiriman dan Retur.",
              ],
            },
          ],
        },
        {
          title: "Garansi Toko",
          paragraphs: [
            "Jika produk memiliki garansi toko, masa garansi dan cakupan garansi mengikuti informasi yang ditampilkan pada halaman produk.",
            "Garansi toko tidak berlaku untuk kerusakan akibat benturan, terjatuh, terkena cairan, modifikasi produk, penggunaan yang tidak sesuai petunjuk, bencana alam, atau kerusakan yang disebabkan oleh kelalaian pengguna.",
          ],
        },
        {
          title: "Garansi Resmi",
          paragraphs: [
            "Beberapa produk memiliki garansi resmi dari merek, distributor, atau pabrikan terkait.",
            "Masa garansi, cakupan garansi, prosedur klaim, dan keputusan persetujuan klaim mengikuti ketentuan resmi dari merek, distributor, atau pabrikan yang bersangkutan.",
            "SERBADIGITAL.ID dapat membantu proses klaim garansi, namun keputusan akhir tetap berada pada pihak pemberi garansi resmi.",
            "Pelanggan disarankan menyimpan bukti pembelian selama masa garansi masih berlaku.",
          ],
        },
      ],
    },
    en: {
      metaTitle: "Product Warranty",
      metaDescription:
        "SERBADIGITAL.ID product warranty policy — receipt warranty, store warranty, and official brand or distributor warranty.",
      title: "Product Warranty Policy",
      intro:
        "This warranty policy explains protection after products are received, including receipt warranty, store warranty, and official brand or distributor warranty.",
      sections: [
        {
          title: "Acceptance Warranty",
          paragraphs: [
            "Acceptance warranty applies for 7 (seven) calendar days from the delivered status.",
            "Acceptance warranty covers:",
          ],
          list: [
            "Damaged items upon receipt",
            "Missing items",
            "Items not matching the order",
            "Wrong item shipped",
          ],
          subsections: [
            {
              title: "Claim Evidence",
              paragraphs: [
                "An unboxing video is the primary evidence for acceptance warranty claims, as stated in our Shipping and Returns Policy.",
              ],
            },
          ],
        },
        {
          title: "Store Warranty",
          paragraphs: [
            "If a product includes store warranty, the warranty period and coverage follow the information displayed on the product page.",
            "Store warranty does not cover damage caused by impact, drops, liquid exposure, product modification, misuse, natural disasters, or damage resulting from user negligence.",
          ],
        },
        {
          title: "Official Manufacturer Warranty",
          paragraphs: [
            "Some products include official warranty from the relevant brand, distributor, or manufacturer.",
            "Warranty period, coverage, claim procedures, and approval decisions follow the official terms of the relevant brand, distributor, or manufacturer.",
            "SERBADIGITAL.ID may assist with the warranty claim process, but the final decision rests with the official warranty provider.",
            "Customers are advised to keep proof of purchase for the duration of the warranty period.",
          ],
        },
      ],
    },
  },
}

export const LEGAL_NAV_ORDER: LegalPageKey[] = ["privacy", "terms", "shipping", "warranty"]

export function getLegalCopy(page: LegalPageKey, lang: "ID" | "EN" | string): LegalPageCopy {
  const def = LEGAL_PAGES[page]
  return lang === "EN" ? def.en : def.id
}
