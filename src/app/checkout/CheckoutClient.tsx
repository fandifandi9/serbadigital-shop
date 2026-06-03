"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useCart } from "@/context/CartContext";
import { useApp } from "@/context/AppContext";
import { pb } from "@/lib/pocketbase";
import { pbFile } from "@/lib/pbImage";
import { normalizeAddressText } from "@/lib/addressText";
import { buyerNoteFromSelectedAddress } from "@/lib/orderBuyerNote";
import { promptStorefrontSignIn } from "@/lib/authNavigation";
import { formatCurrencyId } from "@/lib/formatCurrency";
import { pocketBaseAuthorizationHeader } from "@/lib/pocketbase";
import { loadMidtransSnapScript, payWithMidtransSnap } from "@/lib/midtransSnapBrowser";
import { resolveDokuKeys, resolveMidtransKeys } from "@/lib/gatewaySettings";
import { validateCartLinesStock } from "@/lib/cartStock";
import { reserveStockForOrder, rollbackOrderAfterReserveFailure } from "@/lib/checkoutStockReserve";
import { explainDokuCheckoutFailure } from "@/lib/dokuUserMessages";
import { explainMidtransSnapFailure } from "@/lib/midtransUserMessages";
import { navigateToExternalPaymentUrl } from "@/lib/browserNavigatePayment";
import { resolveAffiliateProfileByReferralCode } from "@/lib/affiliateCommissions";
import {
  captureAffiliateRefFromUrl,
  clearStoredAffiliateRef,
  getStoredAffiliateRef,
} from "@/lib/affiliateReferral";
import { attachAffiliateToOrderViaApi } from "@/lib/attachAffiliateToOrder";
import { notifyAdminActivity } from "@/lib/adminActivity";
import {
  fetchUserAddresses,
  formatAddressPreviewDetail,
  persistCheckoutAddress,
  type UserAddressRecord,
} from "@/lib/userAddresses";
import {
  addressRecordToForm,
  buildOrderShippingFieldsFromAddressForm,
  emptyAddressForm,
  validateAddressForm,
  type UserAddressFormState,
} from "@/lib/userAddressForm";
import UserAddressFormFields from "@/components/address/UserAddressFormFields";
import { postCheckoutOrderPath, type CheckoutPayTiming } from "@/lib/postCheckoutNavigation";
import { fetchCheckoutSettings, type CheckoutSettings } from "@/lib/checkoutSettings";
import {
  SHIPPING_SERVICE_OPTIONS,
  labelForCanonicalShippingService,
  normalizeShippingServiceForLookup,
} from "@/lib/shippingServices";
import {
  findShippingRateForAddress,
  isShippingServiceAvailableForAddress,
  listAvailableShippingServicesForAddress,
} from "@/lib/shippingCityMatch";
import { ChevronDown, ChevronUp, MapPin } from "lucide-react";

/** Pesan validasi PocketBase (kolom wajib / tipe salah) — ditampilkan ke user saat create order gagal. */
function formatPocketBaseOrderError(err: unknown): string {
  if (err && typeof err === "object") {
    const e = err as {
      data?: { data?: Record<string, { message?: string } | unknown>; message?: string };
      message?: string;
    };
    const raw = e.data?.data;
    if (raw && typeof raw === "object") {
      const parts = Object.entries(raw).map(([field, info]) => {
        const msg =
          info && typeof info === "object" && info !== null && "message" in info
            ? String((info as { message?: string }).message || "")
            : "";
        return msg ? `${field}: ${msg}` : `${field}`;
      });
      if (parts.length) return parts.join("; ");
    }
    const m = e.data?.message || e.message;
    if (typeof m === "string" && m.trim()) return m.trim();
  }
  if (err instanceof Error) return err.message;
  return "Gagal membuat pesanan.";
}

type UserAddress = UserAddressRecord

type ShippingRate = {
  service: "same_day" | "reguler" | "ekonomi" | string;
  city: string;
  price_per_kg: number;
};

type CheckoutItem = {
  id: string
  product_id: string
  variant_id?: string
  name: string
  price: number
  weight: number
  quantity: number
  selected: boolean
  image?: string
  image_collection?: "products" | "product_variants"
  image_record_id?: string
}

type VoucherRecord = {
  id: string;
  code?: string;
  title?: string;
  description?: string;
  is_active?: boolean;
  is_public?: boolean;
  starts_at?: string;
  ends_at?: string;
  quota_total?: number;
  quota_used?: number;
  per_user_limit?: number;
  min_subtotal?: number;
  discount_type?: "percent" | "nominal" | string;
  discount_value?: number;
  max_discount?: number;
  benefit_scope?: "price" | "shipping" | string;
  target_scope?: "all" | "product" | string;
  target_product_ids?: string;
  created?: string;
}

type OrderNumberRecord = {
  order_number?: string;
};

const ORDER_NUMBER_PREFIX = "INV";
const ORDER_NUMBER_PAD = 6;

const getNextOrderNumber = async () => {
  const year = new Date().getFullYear();
  const start = `${year}-01-01 00:00:00`;
  const end = `${year + 1}-01-01 00:00:00`;

  const sameYearOrders = await pb.collection("orders").getFullList<OrderNumberRecord>({
    filter: `created >= "${start}" && created < "${end}"`,
    fields: "order_number",
    sort: "-created",
  });

  const maxSequence = sameYearOrders.reduce((max, order) => {
    const value = (order.order_number || "").trim();
    const regex = new RegExp(`^${ORDER_NUMBER_PREFIX}-${year}-(\\d+)$`);
    const match = value.match(regex);
    if (!match) return max;
    const parsed = Number(match[1]);
    if (!Number.isFinite(parsed)) return max;
    return Math.max(max, parsed);
  }, 0);

  const nextSequence = maxSequence + 1;
  return `${ORDER_NUMBER_PREFIX}-${year}-${String(nextSequence).padStart(ORDER_NUMBER_PAD, "0")}`;
};

const toMs = (value?: string) => {
  const raw = String(value || "").trim();
  if (!raw) return null;
  const normalized = raw.includes("T") ? raw : raw.replace(" ", "T");
  const parsed = new Date(normalized).getTime();
  return Number.isFinite(parsed) ? parsed : null;
};

const benefitScopeOfRecord = (v: VoucherRecord) =>
  String(v.benefit_scope || "price").toLowerCase() === "shipping" ? "shipping" : "price";

