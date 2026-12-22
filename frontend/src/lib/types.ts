export type VatCategory = "S" | "Z" | "E";
export type InvoiceKind = "simplified" | "standard" | "credit";
export type InvoiceStatus = "draft" | "issued" | "paid";

export interface User { id: number; email: string; full_name: string }
export interface Org {
  name_en: string; name_ar: string; vat_number: string; cr_number: string;
  address_en: string; address_ar: string; invoice_prefix: string; next_number: number;
}
export interface Customer { id: number; name: string; vat_number: string; email: string; phone: string; address: string; city: string }
export interface Product { id: number; name_en: string; name_ar: string; unit_price: string; vat_category: VatCategory; active: boolean }
export interface LineInput {
  product?: number | null; description_en: string; description_ar: string;
  quantity: string; unit_price: string; discount: string; vat_category: VatCategory;
}
export interface Line extends LineInput { id: number; vat_rate: string; net_amount: string; vat_amount: string }
export interface InvoiceRow {
  id: number; kind: InvoiceKind; status: InvoiceStatus; number: string; customer: number | null;
  customer_name: string; issued_at: string | null; total: string; vat_total: string; created_at: string;
}
export interface Invoice extends Omit<InvoiceRow, "customer_name"> {
  customer_detail: Customer | null; original: number | null; original_number: string; reason: string;
  notes: string; paid_at: string | null; subtotal: string; discount_total: string; credited_total: string;
  qr_tlv: string; hash: string; previous_hash: string; lines: Line[];
}
export interface Page<T> { count: number; next: string | null; previous: string | null; results: T[] }
export interface VatRow { category: VatCategory; label: string; sales: string; adjustments: string; net: string; vat: string }
export interface VatReturn {
  period: { start: string; end: string }; rows: VatRow[]; total_net: string; total_vat: string;
  invoices: number; credit_notes: number;
}
export interface Dashboard {
  month_sales: string; month_vat: string; outstanding: string; outstanding_count: number; drafts: number;
  series: { month: string; total: string; vat: string; count: number }[];
  top_customers: { name: string; total: string }[];
}
