/** Teks di slot galeri kosong — rasio toko 4:5; file JPG/PNG/WebP apa pun → WebP saat simpan (max 2MP). */
export function ProductGallerySlotEmptyHint() {
  return (
    <div className="mt-1.5 max-w-full px-0.5 text-center text-[9px] font-medium leading-snug text-slate-500 sm:text-[10px]">
      <p>
        <span className="text-slate-700">4:5</span> = tanpa crop · <span className="text-slate-700">max 2MP</span>
      </p>
      <p className="mt-0.5 text-[8px] text-slate-400 sm:text-[9px]">mis. 1200×1500 · simpan → WebP</p>
    </div>
  )
}