export default function CheckoutClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { items, removeSelected, refreshCartStock } = useCart();
  const { storefrontUser: user, ready, lang, setShowLogin } = useApp();

  useEffect(() => {
    if (!ready) return;
    if (!user) promptStorefrontSignIn({ returnTo: "/checkout", setShowLogin });
  }, [ready, user, setShowLogin]);

  useEffect(() => {
    if (!ready || !user) return;
    void refreshCartStock();
  }, [ready, user, refreshCartStock]);

  useEffect(() => {
    captureAffiliateRefFromUrl(searchParams.toString());
  }, [searchParams]);

  // ================= DATA =================
  const selectedItems = items.filter((i) => i.selected) as CheckoutItem[];

  const subtotal = selectedItems.reduce(
    (acc, i) => acc + i.price * i.quantity,
    0
  );

  const totalWeight = selectedItems.reduce(
    (acc, item) => acc + (item.weight || 0) * item.quantity,
    0
  );

  // ================= ALAMAT PENGIRIMAN (format sama Profil → Alamat Saya) =================
  const [addressForm, setAddressForm] = useState<UserAddressFormState>(() => emptyAddressForm());

  // ================= ADDRESS BOOK =================
  const [addresses, setAddresses] = useState<UserAddress[]>([])
  const [selectedAddressId, setSelectedAddressId] = useState<string | "new" | null>(null)
  /** Ringkas jika sudah ada alamat tersimpan; form dibuka saat ubah / alamat baru. */
  const [addressExpanded, setAddressExpanded] = useState(true)

  /** Isi kontak dari akun PocketBase (profil users: nama, email, hp, kota/alamat jika field ada). */
  const formDefaultsFromAuth = useCallback((): Partial<UserAddressFormState> => {
    const auth = pb.authStore.record as Record<string, unknown> | undefined
    if (!auth) return {}
    const pickStr = (v: unknown) => (v != null && String(v).trim() !== "" ? String(v).trim() : "")
    return {
      recipient_name: pickStr(auth.name),
      email: pickStr(auth.email),
      phone: pickStr(auth.phone),
      city: pickStr(auth.city ?? auth.kota),
      full_address: normalizeAddressText(pickStr(auth.address ?? auth.alamat ?? auth.full_address)),
    }
  }, [])

  useEffect(() => {
    if (!user?.id) {
      setAddresses([])
      setSelectedAddressId("new")
      return
    }

    const loadAddresses = async () => {
      try {
        const list = await fetchUserAddresses(user.id)
        setAddresses(list)

        /** Alamat utama: is_default true dulu, lalu pertama dalam daftar */
        const primary =
          list.find((x) => x.is_default === true) ?? list.find((x) => Boolean(x.is_default)) ?? list[0] ?? null

        const authFallback = formDefaultsFromAuth()

        if (primary) {
          setAddressExpanded(false)
          setSelectedAddressId(primary.id)
          setAddressForm(addressRecordToForm(primary, String(authFallback.email || user?.email || "")))
        } else {
          setAddressExpanded(true)
          setSelectedAddressId("new")
          setAddressForm((prev) => ({
            ...prev,
            ...emptyAddressForm(user?.email || ""),
            ...authFallback,
            recipient_name: authFallback.recipient_name || prev.recipient_name,
            email: authFallback.email || prev.email,
            phone: authFallback.phone || prev.phone,
            city: authFallback.city || prev.city,
            full_address: authFallback.full_address || prev.full_address,
            is_default: true,
          }))
        }
      } catch (err) {
        console.error("LOAD ADDRESSES ERROR:", err)
        setAddresses([])
        setSelectedAddressId("new")
        setAddressForm((prev) => ({ ...prev, ...formDefaultsFromAuth() }))
      }
    }

    void loadAddresses()
  }, [user?.id, formDefaultsFromAuth])

  /** Kontak pembeli tidak ditampilkan di UI — pakai nama/email dari login + kontak dari alamat terpilih; isi kosong dari akun. */
  useEffect(() => {
    if (!user?.id) return
    const auth = pb.authStore.record as Record<string, unknown> | undefined
    const phoneFromAuth =
      auth && auth.phone != null && String(auth.phone).trim() !== ""
        ? String(auth.phone).trim()
        : ""
    setAddressForm((prev) => ({
      ...prev,
      recipient_name: prev.recipient_name.trim() ? prev.recipient_name : user.name?.trim() || "",
      email: prev.email.trim() ? prev.email : user.email?.trim() || "",
      phone: prev.phone.trim() ? prev.phone : phoneFromAuth,
    }))
  }, [user?.id, user?.name, user?.email])

  /** Alamat yang dipakai sebagai “utama” di UI (tidak ada pilihan daftar lagi). */
  const primarySavedAddress = useMemo(() => {
    if (addresses.length === 0) return null
    return (
      addresses.find((x) => x.is_default === true) ?? addresses.find((x) => Boolean(x.is_default)) ?? addresses[0] ?? null
    )
  }, [addresses])

  const activeSavedAddress = useMemo(() => {
    if (!selectedAddressId || selectedAddressId === "new") return null
    return addresses.find((a) => a.id === selectedAddressId) ?? primarySavedAddress
  }, [addresses, selectedAddressId, primarySavedAddress])

  useEffect(() => {
    if (!selectedAddressId) return
    if (selectedAddressId === "new") return
    const a = addresses.find((x) => x.id === selectedAddressId)
    if (!a) return

    setAddressForm(addressRecordToForm(a, user?.email || ""))
  }, [selectedAddressId, addresses, user?.email])

  const [loading, setLoading] = useState(false);
  /** Setelah pesanan dibuat: jangan hitung ulang ongkir saat keranjang dikosongkan (hindari pesan “ongkir tidak tersedia” palsu). */
  const [checkoutLocked, setCheckoutLocked] = useState(false);
  /** Full-screen hint saat browser akan pindah ke halaman pembayaran gateway (navigasi top-level). */
  const [gatewayRedirectMessage, setGatewayRedirectMessage] = useState<string | null>(null);

  const handleAddressChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target
    if (type === "checkbox") {
      const checked = (e.target as HTMLInputElement).checked
      setAddressForm((prev) => ({ ...prev, [name]: checked }))
      return
    }
    if (name === "full_address") {
      setAddressForm((prev) => ({ ...prev, full_address: normalizeAddressText(value) }))
      return
    }
    setAddressForm((prev) => ({ ...prev, [name]: value }))
  }

  // ================= SHIPPING =================
  const [shippingRates, setShippingRates] = useState<ShippingRate[]>([]);
  const [selectedService, setSelectedService] = useState<string | null>(null);
  const [shippingCost, setShippingCost] = useState(0);
  const [shippingAvailable, setShippingAvailable] = useState<boolean | null>(null);
  const [shippingRatePerKg, setShippingRatePerKg] = useState(0);
  const [chargeWeightKg, setChargeWeightKg] = useState(0);

  useEffect(() => {
    const loadRates = async () => {
      try {
        const res = await pb
          .collection("shipping_rates")
          .getFullList<ShippingRate>({ sort: "city" });

        setShippingRates(Array.isArray(res) ? res : []);
      } catch (err) {
        console.error("LOAD SHIPPING ERROR:", err);
        setShippingRates([]);
      }
    };

    loadRates();
  }, []);

  // Hitung ongkir otomatis ketika user memilih layanan / berat berubah
  useEffect(() => {
    if (checkoutLocked) return;

    if (!selectedService) {
      setShippingCost(0);
      setShippingAvailable(null);
      setShippingRatePerKg(0);
      setChargeWeightKg(0);
      return;
    }

    if (!Array.isArray(shippingRates) || shippingRates.length === 0) {
      setShippingCost(0);
      setShippingAvailable(null);
      setShippingRatePerKg(0);
      setChargeWeightKg(0);
      return;
    }

    const weight = Number(totalWeight) || 0;

    const userCity = (addressForm.city || "").trim();

    if (!userCity) {
      setShippingCost(0);
      setShippingAvailable(null);
      setShippingRatePerKg(0);
      setChargeWeightKg(0);
      return;
    }

    if (weight <= 0) {
      setShippingCost(0);
      setShippingAvailable(false);
      setShippingRatePerKg(0);
      setChargeWeightKg(0);
      return;
    }

    const computedChargeWeightKg = Math.ceil(weight / 1000);

    const rate = findShippingRateForAddress(
      shippingRates,
      userCity,
      addressForm.province,
      String(selectedService)
    );

    const perKg = rate ? Number(rate.price_per_kg) || 0 : 0;
    const cost = rate ? computedChargeWeightKg * perKg : 0;

    setChargeWeightKg(computedChargeWeightKg);
    setShippingRatePerKg(perKg);
    setShippingCost(cost);
    setShippingAvailable(!!rate && perKg > 0);
  }, [
    selectedService,
    totalWeight,
    shippingRates,
    addressForm.city,
    addressForm.province,
    checkoutLocked,
  ]);

  // Prefill service dari URL (mis. /checkout?service=reguler atau nextday)
  useEffect(() => {
    const service = searchParams.get("service");
    if (service && !selectedService) {
      setSelectedService(normalizeShippingServiceForLookup(service));
    }
  }, [searchParams, selectedService]);

  useEffect(() => {
    const legacy = String(searchParams.get("voucher") || "").trim().toUpperCase();
    const vp = String(searchParams.get("voucher_price") || "").trim().toUpperCase();
    const vs = String(searchParams.get("voucher_shipping") || "").trim().toUpperCase();
    const next = vp || vs || legacy;
    if (!next) return;
    setVoucherInput(next);
  }, [searchParams]);

  const shipping = shippingCost;

  const checkoutCity = (addressForm.city || "").trim();
  const canCheckShippingServices =
    checkoutCity.length > 0 && totalWeight > 0 && shippingRates.length > 0;

  const shippingServicesForCity = useMemo(
    () =>
      listAvailableShippingServicesForAddress(
        shippingRates,
        checkoutCity,
        addressForm.province
      ),
    [shippingRates, checkoutCity, addressForm.province]
  );

  const alternativeShippingServices = useMemo(() => {
    if (!selectedService) return shippingServicesForCity;
    const sel = normalizeShippingServiceForLookup(String(selectedService));
    return shippingServicesForCity.filter(
      (s) => normalizeShippingServiceForLookup(s.value) !== sel
    );
  }, [shippingServicesForCity, selectedService]);

  const selectedServiceLabel = selectedService
    ? labelForCanonicalShippingService(selectedService) ?? selectedService
    : "";

  // ================= PAYMENT MODE =================
  const [paymentMode, setPaymentMode] = useState<"manual" | "gateway">("manual");
  const [checkoutSettings, setCheckoutSettings] = useState<CheckoutSettings | null>(null);
  const [paymentSettingsError, setPaymentSettingsError] = useState<string | null>(null);
  /** Bayar sekarang → langsung ke halaman pembayaran; bayar nanti → konfirmasi pesanan saja. */
  const [payTiming, setPayTiming] = useState<CheckoutPayTiming>("now");

  useEffect(() => {
    const load = async () => {
      const settings = await fetchCheckoutSettings();
      if (!settings) {
        setPaymentSettingsError(
          "Metode pembayaran belum disetting admin. Lengkapi di Admin → Pengaturan → Pembayaran (transfer atau gateway), lalu simpan.",
        );
        setCheckoutSettings(null);
        return;
      }
      setPaymentSettingsError(null);
      setCheckoutSettings(settings);
      setPaymentMode(settings.payment_mode);
    };

    void load();
  }, []);

  // ================= UNIQUE CODE =================
  const [uniqueCode, setUniqueCode] = useState(0);

  useEffect(() => {
    if (paymentMode === "manual") {
      setUniqueCode(Math.floor(100 + Math.random() * 900));
    } else {
      setUniqueCode(0);
    }
  }, [paymentMode]);

  // ================= VOUCHER =================
  const [voucherInput, setVoucherInput] = useState("");
  const [voucherApplying, setVoucherApplying] = useState(false);
  const [voucherMessage, setVoucherMessage] = useState("");
  const [appliedVouchers, setAppliedVouchers] = useState<VoucherRecord[]>([]);
  const appliedVouchersRef = useRef<VoucherRecord[]>([]);
  appliedVouchersRef.current = appliedVouchers;
  const [publicVouchers, setPublicVouchers] = useState<VoucherRecord[]>([]);
  const [publicVouchersLoading, setPublicVouchersLoading] = useState(false);
  const [catalogVouchers, setCatalogVouchers] = useState<VoucherRecord[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);

  const recommendedReadyVouchers = useMemo(() => {
    const now = Date.now();
    const available = catalogVouchers.filter((v) => {
      if (!v.is_active) return false;
      const ends = toMs(v.ends_at);
      if (ends && now > ends) return false;
      return true;
    });
    return available
      .filter((v) => {
        const starts = toMs(v.starts_at);
        if (starts && now < starts) return false;
        const minSubtotal = Math.max(0, Number(v.min_subtotal) || 0);
        if (subtotal < minSubtotal) return false;
        const targetScope = String(v.target_scope || "all").toLowerCase() === "product" ? "product" : "all";
        if (targetScope !== "product") return true;
        const allowedIds = String(v.target_product_ids || "")
          .split(/[,;\n]/)
          .map((x) => x.trim())
          .filter(Boolean);
        if (allowedIds.length === 0) return false;
        const selectedProductIds = new Set(
          selectedItems.map((it) => String(it.product_id || "").trim()).filter(Boolean)
        );
        return allowedIds.some((id) => selectedProductIds.has(id));
      })
      .sort((a, b) => Number(b.discount_value || 0) - Number(a.discount_value || 0))
      .slice(0, 10);
  }, [catalogVouchers, subtotal, selectedItems]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setCatalogLoading(true);
      try {
        const rows = await pb.collection("vouchers").getFullList<VoucherRecord>({ sort: "-created" });
        if (!cancelled) setCatalogVouchers(rows || []);
      } catch {
        if (!cancelled) setCatalogVouchers([]);
      } finally {
        if (!cancelled) setCatalogLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const getVoucherPriceBase = (voucher: VoucherRecord) => {
    const targetScope = String(voucher.target_scope || "all").toLowerCase();
    if (targetScope !== "product") return subtotal;
    const ids = String(voucher.target_product_ids || "")
      .split(/[,;\n]/)
      .map((x) => x.trim())
      .filter(Boolean);
    if (!ids.length) return 0;
    const allow = new Set(ids);
    return selectedItems.reduce((acc, item) => (allow.has(String(item.product_id || "").trim()) ? acc + item.price * item.quantity : acc), 0);
  };

  const computeVoucherDiscount = (voucher: VoucherRecord | null) => {
    if (!voucher) return 0;
    const minSubtotal = Math.max(0, Number(voucher.min_subtotal) || 0);
    if (subtotal < minSubtotal) return 0;
    const benefitScope = String(voucher.benefit_scope || "price").toLowerCase();
    const baseAmount = benefitScope === "shipping" ? shipping : getVoucherPriceBase(voucher);
    if (baseAmount <= 0) return 0;
    const type = String(voucher.discount_type || "nominal").toLowerCase();
    const value = Math.max(0, Number(voucher.discount_value) || 0);
    if (value <= 0) return 0;
    if (type === "percent") {
      const raw = Math.floor((baseAmount * value) / 100);
      const maxDiscount = Math.max(0, Number(voucher.max_discount) || 0);
      return Math.max(0, Math.min(baseAmount, maxDiscount > 0 ? Math.min(raw, maxDiscount) : raw));
    }
    return Math.max(0, Math.min(baseAmount, Math.floor(value)));
  };

  const appliedPriceVoucher = appliedVouchers.find((v) => String(v.benefit_scope || "price").toLowerCase() !== "shipping") || null;
  const appliedShippingVoucher = appliedVouchers.find((v) => String(v.benefit_scope || "").toLowerCase() === "shipping") || null;
  const priceVoucherDiscount = computeVoucherDiscount(appliedPriceVoucher);
  const shippingVoucherDiscount = computeVoucherDiscount(appliedShippingVoucher);
  const voucherDiscount = priceVoucherDiscount + shippingVoucherDiscount;
  const total = Math.max(0, subtotal - priceVoucherDiscount) + Math.max(0, shipping - shippingVoucherDiscount) + uniqueCode;
  const estimatedTotalNoShipping = Math.max(0, subtotal - priceVoucherDiscount);
  const netShippingPay = Math.max(0, shipping - shippingVoucherDiscount);

  /** Tarif dari DB bisa salah ketik (mis. Rp/kg vs digit ekstra) — bantu admin/pembeli sadar sebelum bayar. */
  const shippingLooksUnusual = useMemo(() => {
    if (!selectedService || shipping <= 0) return false
    if (shippingRatePerKg >= 50_000) return true
    const goods = Math.max(0, estimatedTotalNoShipping)
    if (goods > 0 && shipping > goods * 2) return true
    return false
  }, [selectedService, shipping, shippingRatePerKg, estimatedTotalNoShipping]);

  useEffect(() => {
    let cancelled = false;
    const loadPublicVouchers = async () => {
      setPublicVouchersLoading(true);
      try {
        const rows = await pb.collection("vouchers").getFullList<VoucherRecord>({
          filter: "is_active = true && is_public = true",
          sort: "-created",
        });
        if (!cancelled) setPublicVouchers(rows || []);
      } catch {
        if (!cancelled) setPublicVouchers([]);
      } finally {
        if (!cancelled) setPublicVouchersLoading(false);
      }
    };
    void loadPublicVouchers();
    return () => {
      cancelled = true;
    };
  }, []);

  // ================= VALIDATION =================
  const validate = () => {
    const addressErr = validateAddressForm(addressForm, lang === "EN")
    if (addressErr) return addressErr
    if (selectedItems.length === 0) return "Keranjang kosong";
    if (selectedItems.some((item) => !item.product_id)) return "Item keranjang tidak valid. Mohon tambah ulang produk."
    if (selectedItems.some((item) => (Number(item.price) || 0) <= 0)) {
      return "Ada item dengan harga 0. Hapus item itu dari keranjang lalu tambah ulang dari halaman produk."
    }
    if (totalWeight <= 0) return "Berat total produk tidak valid";
    if (!selectedService) return "Pilih pengiriman dulu";
    if (shippingAvailable === false) {
      if (alternativeShippingServices.length > 0) {
        const names = alternativeShippingServices.map((s) => s.label).join(", ");
        return selectedServiceLabel
          ? `Layanan ${selectedServiceLabel} tidak tersedia ke kota ini. Pilih: ${names}`
          : `Pilih layanan pengiriman yang tersedia: ${names}`;
      }
      return "Belum ada layanan pengiriman untuk kota ini. Ubah alamat atau hubungi toko.";
    }
    if (appliedVouchers.length > 0 && voucherDiscount <= 0) return "Voucher tidak valid untuk keranjang saat ini";
    return null;
  };

  // ================= CHECKOUT =================
  const validateStockBeforeCheckout = async (orderItems: CheckoutItem[]) => {
    await validateCartLinesStock(
      orderItems.map((item) => ({
        product_id: item.product_id,
        variant_id: item.variant_id,
        name: item.name,
        quantity: item.quantity,
      })),
      lang === "EN" ? "EN" : "ID",
    )
  }

  const applyVoucher = async (codeOverride?: string) => {
    const code = String(codeOverride || voucherInput).trim().toUpperCase();
    if (!code) {
      setVoucherMessage("Masukkan kode voucher.");
      return;
    }
    setVoucherApplying(true);
    setVoucherMessage("");
    try {
      const rows = await pb.collection("vouchers").getFullList<VoucherRecord>({
        filter: `code = "${code}" && is_active = true`,
        sort: "-created",
      });
      const v = rows?.[0];
      if (!v) {
        setVoucherMessage("Kode voucher tidak ditemukan / tidak aktif.");
        return;
      }

      const now = Date.now();
      const startsAt = v.starts_at ? new Date(v.starts_at).getTime() : 0;
      const endsAt = v.ends_at ? new Date(v.ends_at).getTime() : Number.POSITIVE_INFINITY;
      if (Number.isFinite(startsAt) && now < startsAt) {
        setVoucherMessage("Voucher belum berlaku.");
        return;
      }
      if (Number.isFinite(endsAt) && now > endsAt) {
        setVoucherMessage("Voucher sudah berakhir.");
        return;
      }

      const quotaTotal = Math.max(0, Number(v.quota_total) || 0);
      const quotaUsed = Math.max(0, Number(v.quota_used) || 0);
      if (quotaTotal > 0 && quotaUsed >= quotaTotal) {
        setVoucherMessage("Kuota voucher sudah habis.");
        return;
      }

      const minSubtotal = Math.max(0, Number(v.min_subtotal) || 0);
      if (subtotal < minSubtotal) {
        setVoucherMessage(`Minimal belanja untuk voucher ini Rp ${minSubtotal.toLocaleString("id-ID")}.`);
        return;
      }

      try {
        const valHeaders: Record<string, string> = { "Content-Type": "application/json" }
        const valAuth = pocketBaseAuthorizationHeader()
        if (valAuth) valHeaders.Authorization = valAuth
        const valRes = await fetch("/api/vouchers/validate", {
          method: "POST",
          headers: valHeaders,
          body: JSON.stringify({ code }),
        })
        const valData = (await valRes.json().catch(() => ({}))) as { valid?: boolean; reason?: string }
        if (valRes.ok && valData.valid === false) {
          setVoucherMessage(valData.reason || "Voucher tidak valid.");
          return;
        }
      } catch {
        // Non-blocking: if server validation fails, continue with client checks
      }

      const benefitScope = String(v.benefit_scope || "price").toLowerCase() === "shipping" ? "shipping" : "price";
      const targetScope = String(v.target_scope || "all").toLowerCase() === "product" ? "product" : "all";
      const normalizedVoucher: VoucherRecord = { ...v, benefit_scope: benefitScope, target_scope: targetScope };

      if (targetScope === "product") {
        const ids = String(v.target_product_ids || "")
          .split(/[,;\n]/)
          .map((x) => x.trim())
          .filter(Boolean);
        if (!ids.length) {
          setVoucherMessage("Voucher produk belum memiliki target produk.");
          return;
        }
        const selectedProductIdSet = new Set(selectedItems.map((item) => String(item.product_id || "").trim()).filter(Boolean));
        const match = ids.some((id) => selectedProductIdSet.has(id));
        if (!match) {
          setVoucherMessage("Voucher produk tidak cocok dengan item keranjang.");
          return;
        }
      }

      const prevApplied = appliedVouchersRef.current;
      const existingPriceVoucher = prevApplied.find((row) => String(row.benefit_scope || "price").toLowerCase() !== "shipping");
      const existingShippingVoucher = prevApplied.find((row) => String(row.benefit_scope || "").toLowerCase() === "shipping");
      if (benefitScope === "shipping" && existingShippingVoucher && existingShippingVoucher.code !== normalizedVoucher.code) {
        setVoucherMessage("Voucher ongkir sudah terpasang. Hapus dulu voucher ongkir sebelumnya.");
        return;
      }
      if (benefitScope === "price" && existingPriceVoucher && existingPriceVoucher.code !== normalizedVoucher.code) {
        setVoucherMessage("Voucher subsidi harga tidak bisa digabung. Sisakan satu voucher harga saja.");
        return;
      }

      const discount = computeVoucherDiscount(normalizedVoucher);
      if (discount <= 0) {
        setVoucherMessage("Voucher tidak memberikan diskon untuk keranjang saat ini.");
        return;
      }

      setAppliedVouchers((prev) => {
        const withoutSameScope = prev.filter((row) => {
          const rowScope = String(row.benefit_scope || "price").toLowerCase() === "shipping" ? "shipping" : "price";
          return rowScope !== benefitScope;
        });
        const withoutSameCode = withoutSameScope.filter((row) => row.code !== normalizedVoucher.code);
        const next = [...withoutSameCode, normalizedVoucher];
        appliedVouchersRef.current = next;
        return next;
      });
      setVoucherInput(code);
      setVoucherMessage(
        `Voucher ${code} dipakai (${benefitScope === "shipping" ? "subsidi ongkir" : "subsidi harga"}). Diskon Rp ${discount.toLocaleString("id-ID")}.`
      );
    } catch (err) {
      console.error("APPLY VOUCHER ERROR:", err);
      setVoucherMessage("Gagal memproses voucher.");
    } finally {
      setVoucherApplying(false);
    }
  };

  useEffect(() => {
    const legacy = String(searchParams.get("voucher") || "").trim().toUpperCase();
    const vp = String(searchParams.get("voucher_price") || "").trim().toUpperCase();
    const vs = String(searchParams.get("voucher_shipping") || "").trim().toUpperCase();

    if (!legacy && !vp && !vs) return;

    let cancelled = false;
    const run = async () => {
      const hasCode = (c: string) => appliedVouchersRef.current.some((v) => String(v.code || "").toUpperCase() === c);

      if (legacy && !vp && !vs) {
        if (hasCode(legacy)) return;
        if (!cancelled) await applyVoucher(legacy);
        return;
      }
      if (vp && !hasCode(vp) && !cancelled) await applyVoucher(vp);
      await new Promise((r) => setTimeout(r, 120));
      if (cancelled) return;
      if (vs && !hasCode(vs)) await applyVoucher(vs);
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  const submittingRef = useRef(false);

  const handleCheckout = async () => {
    if (!pb.authStore.model) {
      alert("User belum login");
      return;
    }

    if (loading || submittingRef.current) return;
    submittingRef.current = true;

    const error = validate();
    if (error) return alert(error);

    setLoading(true);

    try {
      let settings = checkoutSettings;
      if (!settings) {
        settings = await fetchCheckoutSettings();
      }
      if (!settings) {
        alert(
          paymentSettingsError ||
            "Metode pembayaran belum disetting admin. Lengkapi di Admin → Pengaturan → Pembayaran.",
        );
        return;
      }

      const syncedItems = await refreshCartStock();
      const itemsToValidate = syncedItems.filter((i) => i.selected) as CheckoutItem[];
      if (itemsToValidate.length === 0) {
        alert(lang === "EN" ? "Cart is empty." : "Keranjang kosong.");
        return;
      }
      const orderNumber = await getNextOrderNumber();
      await validateStockBeforeCheckout(itemsToValidate);
      const checkoutSubtotal = itemsToValidate.reduce((acc, i) => acc + i.price * i.quantity, 0);
      const checkoutWeight = itemsToValidate.reduce(
        (acc, item) => acc + (item.weight || 0) * item.quantity,
        0,
      );
      const finalPriceVoucherDiscount = computeVoucherDiscount(appliedPriceVoucher);
      const finalShippingVoucherDiscount = computeVoucherDiscount(appliedShippingVoucher);
      const finalVoucherDiscount = finalPriceVoucherDiscount + finalShippingVoucherDiscount;
      /** Satu ID untuk kolom relasi `voucher_id` di PocketBase (multi-voucher tetap di voucher_codes). */
      const primaryVoucherId = String(appliedVouchers[0]?.id || "").trim();
      const appliedVoucherCodes = appliedVouchers.map((v) => v.code || "").filter(Boolean).join(",");
      const appliedVoucherTitles = appliedVouchers.map((v) => v.title || "").filter(Boolean).join(" + ");
      const appliedVoucherTypes = appliedVouchers
        .map((v) => `${String(v.benefit_scope || "price").toLowerCase()}:${String(v.discount_type || "nominal").toLowerCase()}`)
        .join(",");

      const userId = String(pb.authStore.model.id)
      let resolvedAddressId = selectedAddressId
      let addressBook = addresses

      const persisted = await persistCheckoutAddress({
        userId,
        form: addressForm,
        addresses,
        selectedAddressId,
      })
      resolvedAddressId = persisted.addressId
      addressBook = persisted.addresses
      setAddresses(persisted.addresses)
      setSelectedAddressId(persisted.addressId)
      if (selectedAddressId !== "new") {
        setAddressExpanded(false)
      }

      const shippingContact = buildOrderShippingFieldsFromAddressForm(addressForm)
      const checkoutBuyerNote =
        shippingContact.buyer_note ||
        buyerNoteFromSelectedAddress(addressBook, resolvedAddressId)

      const storedRef = getStoredAffiliateRef();
      const affiliateAttach = storedRef
        ? await resolveAffiliateProfileByReferralCode(pb, storedRef, pb.authStore.model?.id)
        : null;
      const affiliateFields: Record<string, unknown> = affiliateAttach
        ? {
            affiliate_profile: affiliateAttach.profileId,
            affiliate_referral_code: affiliateAttach.code,
          }
        : {};

      const finalizeAffiliateAttribution = () => {
        if (affiliateAttach) clearStoredAffiliateRef();
      };

      const ensureAffiliateOnOrder = async (order: { id: string }) => {
        if (!storedRef?.trim() || !order?.id) return order
        const attached = await attachAffiliateToOrderViaApi(order.id, storedRef)
        if (!attached && affiliateAttach) {
          try {
            return await pb.collection("orders").update(order.id, {
              affiliate_profile: affiliateAttach.profileId,
              affiliate_referral_code: affiliateAttach.code,
            })
          } catch {
            console.warn("orders.update (affiliate fallback) gagal untuk", order.id)
          }
        }
        return order
      }

      const createOrderWithVoucherFallback = async (payload: Record<string, unknown>) => {
        const stripVoucherFields = (p: Record<string, unknown>) => {
          delete p.voucher_id
          delete p.voucher_code
          delete p.voucher_title
          delete p.voucher_discount
          delete p.voucher_type
          delete p.voucher_codes
          delete p.voucher_product_discount
          delete p.voucher_shipping_discount
          delete p.payment_gateway_client_id
        }

        try {
          const created = await pb.collection("orders").create(payload)
          return await ensureAffiliateOnOrder(created)
        } catch (firstErr) {
          console.warn("orders.create (with vouchers):", firstErr)
          const fallbackPayload = { ...payload } as Record<string, unknown>
          stripVoucherFields(fallbackPayload)
          delete fallbackPayload.province
          delete fallbackPayload.postal_code
          try {
            const created = await pb.collection("orders").create(fallbackPayload)
            return await ensureAffiliateOnOrder(created)
          } catch (secondErr) {
            console.warn("orders.create (fallback 2):", secondErr)
            const withoutAffiliate = { ...fallbackPayload } as Record<string, unknown>
            delete withoutAffiliate.affiliate_profile
            delete withoutAffiliate.affiliate_referral_code
            try {
              const order = await pb.collection("orders").create(withoutAffiliate)
              return await ensureAffiliateOnOrder(order)
            } catch (thirdErr) {
              console.warn("orders.create (fallback 3):", thirdErr)
              const minimalPayload = { ...withoutAffiliate } as Record<string, unknown>
              delete minimalPayload.buyer_note
              delete minimalPayload.province
              delete minimalPayload.postal_code
              try {
                const order = await pb.collection("orders").create(minimalPayload)
                return await ensureAffiliateOnOrder(order)
              } catch (fourthErr) {
                console.error("orders.create (fallback):", fourthErr)
                throw new Error(formatPocketBaseOrderError(fourthErr))
              }
            }
          }
        }
      }

      const reserveLines = itemsToValidate.map((item) => ({
        product_id: item.product_id,
        variant_id: item.variant_id,
        quantity: item.quantity,
        name: item.name,
      }));

      const incrementVoucherQuotas = async (orderId: string) => {
        const ids = appliedVouchers.map((v) => v.id).filter(Boolean)
        if (ids.length === 0) return
        try {
          const headers: Record<string, string> = { "Content-Type": "application/json" }
          const auth = pocketBaseAuthorizationHeader()
          if (auth) headers.Authorization = auth
          await fetch("/api/vouchers/increment-quota", {
            method: "POST",
            headers,
            body: JSON.stringify({ voucher_ids: ids, order_id: orderId }),
          })
        } catch (err) {
          console.warn("Gagal increment quota voucher:", err)
        }
      }

      const createAndReserveOrder = async (payload: Record<string, unknown>) => {
        const order = await createOrderWithVoucherFallback(payload);
        try {
          await reserveStockForOrder(order.id, reserveLines);
        } catch (reserveErr) {
          await rollbackOrderAfterReserveFailure(order.id);
          throw reserveErr;
        }
        await incrementVoucherQuotas(order.id);
        return order;
      };

      // ================= MANUAL =================
      if (settings.payment_mode === "manual") {
        const order = await createAndReserveOrder({
          order_number: orderNumber,
          
          user_id: pb.authStore.model?.id,
          ...affiliateFields,

          ...shippingContact,
          ...(checkoutBuyerNote ? { buyer_note: checkoutBuyerNote } : {}),

          items: JSON.stringify(itemsToValidate),

          subtotal: checkoutSubtotal,
          ...(primaryVoucherId ? { voucher_id: primaryVoucherId } : {}),
          voucher_code: appliedVoucherCodes,
          voucher_title: appliedVoucherTitles,
          voucher_type: appliedVoucherTypes,
          voucher_discount: finalVoucherDiscount,
          voucher_codes: appliedVoucherCodes,
          voucher_product_discount: finalPriceVoucherDiscount,
          voucher_shipping_discount: finalShippingVoucherDiscount,
          shipping_cost: shipping,

          service: selectedService,
          total_weight: checkoutWeight,
          charge_weight: chargeWeightKg,

          unique_code: uniqueCode,
          total:
            Math.max(0, checkoutSubtotal - finalPriceVoucherDiscount) +
            Math.max(0, shipping - finalShippingVoucherDiscount) +
            uniqueCode,
          grand_total:
            Math.max(0, checkoutSubtotal - finalPriceVoucherDiscount) +
            Math.max(0, shipping - finalShippingVoucherDiscount) +
            uniqueCode,

          bank_name: settings.bank_name,
          account_number: settings.account_number,
          account_holder: settings.account_holder,

          payment_method: "manual",
          payment_mode: "manual",
          payment_status: "pending",
          status: "pending",
          stock_applied: false,
        });

        void notifyAdminActivity({
          type: "order_created",
          title: "Pesanan baru",
          message: `${orderNumber} — ${shippingContact.name} (${shippingContact.phone})`,
          link: "/admin/orders",
          ref_id: order.id,
        });

        // Send order confirmation email
        void fetch("/api/email/send-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: order.id, action: "order-confirmation" }),
        }).catch(() => {});

        setCheckoutLocked(true);
        removeSelected();
        finalizeAffiliateAttribution();

        router.push(postCheckoutOrderPath(order.id, payTiming));
        return;
      }

      // ================= GATEWAY (Midtrans Snap atau DOKU Checkout — admin pilih provider di pengaturan) =================
      if (settings.payment_mode === "gateway") {
        try {
          await pb.collection("users").authRefresh();
        } catch {
          alert("Sesi login habis. Silakan login ulang, lalu buat pesanan lagi.");
          return;
        }

        const provider = String(settings.gateway_provider || "midtrans").toLowerCase();
        const gw = settings as Record<string, unknown>;

        const paymentGatewayClientId =
          provider === "midtrans"
            ? resolveMidtransKeys(gw).clientKey
            : provider === "doku"
              ? resolveDokuKeys(gw).clientId
              : "";

        const gatewayOrderPayload: Record<string, unknown> = {
          order_number: orderNumber,
          user_id: pb.authStore.model?.id,
          ...affiliateFields,

          ...shippingContact,
          ...(checkoutBuyerNote ? { buyer_note: checkoutBuyerNote } : {}),

          items: JSON.stringify(itemsToValidate),

          subtotal: checkoutSubtotal,
          ...(primaryVoucherId ? { voucher_id: primaryVoucherId } : {}),
          voucher_code: appliedVoucherCodes,
          voucher_title: appliedVoucherTitles,
          voucher_type: appliedVoucherTypes,
          voucher_discount: finalVoucherDiscount,
          voucher_codes: appliedVoucherCodes,
          voucher_product_discount: finalPriceVoucherDiscount,
          voucher_shipping_discount: finalShippingVoucherDiscount,
          shipping_cost: shipping,
          service: selectedService,
          total_weight: checkoutWeight,
          charge_weight: chargeWeightKg,

          unique_code: 0,
          bank_name: String(settings.bank_name ?? ""),
          account_number: String(settings.account_number ?? ""),
          account_holder: String(settings.account_holder ?? ""),

          total:
            Math.max(0, checkoutSubtotal - finalPriceVoucherDiscount) +
            Math.max(0, shipping - finalShippingVoucherDiscount),
          grand_total:
            Math.max(0, checkoutSubtotal - finalPriceVoucherDiscount) +
            Math.max(0, shipping - finalShippingVoucherDiscount),

          /** PB `payment_method` select: hanya manual | transfer — gateway memakai transfer + payment_mode. */
          payment_method: "transfer",
          payment_mode: "gateway",
          /** Snapshot gateway saat checkout — tidak ikut berubah saat admin ganti provider/kunci toko. */
          payment_gateway: provider,
          ...(paymentGatewayClientId
            ? { payment_gateway_client_id: paymentGatewayClientId }
            : {}),
          payment_status: "pending",
          status: "pending",
          stock_applied: false,
        };

        if (provider === "midtrans") {
          const mt = resolveMidtransKeys(gw);
          if (!mt.serverKey || !mt.clientKey) {
            alert("Pengaturan pembayaran gateway belum lengkap. Hubungi toko.");
            return;
          }

          const order = await createAndReserveOrder(gatewayOrderPayload);

          void notifyAdminActivity({
            type: "order_created",
            title: "Pesanan baru (gateway)",
            message: `${orderNumber} — ${shippingContact.name}`,
            link: "/admin/orders",
            ref_id: order.id,
          });

          void fetch("/api/email/send-order", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId: order.id, action: "order-confirmation" }),
          }).catch(() => {});

          setCheckoutLocked(true);
          removeSelected();
          finalizeAffiliateAttribution();

          if (payTiming === "later") {
            router.push(postCheckoutOrderPath(order.id, "later"));
            return;
          }

          const auth = pocketBaseAuthorizationHeader();
          const snapRes = await fetch("/api/payment/midtrans/snap-token", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(auth ? { Authorization: auth } : {}),
            },
            body: JSON.stringify({ orderId: order.id }),
          });
          const snapJson = (await snapRes.json().catch(() => ({}))) as {
            error?: string;
            token?: string;
            clientKey?: string;
            snapJsUrl?: string;
          };

          if (!snapRes.ok || !snapJson.token || !snapJson.clientKey || !snapJson.snapJsUrl) {
            const hint401 =
              snapRes.status === 401
                ? "\n\nLogin tidak dikenali server (token). Coba logout → login lagi, atau pastikan NEXT_PUBLIC_POCKETBASE_URL di hosting sama dengan URL PocketBase yang dipakai login."
                : "";
            alert(`${explainMidtransSnapFailure(snapJson.error)}${hint401}`);
            router.push(`/orders/${order.id}?bayar=1`);
            return;
          }

          setLoading(false);
          setGatewayRedirectMessage("Membuka jendela pembayaran gateway…");
          try {
            await loadMidtransSnapScript(snapJson.clientKey, snapJson.snapJsUrl);
            await payWithMidtransSnap(snapJson.token);
          } catch (e) {
            console.error("MIDTRANS SNAP ERROR:", e);
            alert(e instanceof Error ? e.message : "Pembayaran dibatalkan atau gagal dimuat.");
          } finally {
            setGatewayRedirectMessage(null);
          }
          router.push(postCheckoutOrderPath(order.id, "now"));
          return;
        }

        if (provider === "doku") {
          const dk = resolveDokuKeys(gw);
          if (!dk.secretKey || !dk.clientId) {
            alert("Pengaturan pembayaran gateway belum lengkap. Hubungi toko.");
            return;
          }

          const order = await createAndReserveOrder(gatewayOrderPayload);

          void notifyAdminActivity({
            type: "order_created",
            title: "Pesanan baru (gateway)",
            message: `${orderNumber} — ${shippingContact.name}`,
            link: "/admin/orders",
            ref_id: order.id,
          });

          void fetch("/api/email/send-order", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId: order.id, action: "order-confirmation" }),
          }).catch(() => {});

          setCheckoutLocked(true);
          removeSelected();
          finalizeAffiliateAttribution();

          if (payTiming === "later") {
            router.push(postCheckoutOrderPath(order.id, "later"));
            return;
          }

          const auth = pocketBaseAuthorizationHeader();
          const dokuRes = await fetch("/api/payment/doku/checkout-url", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(auth ? { Authorization: auth } : {}),
            },
            body: JSON.stringify({ orderId: order.id }),
          });
          const dokuJson = (await dokuRes.json().catch(() => ({}))) as {
            error?: string;
            paymentUrl?: string;
          };

          if (!dokuRes.ok || !dokuJson.paymentUrl) {
            const hint401 =
              dokuRes.status === 401
                ? "\n\nLogin tidak dikenali server. Logout → login lagi, atau samakan NEXT_PUBLIC_POCKETBASE_URL dengan tempat Anda login."
                : "";
            alert(`${explainDokuCheckoutFailure(dokuJson.error, dokuRes.status)}${hint401}`);
            router.push(`/orders/${order.id}?bayar=1`);
            return;
          }

          setLoading(false);
          setGatewayRedirectMessage("Mengalihkan ke halaman pembayaran gateway…");
          const payUrl = String(dokuJson.paymentUrl || "").trim();
          requestAnimationFrame(() => {
            navigateToExternalPaymentUrl(payUrl);
          });
          return;
        }

        alert(
          "Pembayaran gateway belum tersedia untuk checkout ini. Gunakan transfer manual atau hubungi toko."
        );
        return;
      }

    } catch (err) {
      console.error("CHECKOUT ERROR:", err);
      alert(err instanceof Error ? err.message : "Gagal checkout");
    } finally {
      setLoading(false);
      submittingRef.current = false;
    }
  };

  const showShippingUnavailable =
    shippingAvailable === false && !loading && !checkoutLocked && !gatewayRedirectMessage;

  // ================= UI =================
  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-100/90 text-sm text-gray-500">
        {lang === "EN" ? "Loading checkout…" : "Memuat checkout…"}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-zinc-100/90 px-4 text-center">
        <p className="text-sm text-gray-600">
          {lang === "EN" ? "Sign in to complete your order." : "Masuk untuk menyelesaikan pesanan."}
        </p>
        <button
          type="button"
          onClick={() => promptStorefrontSignIn({ returnTo: "/checkout", setShowLogin })}
          className="rounded-xl bg-gray-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-black"
        >
          {lang === "EN" ? "Sign in" : "Masuk"}
        </button>
      </div>
    );
  }

  const inputClass =
    "w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 outline-none transition focus:border-gray-900 focus:ring-2 focus:ring-gray-900/10";
  const sectionTitleClass = "text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-500";
  const hasSavedAddress =
    Boolean(pb.authStore.model?.id) && addresses.length > 0 && selectedAddressId !== "new"
  const showAddressPreview = hasSavedAddress && activeSavedAddress && !addressExpanded
  const showManualAddress =
    !pb.authStore.model?.id ||
    addresses.length === 0 ||
    selectedAddressId === "new" ||
    addressExpanded

  const storedAffiliateRef = getStoredAffiliateRef();

  return (
    <div className="min-h-screen bg-zinc-100/90 px-4 pb-32 pt-8 sm:px-6 sm:pb-28">
      {storedAffiliateRef ? (
        <div className="mx-auto mb-4 max-w-[min(104rem,calc(100vw-1.5rem))] rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {lang === "EN"
            ? `This order is linked to affiliate referral code ${storedAffiliateRef}. Commission applies after payment is confirmed.`
            : `Pesanan ini terhubung ke kode referral affiliate ${storedAffiliateRef}. Komisi dicatat setelah pembayaran dikonfirmasi.`}
        </div>
      ) : null}
      {gatewayRedirectMessage ? (
        <div className="fixed inset-0 z-[200] flex flex-col items-center justify-center gap-3 bg-black/45 px-6 backdrop-blur-sm">
          <div className="max-w-sm rounded-2xl bg-white px-6 py-5 text-center shadow-xl">
            <p className="text-sm font-semibold text-gray-900">{gatewayRedirectMessage}</p>
            <p className="mt-2 text-xs text-gray-500">Jika tab tidak berpindah dalam beberapa detik, cek popup blocker atau coba lagi.</p>
          </div>
        </div>
      ) : null}
      {/* Kolom produk lebar tetap ±22rem; sisanya untuk checkout (utama & selebar mungkin) */}
      <div className="mx-auto grid w-full max-w-[min(104rem,calc(100vw-1.5rem))] gap-8 lg:grid-cols-[minmax(260px,22rem)_minmax(0,1fr)] lg:gap-10 xl:gap-14 lg:items-start">

        {/* LEFT — ringkasan barang */}
        <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-gray-900">Produk dipilih</h2>
          <p className="mt-0.5 text-xs text-gray-500">{selectedItems.length} item</p>

          {selectedItems.length === 0 ? (
            <p className="mt-6 text-sm text-gray-400">Tidak ada produk</p>
          ) : (
            <ul className="mt-5 divide-y divide-gray-100">
              {selectedItems.map((item) => {
                const imageUrl = !item.image
                  ? "/placeholder.png"
                  : item.image.startsWith("http")
                    ? item.image
                    : pbFile(
                        item.image_collection === "product_variants" ? "product_variants" : "products",
                        item.image_record_id || (item.image_collection === "product_variants" ? item.variant_id || item.id : item.product_id || item.id),
                        item.image
                      );

                return (
                  <li key={item.id} className="flex gap-4 py-4 first:pt-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imageUrl}
                      alt={item.name}
                      className="h-16 w-16 shrink-0 rounded-xl object-cover ring-1 ring-gray-100"
                    />

                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold leading-snug text-gray-900">{item.name}</h3>
                      <p className="mt-1 text-xs text-gray-500">Qty {item.quantity}</p>
                      <p className="mt-2 text-sm font-bold text-gray-900">
                        Rp {(item.price * item.quantity).toLocaleString("id-ID")}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* RIGHT — form & pembayaran */}
        <div className="space-y-6 lg:sticky lg:top-6">
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-gray-900">Checkout</h2>
            <p className="mt-0.5 text-xs text-gray-500">
              Pengiriman memakai alamat utama profil Anda. Kontak mengikuti data akun & penerima di alamat.
            </p>

            <div className="mt-6 space-y-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className={sectionTitleClass}>Alamat pengiriman</p>
                  {hasSavedAddress ? (
                    <Link
                      href="/profile/addresses"
                      className="text-[11px] font-semibold text-gray-600 underline hover:text-gray-900"
                    >
                      Kelola alamat
                    </Link>
                  ) : null}
                </div>

                {showAddressPreview && activeSavedAddress ? (
                  <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-emerald-700 ring-1 ring-emerald-200">
                        <MapPin className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-gray-900">
                            {activeSavedAddress.label || "Alamat pengiriman"}
                          </span>
                          {activeSavedAddress.is_default ? (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                              Utama
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-1.5 space-y-0.5 text-sm text-gray-700">
                          {formatAddressPreviewDetail(activeSavedAddress).map((line) => (
                            <p key={line} className="line-clamp-2">
                              {line}
                            </p>
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAddressExpanded(true)}
                        className="shrink-0 rounded-lg p-1.5 text-gray-500 hover:bg-white hover:text-gray-900"
                        aria-label="Tampilkan detail alamat"
                      >
                        <ChevronDown className="h-5 w-5" />
                      </button>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-3 text-sm">
                      <button
                        type="button"
                        onClick={() => setAddressExpanded(true)}
                        className="font-semibold text-gray-900 underline underline-offset-2"
                      >
                        Ubah alamat
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedAddressId("new")
                          setAddressExpanded(true)
                          setAddressForm((prev) => ({
                            ...emptyAddressForm(prev.email || user?.email || ""),
                            recipient_name: prev.recipient_name,
                            phone: prev.phone,
                            email: prev.email,
                          }))
                        }}
                        className="font-semibold text-gray-600 underline underline-offset-2 hover:text-gray-900"
                      >
                        Kirim ke alamat lain
                      </button>
                    </div>
                  </div>
                ) : null}

                {showManualAddress ? (
                  <div className={`space-y-3 ${showAddressPreview ? "mt-4" : "mt-3"}`}>
                    {hasSavedAddress && addressExpanded ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (primarySavedAddress) {
                            setSelectedAddressId(primarySavedAddress.id)
                            setAddressExpanded(false)
                          }
                        }}
                        className="flex items-center gap-1 text-xs font-semibold text-gray-600 hover:text-gray-900"
                      >
                        <ChevronUp className="h-4 w-4" />
                        Ringkas tampilan alamat
                      </button>
                    ) : null}
                    <p className="text-xs text-gray-600">
                      {addresses.length === 0
                        ? "Belum ada alamat tersimpan. Isi di bawah — otomatis disimpan ke Profil → Alamat Saya."
                        : selectedAddressId === "new"
                          ? "Alamat baru akan disimpan ke Profil → Alamat Saya setelah pesanan dibuat."
                          : "Perbarui detail pengiriman untuk pesanan ini."}
                    </p>
                    <UserAddressFormFields
                      form={addressForm}
                      onChange={handleAddressChange}
                      inputClass={inputClass}
                      showDefaultCheckbox={addresses.length === 0 || selectedAddressId === "new"}
                      en={lang === "EN"}
                    />
                    {primarySavedAddress && selectedAddressId === "new" ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedAddressId(primarySavedAddress.id)
                          setAddressExpanded(false)
                        }}
                        className="text-sm font-semibold text-gray-600 underline underline-offset-2 hover:text-gray-900"
                      >
                        Batal — pakai alamat utama
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div>
                <p className={sectionTitleClass}>Layanan pengiriman</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {SHIPPING_SERVICE_OPTIONS.map((opt) => {
                    const serviceAvailable =
                      !canCheckShippingServices ||
                      isShippingServiceAvailableForAddress(
                        shippingRates,
                        checkoutCity,
                        addressForm.province,
                        opt.value
                      );
                    const isSelected = selectedService === opt.value;
                    return (
                      <label
                        key={opt.value}
                        title={
                          serviceAvailable
                            ? undefined
                            : "Layanan ini belum tersedia untuk kota alamat Anda"
                        }
                        className={`flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border px-2 py-2.5 text-center text-xs font-medium transition sm:text-sm ${
                          isSelected
                            ? serviceAvailable
                              ? "border-gray-900 bg-gray-900 text-white"
                              : "border-red-600 bg-red-50 text-red-900"
                            : serviceAvailable
                              ? "border-gray-200 text-gray-800 hover:border-gray-400"
                              : "border-gray-200 bg-gray-50 text-gray-400"
                        }`}
                      >
                        <input
                          type="radio"
                          name="shipping"
                          className="sr-only"
                          checked={isSelected}
                          onChange={() => setSelectedService(opt.value)}
                        />
                        <span>{opt.label}</span>
                        {canCheckShippingServices && !serviceAvailable ? (
                          <span
                            className={`text-[9px] font-normal leading-tight ${
                              isSelected ? "text-red-700" : "text-gray-400"
                            }`}
                          >
                            Tidak tersedia
                          </span>
                        ) : null}
                      </label>
                    );
                  })}
                </div>
                {canCheckShippingServices && shippingServicesForCity.length > 0 ? (
                  <p className="mt-2 text-[11px] leading-snug text-gray-500">
                    Tersedia ke{" "}
                    <span className="font-medium text-gray-700">{checkoutCity}</span>:{" "}
                    {shippingServicesForCity
                      .map((s) => `${s.label} (Rp ${s.pricePerKg.toLocaleString("id-ID")}/kg)`)
                      .join(" · ")}
                  </p>
                ) : canCheckShippingServices && shippingServicesForCity.length === 0 ? (
                  <p className="mt-2 text-[11px] leading-snug text-red-600">
                    Belum ada layanan pengiriman untuk kota ini. Periksa kota/provinsi atau hubungi
                    toko.
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <div>
              <p className={sectionTitleClass}>Voucher</p>
              <div className="mt-3 flex gap-2">
                <input
                  value={voucherInput}
                  onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                  placeholder="Kode voucher"
                  className={`${inputClass} flex-1`}
                />
                <button
                  type="button"
                  onClick={() => void applyVoucher()}
                  disabled={voucherApplying}
                  className="shrink-0 rounded-xl border border-gray-900 bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-gray-800 disabled:opacity-60"
                >
                  {voucherApplying ? "…" : "Pakai"}
                </button>
              </div>

              <div className="mt-3 max-h-28 overflow-y-auto rounded-xl border border-gray-100 bg-gray-50/80 p-2.5">
                <p className="text-xs font-semibold text-gray-800">Siap dipakai</p>
                <p className="mt-0.5 text-[10px] text-gray-500">Klik baris untuk mengisi kode, lalu Pakai.</p>
                  {catalogLoading ? (
                    <p className="mt-2 text-xs text-gray-500">Memuat...</p>
                  ) : recommendedReadyVouchers.length === 0 ? (
                    <p className="mt-2 text-xs text-gray-500">Belum ada voucher yang memenuhi syarat untuk item ini.</p>
                  ) : (
                    <div className="mt-2 space-y-1.5">
                      {recommendedReadyVouchers.map((v) => {
                        const code = String(v.code || "").trim().toUpperCase();
                        const scope = benefitScopeOfRecord(v);
                        const discountLabel =
                          String(v.discount_type || "nominal").toLowerCase() === "percent"
                            ? `${Math.max(0, Number(v.discount_value) || 0)}%`
                            : `Rp ${Math.max(0, Number(v.discount_value) || 0).toLocaleString("id-ID")}`;
                        const appliedHere =
                          scope === "shipping"
                            ? String(appliedShippingVoucher?.code || "").toUpperCase() === code
                            : String(appliedPriceVoucher?.code || "").toUpperCase() === code;
                        return (
                          <div
                            key={v.id}
                            className={`flex items-center justify-between gap-2 rounded-lg border px-2 py-1.5 text-xs ${
                              appliedHere
                                ? scope === "shipping"
                                  ? "border-sky-300 bg-sky-50"
                                  : "border-emerald-300 bg-emerald-50"
                                : "border-gray-200 bg-white"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setVoucherInput(code)}
                              className="min-w-0 flex-1 truncate text-left font-medium text-gray-800 hover:underline"
                              title={v.title || code}
                            >
                              {v.code || "-"} · {discountLabel}
                            </button>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <span
                                className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                                  scope === "shipping" ? "bg-sky-100 text-sky-800" : "bg-emerald-100 text-emerald-800"
                                }`}
                              >
                                {scope === "shipping" ? "Ongkir" : "Harga"}
                              </span>
                              {appliedHere ? (
                                <span className="rounded-full bg-gray-900 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                                  Aktif
                                </span>
                              ) : null}
                              <Link
                                href={`/vouchers/${v.id}`}
                                className="text-[10px] font-semibold text-gray-600 hover:text-gray-900"
                              >
                                Detail
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {appliedVouchers.length ? (
                  <div className="mt-2 space-y-1">
                    {appliedVouchers.map((v) => (
                      <div key={v.id} className="flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                        <span>
                          <b>{v.code || "-"}</b> · {String(v.benefit_scope || "price").toLowerCase() === "shipping" ? "Subsidi Ongkir" : "Subsidi Harga"}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setAppliedVouchers((prev) => prev.filter((row) => row.id !== v.id));
                            setVoucherMessage(`Voucher ${v.code || "-"} dihapus.`);
                          }}
                          className="font-semibold text-rose-600 hover:underline"
                        >
                          Hapus
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
                {voucherMessage ? <p className="mt-2 text-xs text-gray-600">{voucherMessage}</p> : null}

                <div className="mt-3 max-h-28 overflow-y-auto rounded-xl border border-gray-100 bg-white p-2.5">
                  <p className="text-xs font-semibold text-gray-800">Promo publik</p>
                  {publicVouchersLoading ? (
                    <p className="mt-1 text-xs text-gray-500">Memuat...</p>
                  ) : publicVouchers.length === 0 ? (
                    <p className="mt-1 text-xs text-gray-500">Tidak ada promo publik aktif.</p>
                  ) : (
                    <div className="mt-2 space-y-1.5">
                      {publicVouchers.filter((v) => {
                        const total = Math.max(0, Number(v.quota_total) || 0)
                        const used = Math.max(0, Number(v.quota_used) || 0)
                        if (total > 0 && used >= total) return false
                        const ends = toMs(v.ends_at)
                        if (ends && Date.now() > ends) return false
                        return true
                      }).slice(0, 8).map((v) => {
                        const starts = toMs(v.starts_at);
                        const ends = toMs(v.ends_at);
                        const now = Date.now();
                        const scheduleLabel = starts && now < starts ? "Akan datang" : ends && now > ends ? "Berakhir" : "Sedang tampil";
                        const scopeLabel = String(v.benefit_scope || "price").toLowerCase() === "shipping" ? "Subsidi ongkir" : "Subsidi harga";
                        const discountLabel =
                          String(v.discount_type || "nominal").toLowerCase() === "percent"
                            ? `${Math.max(0, Number(v.discount_value) || 0)}%`
                            : `Rp ${Math.max(0, Number(v.discount_value) || 0).toLocaleString("id-ID")}`;
                        const minSubtotal = Math.max(0, Number(v.min_subtotal) || 0);
                        const isApplied = appliedVouchers.some((row) => row.code === v.code);
                        return (
                          <div key={v.id} className="flex items-center justify-between gap-2 rounded-lg border border-gray-100 bg-gray-50/80 px-2.5 py-2 text-xs">
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-gray-800">
                                {v.code || "-"} · {discountLabel} · {scopeLabel}
                              </p>
                              <p className="truncate text-[10px] text-gray-500">
                                {scheduleLabel}
                                {(() => {
                                  const qt = Math.max(0, Number(v.quota_total) || 0)
                                  if (qt <= 0) return null
                                  const qu = Math.max(0, Number(v.quota_used) || 0)
                                  const rem = Math.max(0, qt - qu)
                                  return <> · <span className={rem <= 3 ? "text-amber-600 font-semibold" : ""}>Sisa {rem}</span></>
                                })()}
                                {" · "}{minSubtotal > 0 ? `Min. belanja Rp ${minSubtotal.toLocaleString("id-ID")}` : "Tanpa minimal belanja"}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={isApplied || voucherApplying || scheduleLabel === "Berakhir"}
                              onClick={() => void applyVoucher(v.code)}
                              className="shrink-0 rounded-lg border border-gray-200 bg-white px-2 py-1 text-[10px] font-semibold hover:bg-gray-50 disabled:opacity-60"
                            >
                              {isApplied ? "Dipakai" : "Pakai"}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
            </div>

            {paymentSettingsError ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-950">
                {paymentSettingsError}
              </div>
            ) : null}

            <div className="rounded-xl bg-gray-50 p-3 sm:p-4">
              <p className={sectionTitleClass}>Ringkasan pembayaran</p>
              <div className="mt-3 space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">Waktu bayar</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <label
                    className={`flex cursor-pointer flex-col rounded-xl border px-3 py-2.5 text-sm transition ${
                      payTiming === "now"
                        ? "border-gray-900 bg-white shadow-sm ring-1 ring-gray-900/10"
                        : "border-gray-200 bg-white hover:border-gray-300"
                    }`}
                  >
                    <span className="flex items-center gap-2 font-semibold text-gray-900">
                      <input
                        type="radio"
                        name="pay_timing"
                        checked={payTiming === "now"}
                        onChange={() => setPayTiming("now")}
                        className="h-4 w-4 border-gray-300 text-gray-900 focus:ring-gray-900"
                      />
                      Bayar sekarang
                    </span>
                    <span className="mt-1 pl-6 text-xs leading-relaxed text-gray-600">
                      {paymentMode === "gateway"
                        ? "Langsung ke halaman atau jendela pembayaran gateway."
                        : "Langsung ke halaman transfer & unggah bukti."}
                    </span>
                  </label>
                  <label
                    className={`flex cursor-pointer flex-col rounded-xl border px-3 py-2.5 text-sm transition ${
                      payTiming === "later"
                        ? "border-gray-900 bg-white shadow-sm ring-1 ring-gray-900/10"
                        : "border-gray-200 bg-white hover:border-gray-300"
                    }`}
                  >
                    <span className="flex items-center gap-2 font-semibold text-gray-900">
                      <input
                        type="radio"
                        name="pay_timing"
                        checked={payTiming === "later"}
                        onChange={() => setPayTiming("later")}
                        className="h-4 w-4 border-gray-300 text-gray-900 focus:ring-gray-900"
                      />
                      Bayar nanti
                    </span>
                    <span className="mt-1 pl-6 text-xs leading-relaxed text-gray-600">
                      Pesanan tersimpan. Bayar kapan saja dari detail pesanan.
                    </span>
                  </label>
                </div>
              </div>
              <div className="mt-3 space-y-2 text-sm">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">Barang</p>
                <div className="flex justify-between gap-4 text-gray-700">
                  <span>Subtotal</span>
                  <span className="font-medium tabular-nums">Rp {subtotal.toLocaleString("id-ID")}</span>
                </div>

                {priceVoucherDiscount > 0 ? (
                  <div className="flex justify-between gap-4 text-emerald-700">
                    <span>Diskon produk</span>
                    <span className="font-medium tabular-nums">{formatCurrencyId(-priceVoucherDiscount)}</span>
                  </div>
                ) : null}

                <div className="my-2 border-t border-gray-200/80 pt-2">
                  <div className="flex justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-gray-900">Total estimasi barang</div>
                      <div className="text-[10px] text-gray-500">Diskon produk saja — belum termasuk ongkir</div>
                    </div>
                    <span className="text-base font-bold tabular-nums text-gray-900">
                      Rp {estimatedTotalNoShipping.toLocaleString("id-ID")}
                    </span>
                  </div>
                </div>

                <p className="pt-2 text-[10px] font-semibold uppercase tracking-wide text-gray-400">Pengiriman</p>
                <div className="flex justify-between text-xs text-gray-600">
                  <span>Berat</span>
                  <span className="text-right">
                    {totalWeight.toLocaleString("id-ID")} g (≈ {(totalWeight / 1000).toFixed(2).replace(".", ",")} kg)
                    <span className="text-gray-400"> · tagihan </span>
                    {chargeWeightKg} kg
                  </span>
                </div>

                <div className="flex justify-between text-xs text-gray-600">
                  <span>Tarif / kg</span>
                  <span className="tabular-nums">Rp {shippingRatePerKg.toLocaleString("id-ID")}</span>
                </div>

                {shippingVoucherDiscount > 0 ? (
                  <>
                    <div className="flex justify-between text-xs text-gray-700">
                      <span>Ongkir (sebelum voucher)</span>
                      <span className="tabular-nums">Rp {shipping.toLocaleString("id-ID")}</span>
                    </div>
                    <div className="flex justify-between gap-4 text-emerald-700">
                      <span>Subsidi ongkir (voucher)</span>
                      <span className="font-medium tabular-nums">{formatCurrencyId(-shippingVoucherDiscount)}</span>
                    </div>
                  </>
                ) : null}

                <div className="flex justify-between font-medium text-gray-800">
                  <span>Ongkir dibayar</span>
                  <span className="tabular-nums">Rp {netShippingPay.toLocaleString("id-ID")}</span>
                </div>

                {shippingLooksUnusual ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] leading-snug text-amber-950">
                    <span className="font-semibold">Periksa angka ongkir.</span> Total besar biasanya karena{" "}
                    <b>harga per kg</b> di Admin → Ongkir terlalu tinggi atau salah ketik (mis.{" "}
                    <span className="font-mono text-[10px]">350000</span> tanpa titik vs yang dimaksud{" "}
                    <span className="font-mono text-[10px]">35000</span>). Rumus:{" "}
                    <span className="font-mono text-[10px]">kg tagihan × tarif per kg</span>, kg dibulatkan ke atas.
                  </div>
                ) : null}

                {showShippingUnavailable && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-xs leading-snug text-red-800">
                    {selectedServiceLabel ? (
                      <p>
                        Layanan <b>{selectedServiceLabel}</b> tidak tersedia untuk pengiriman ke{" "}
                        <b>
                          {addressForm.city}
                          {addressForm.province ? `, ${addressForm.province}` : ""}
                        </b>
                        .
                      </p>
                    ) : (
                      <p>Pilih layanan pengiriman yang tersedia untuk kota Anda.</p>
                    )}
                    {alternativeShippingServices.length > 0 ? (
                      <div className="mt-2">
                        <p className="font-semibold text-red-900">Gunakan layanan lain:</p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {alternativeShippingServices.map((s) => (
                            <button
                              key={s.value}
                              type="button"
                              onClick={() => setSelectedService(s.value)}
                              className="rounded-lg border border-red-300 bg-white px-2.5 py-1.5 text-left text-[11px] font-semibold text-red-900 shadow-sm transition hover:border-red-500 hover:bg-red-50"
                            >
                              {s.label}
                              <span className="mt-0.5 block font-normal text-red-700">
                                Rp {s.pricePerKg.toLocaleString("id-ID")}/kg
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="mt-1.5 text-red-700">
                        Untuk kota ini belum ada tarif ongkir. Coba ubah alamat atau hubungi toko.
                      </p>
                    )}
                  </div>
                )}

                {paymentMode === "manual" && (
                  <div className="flex justify-between text-xs text-gray-600">
                    <span>Kode unik</span>
                    <span>+{uniqueCode}</span>
                  </div>
                )}

                <div className="flex justify-between border-t border-gray-900/10 pt-3 text-base font-bold text-gray-900">
                  <span>Total bayar</span>
                  <span className="tabular-nums">Rp {total.toLocaleString("id-ID")}</span>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>

      {/* Bar aksi tetap: total + pesan — mengurangi scroll untuk konfirmasi */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white/95 shadow-[0_-4px_24px_rgba(0,0,0,0.06)] backdrop-blur-md supports-[backdrop-filter]:bg-white/80">
        <div className="mx-auto flex max-w-[min(104rem,calc(100vw-1.5rem))] flex-wrap items-center justify-between gap-3 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:flex-nowrap sm:px-6 sm:pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:pt-3.5">
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-medium uppercase tracking-wide text-gray-500">Total bayar</div>
            <div className="truncate text-lg font-bold tabular-nums text-gray-900 sm:text-xl">
              Rp {total.toLocaleString("id-ID")}
            </div>
            {showShippingUnavailable ? (
              <div className="mt-0.5 text-[10px] font-medium text-red-600">
                {alternativeShippingServices.length > 0
                  ? `${selectedServiceLabel || "Layanan ini"} tidak tersedia — pilih ${alternativeShippingServices.map((s) => s.label).join(" atau ")}`
                  : "Belum ada layanan pengiriman untuk kota ini"}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={handleCheckout}
            disabled={loading}
            className="w-full shrink-0 rounded-xl bg-gray-900 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-black disabled:opacity-60 sm:w-auto sm:min-w-[200px] sm:py-3"
          >
            {loading
              ? "Memproses…"
              : payTiming === "now"
                ? "Buat pesanan & bayar"
                : "Buat pesanan (bayar nanti)"}
          </button>
        </div>
      </div>
    </div>
  );
}
