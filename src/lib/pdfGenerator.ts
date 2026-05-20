import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import {
  parseVoucherUsageRows,
  resolveOrderSubtotalBarang,
  shippingBreakdown,
  sumItemsLineSubtotal,
} from "@/lib/orderFinancials";
import { normalizeAddressText } from "@/lib/addressText";

const resolveInvoiceNumber = (order: any) => {
  const primary = String(order?.order_number || "").trim();
  if (primary) return primary;

  const year = new Date(order?.created || Date.now()).getFullYear();
  const uniqueCode = Number(order?.unique_code || 0);
  if (uniqueCode > 0) {
    return `INV-${year}-${String(uniqueCode).padStart(6, "0")}`;
  }

  return String(order?.id || "-");
};

type StoreProfile = {
  store_name?: string;
  store_address?: string;
  store_phone?: string;
  store_email?: string;
};

export async function generatePDFInvoice(order: any): Promise<Buffer> {
  try {
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([595.28, 841.89]); // A4 portrait
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    const marginX = 50;
    let y = 806;
    const pageWidth = 595.28;

    const drawText = (
      text: string,
      x: number,
      yPos: number,
      size = 11,
      bold = false,
      color = rgb(0, 0, 0)
    ) => {
      page.drawText(text, {
        x,
        y: yPos,
        size,
        font: bold ? fontBold : font,
        color,
      });
    };

    const drawRightText = (
      text: string,
      rightX: number,
      yPos: number,
      size = 11,
      bold = false,
      color = rgb(0, 0, 0)
    ) => {
      const selectedFont = bold ? fontBold : font;
      const textWidth = selectedFont.widthOfTextAtSize(text, size);
      drawText(text, rightX - textWidth, yPos, size, bold, color);
    };
    const oneLine = (value: unknown) =>
      String(value ?? "-")
        .replace(/\r?\n/g, " ")
        .replace(/\s+/g, " ")
        .trim() || "-";
    const fitText = (value: string, maxWidth: number, size = 9, bold = false): string => {
      const selectedFont = bold ? fontBold : font;
      const src = oneLine(value);
      if (selectedFont.widthOfTextAtSize(src, size) <= maxWidth) return src;
      let out = src;
      while (out.length > 3 && selectedFont.widthOfTextAtSize(`${out}...`, size) > maxWidth) {
        out = out.slice(0, -1);
      }
      return `${out}...`;
    };
    const wrap2Lines = (value: string, maxWidth: number, size = 9): [string, string] => {
      const words = oneLine(value).split(" ");
      let line1 = "";
      let line2 = "";
      for (const w of words) {
        const next1 = line1 ? `${line1} ${w}` : w;
        if (font.widthOfTextAtSize(next1, size) <= maxWidth) {
          line1 = next1;
          continue;
        }
        const next2 = line2 ? `${line2} ${w}` : w;
        if (font.widthOfTextAtSize(next2, size) <= maxWidth) {
          line2 = next2;
        } else {
          line2 = fitText(next2, maxWidth, size, false);
          break;
        }
      }
      return [line1 || "-", line2];
    };
    const fallbackCityFromAddress = (address: string): string => {
      const parts = address
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.length === 0) return "-";
      return parts[parts.length - 1] || "-";
    };

    const paymentSettled =
      order.payment_verified === true || String(order.payment_status || "").toLowerCase() === "paid";
    const paymentColor = rgb(0.12, 0.5, 0.28);

    const invoiceNumber = resolveInvoiceNumber(order);
    const items: any[] = Array.isArray(order.items)
      ? order.items
      : typeof order.items === "string"
        ? (() => {
            try {
              const parsed = JSON.parse(order.items);
              return Array.isArray(parsed) ? parsed : [];
            } catch {
              return [];
            }
          })()
        : [];

    const storeSettings = (order?.__store_settings || {}) as StoreProfile;
    const storeName = String(storeSettings.store_name || "SERBADIGITAL.ID").trim() || "SERBADIGITAL.ID";
    const storePhone = String(storeSettings.store_phone || "-").trim() || "-";

    // Header + seller info from admin settings (nama toko + telepon)
    drawText("INVOICE", marginX, y, 20, true);
    drawRightText(`#${invoiceNumber}`, pageWidth - marginX, y + 2, 11, true);
    y -= 24;

    drawText("DITERBITKAN ATAS NAMA", marginX, y, 9, true);
    drawText("UNTUK", marginX + 280, y, 9, true);
    y -= 14;
    drawText(`Penjual : ${oneLine(storeName)}`.slice(0, 50), marginX, y, 11, true);
    drawText(`Pembeli : ${oneLine(order.name)}`.slice(0, 46), marginX + 280, y, 11, true);
    y -= 14;
    drawText(`Telepon : ${oneLine(storePhone)}`.slice(0, 50), marginX, y, 9, false);
    drawText(`Tanggal Pembelian : ${new Date(order.created || Date.now()).toLocaleDateString("id-ID")}`, marginX + 280, y, 9, false);
    y -= 20;

    // Single shipping section (pembeli sudah ditampilkan di header)
    const boxTop = y;
    const boxHeight = 106;
    const boxWidth = pageWidth - marginX * 2;
    const boxX = marginX;
    const contentWidth = boxWidth - 20;
    const cityValueRaw = oneLine(order.city);
    const addressValue = oneLine(normalizeAddressText(order.address));
    const cityValue = cityValueRaw === "-" ? fallbackCityFromAddress(addressValue) : cityValueRaw;

    page.drawRectangle({
      x: boxX,
      y: boxTop - boxHeight,
      width: boxWidth,
      height: boxHeight,
      borderWidth: 1,
      borderColor: rgb(0.9, 0.9, 0.9),
    });

    drawText("Pengiriman", boxX + 10, boxTop - 14, 10, true);
    drawText(
      fitText(
        `Ekspedisi: ${oneLine(order.expand?.expedition?.name)}   Layanan: ${oneLine(order.service)}   No Resi: ${oneLine(order.tracking_number)}`,
        contentWidth,
        9,
        false
      ),
      boxX + 10,
      boxTop - 30,
      9,
      false
    );
    const [addr1, addr2] = wrap2Lines(`Alamat: ${addressValue}`, contentWidth, 9);
    drawText(addr1, boxX + 10, boxTop - 46, 9, false);
    if (addr2) drawText(addr2, boxX + 10, boxTop - 60, 9, false);
    drawText(
      fitText(`Kontak Pembeli: ${oneLine(order.phone)}   Email: ${oneLine(order.email)}`, contentWidth, 9, false),
      boxX + 10,
      boxTop - 74,
      9,
      false
    );
    drawText(fitText(`Kota: ${cityValue}`, contentWidth, 9, false), boxX + 10, boxTop - 88, 9, false);

    y = boxTop - boxHeight - 18;

    // Table header
    const safeRight = pageWidth - marginX - 20;
    const colPriceRight = safeRight - 78;
    const colSubtotalRight = safeRight;
    const colQtyRight = colPriceRight - 64;
    const colNo = marginX;
    const colName = marginX + 28;
    const colPrice = colPriceRight - 62;

    drawText("No", colNo, y, 10, true);
    drawText("Produk", colName, y, 10, true);
    drawRightText("Qty", colQtyRight, y, 10, true);
    drawRightText("Harga", colPriceRight, y, 10, true);
    drawRightText("Subtotal", colSubtotalRight, y, 10, true);
    y -= 10;

    page.drawLine({
      start: { x: marginX, y },
      end: { x: pageWidth - marginX, y },
      color: rgb(0.8, 0.8, 0.8),
      thickness: 1,
    });
    y -= 16;
    const tableBodyTop = y + 10;

    if (items.length === 0) {
      drawText("Tidak ada item.", marginX, y, 10, false);
      y -= 14;
    } else {
      items.forEach((item: any, index: number) => {
        const qty = Number(item.quantity || 0);
        const price = Number(item.price || 0);
        const subtotal = qty * price;
        const productName = String(item.name || "-");

        drawText(String(index + 1), colNo, y, 10, false);
        drawText(productName.slice(0, 38), colName, y, 10, false);
        drawRightText(String(qty), colQtyRight, y, 10, false);
        drawRightText(`Rp ${price.toLocaleString("id-ID")}`, colPriceRight, y, 10, false);
        drawRightText(`Rp ${subtotal.toLocaleString("id-ID")}`, colSubtotalRight, y, 10, true);
        y -= 14;
      });
    }

    y -= 6;
    page.drawLine({
      start: { x: marginX, y },
      end: { x: pageWidth - marginX, y },
      color: rgb(0.8, 0.8, 0.8),
      thickness: 1,
    });
    y -= 16;
    const tableBodyBottom = y + 24;

    // LUNAS stamp diagonal seperti contoh marketplace
    if (paymentSettled) {
      const stampAngle = degrees(-22);
      const stampX = marginX + 95;
      const stampY = tableBodyBottom + 20;
      const bigText = "LUNAS";
      const smallText = "PEMBAYARAN SELESAI";

      page.drawText(bigText, {
        x: stampX,
        y: stampY,
        size: 64,
        font: fontBold,
        color: paymentColor,
        opacity: 0.1,
        rotate: stampAngle,
      });
      page.drawText(smallText, {
        x: stampX + 30,
        y: stampY - 32,
        size: 16,
        font: fontBold,
        color: paymentColor,
        opacity: 0.14,
        rotate: stampAngle,
      });
    }

    const lineSum = sumItemsLineSubtotal(items);
    const subtotalBarang = resolveOrderSubtotalBarang(order, lineSum);
    const shipBx = shippingBreakdown(order);
    const discProd = Math.max(0, Number(order.voucher_product_discount) || 0);
    const voucherRows = parseVoucherUsageRows(order);

    if (voucherRows.length > 0 || discProd > 0 || shipBx.subsidy > 0) {
      drawText("Voucher / diskon transaksi", marginX, y, 12, true);
      y -= 16;
      voucherRows.slice(0, 6).forEach((row) => {
        const line = `${row.code} - ${row.benefitLabel}${row.title ? ` - ${row.title.slice(0, 54)}` : ""}`;
        drawText(line.slice(0, 92), marginX, y, 9, false);
        y -= 12;
      });
      if (discProd > 0) {
        drawText(`Diskon barang: Rp ${discProd.toLocaleString("id-ID")}`, marginX, y, 9, false, rgb(0.73, 0.11, 0.11));
        y -= 12;
      }
      if (shipBx.subsidy > 0) {
        drawText(`Subsidi ongkir: Rp ${shipBx.subsidy.toLocaleString("id-ID")}`, marginX, y, 9, false, rgb(0.73, 0.11, 0.11));
        y -= 12;
      }
      y -= 6;
    }

    // Summary
    const summaryLeft = marginX + 322;
    const summaryRight = safeRight;
    const summaryLabelMax = summaryRight - summaryLeft - 82;
    const drawSummaryRow = (label: string, value: string, bold = false, red = false) => {
      const rowColor = red ? rgb(0.73, 0.11, 0.11) : rgb(0, 0, 0);
      drawText(fitText(label, summaryLabelMax, 10, bold), summaryLeft, y, 10, bold, rowColor);
      drawRightText(value, summaryRight, y, 10, bold, rowColor);
      y -= 14;
    };

    drawSummaryRow("Subtotal barang", `Rp ${subtotalBarang.toLocaleString("id-ID")}`);
    if (discProd > 0) {
      drawSummaryRow("Diskon voucher (barang)", `Rp -${discProd.toLocaleString("id-ID")}`, false, true);
    }
    if (shipBx.subsidy > 0) {
      drawSummaryRow("Ongkir (tarif)", `Rp ${shipBx.gross.toLocaleString("id-ID")}`);
      drawSummaryRow("Subsidi ongkir", `Rp -${shipBx.subsidy.toLocaleString("id-ID")}`, false, true);
      drawSummaryRow("Ongkir dibayar", `Rp ${shipBx.net.toLocaleString("id-ID")}`);
    } else {
      drawSummaryRow("Ongkir", `Rp ${shipBx.gross.toLocaleString("id-ID")}`);
    }
    drawSummaryRow("Kode Unik", `${Number(order.unique_code || 0).toLocaleString("id-ID")}`);
    drawSummaryRow("Total Bayar", `Rp ${Number(order.total || 0).toLocaleString("id-ID")}`, true);

    y -= 8;
    drawText(
      `Metode Pembayaran: ${String(order.payment_method || "-").toUpperCase()}`,
      marginX,
      y,
      10,
      true
    );
    y -= 18;
    drawText(
      "Dokumen ini dibuat otomatis oleh sistem Serbadigital.",
      marginX,
      y,
      9,
      false
    );

    const bytes = await pdfDoc.save();
    return Buffer.from(bytes);
  } catch (err) {
    console.error("GENERATOR ERROR:", err);
    throw err;
  }
}