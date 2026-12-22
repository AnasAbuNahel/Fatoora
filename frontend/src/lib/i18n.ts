export type Lang = "ar" | "en";

const en = {
  brand: "Fatoora",
  tagline: "ZATCA-ready e-invoicing",
  nav: { dashboard: "Dashboard", invoices: "Invoices", customers: "Customers", products: "Products", vat: "VAT return", settings: "Business profile" },
  auth: {
    title: "VAT invoices your auditor will love",
    lead: "Issue simplified and tax invoices with the ZATCA QR code, gap-free numbering and a tamper-evident hash chain. Credit notes, VAT returns and CSV exports included.",
    signIn: "Sign in", signUp: "Create account", email: "Email", password: "Password", name: "Full name",
    demo: "Try the demo account", noAccount: "New to Fatoora?", haveAccount: "Already have an account?",
    points: ["QR code per ZATCA Phase 1 (TLV, Base64)", "15% VAT, zero-rated and exempt lines", "Issued invoices are locked: corrections via credit notes"],
  },
  onboarding: { title: "Set up your business", lead: "These details print on every invoice and go into the ZATCA QR code.", save: "Save and continue" },
  org: {
    name_en: "Business name (English)", name_ar: "Business name (Arabic)", vat_number: "VAT registration number",
    vatHint: "15 digits, starts and ends with 3", cr_number: "Commercial registration (CR)", address_en: "Address (English)",
    address_ar: "Address (Arabic)", invoice_prefix: "Invoice number prefix", next_number: "Next number", saved: "Business profile saved",
  },
  dash: {
    monthSales: "Sales this month", monthVat: "Output VAT this month", outstanding: "Awaiting payment", drafts: "Drafts",
    invoices: "invoices", trend: "Sales, last 6 months", vatPart: "of which VAT", top: "Top customers", newInvoice: "New invoice", none: "No issued invoices yet.",
  },
  inv: {
    title: "Invoices", new: "New invoice", search: "Search by number or customer", all: "All", number: "Number",
    customer: "Customer", issued: "Issued", total: "Total", vat: "VAT", status: "Status", type: "Type",
    empty: "No invoices match.", cash: "Cash customer", draftNo: "Draft",
    kinds: { simplified: "Simplified (B2C)", standard: "Tax invoice (B2B)", credit: "Credit note" },
    statuses: { draft: "Draft", issued: "Issued", paid: "Paid" },
  },
  editor: {
    newTitle: "New invoice", editTitle: "Edit draft", kind: "Invoice type", customer: "Customer", notes: "Notes",
    lines: "Line items", addLine: "Add line", fromProduct: "Pick a product…", description: "Description",
    descriptionAr: "Description (Arabic)", qty: "Qty", price: "Unit price", discount: "Discount", category: "VAT",
    lineTotal: "Line total", saveDraft: "Save draft", saveIssue: "Save and issue", delete: "Delete draft",
    b2bHint: "Tax invoices (B2B) need a customer with a VAT number.", saved: "Draft saved", deleted: "Draft deleted",
    categories: { S: "15%", Z: "0% zero-rated", E: "Exempt" },
  },
  doc: {
    simplified: "Simplified Tax Invoice", standard: "Tax Invoice", credit: "Credit Note", seller: "Seller", buyer: "Buyer",
    vatNo: "VAT No.", crNo: "CR No.", issueDate: "Issue date", subtotal: "Total excluding VAT", discount: "Discount",
    taxable: "Taxable amount", vat: "VAT", grand: "Total including VAT", original: "Original invoice", reason: "Reason",
    issue: "Issue invoice", markPaid: "Mark as paid", creditAction: "Create credit note", print: "Print / PDF", edit: "Edit",
    issuedToast: "Invoice issued", paidToast: "Marked as paid", creditToast: "Credit note issued",
    qrNote: "Scan with the ZATCA app to verify seller, VAT number, time and totals.",
    hash: "Invoice hash (SHA-256)", prevHash: "Previous hash", credited: "Credited so far", paidOn: "Paid on",
    creditTitle: "Credit note", creditLead: "Reverses the whole invoice unless you reduce the quantities below.",
    creditReason: "Reason (required)", confirm: "Issue credit note", cancel: "Cancel", draftNote: "Draft: not a valid tax invoice until issued.",
  },
  cust: { title: "Customers", add: "Add customer", name: "Name", vat: "VAT number", email: "Email", phone: "Phone", city: "City", address: "Address", saved: "Customer saved", removed: "Customer removed", empty: "No customers yet." },
  prod: { title: "Products & services", add: "Add item", name_en: "Name (English)", name_ar: "Name (Arabic)", price: "Unit price (excl. VAT)", category: "VAT category", active: "Active", saved: "Item saved", empty: "No products yet." },
  vat: {
    title: "VAT return", lead: "Figures from issued invoices and credit notes, grouped like the ZATCA VAT return.",
    from: "From", to: "To", quarter: "Quarter", category: "Category", sales: "Sales", adjustments: "Adjustments",
    net: "Net taxable", vat: "VAT", total: "Total", export: "Export CSV", docs: "{n} invoices · {c} credit notes",
    chainOk: "Hash chain intact: {n} documents verified", chainBad: "Hash chain broken at {num}",
    labels: { S: "Standard-rated sales (15%)", Z: "Zero-rated sales", E: "Exempt sales" },
  },
  common: { save: "Save", cancel: "Cancel", edit: "Edit", delete: "Delete", loading: "Loading…", error: "Something went wrong", signOut: "Sign out", lang: "العربية", theme: "Theme", back: "Back" },
};

type Dict = typeof en;

const ar: Dict = {
  brand: "فاتورة",
  tagline: "فوترة إلكترونية متوافقة مع الهيئة",
  nav: { dashboard: "لوحة التحكم", invoices: "الفواتير", customers: "العملاء", products: "المنتجات", vat: "الإقرار الضريبي", settings: "ملف المنشأة" },
  auth: {
    title: "فواتير ضريبية يرتاح لها مدقّق الحسابات",
    lead: "أصدر فواتير ضريبية مبسطة وفواتير ضريبية برمز QR وفق متطلبات هيئة الزكاة والضريبة والجمارك، مع ترقيم متسلسل بلا فجوات وسلسلة تجزئة تكشف أي تلاعب. يشمل الإشعارات الدائنة والإقرار الضريبي والتصدير إلى CSV.",
    signIn: "تسجيل الدخول", signUp: "إنشاء حساب", email: "البريد الإلكتروني", password: "كلمة المرور", name: "الاسم الكامل",
    demo: "جرّب الحساب التجريبي", noAccount: "جديد على فاتورة؟", haveAccount: "لديك حساب؟",
    points: ["رمز QR وفق المرحلة الأولى (TLV بترميز Base64)", "ضريبة 15% وبنود صفرية ومعفاة", "الفاتورة المصدرة مقفلة، والتصحيح بإشعار دائن"],
  },
  onboarding: { title: "إعداد بيانات المنشأة", lead: "تظهر هذه البيانات على كل فاتورة وتدخل في رمز QR الخاص بالهيئة.", save: "حفظ ومتابعة" },
  org: {
    name_en: "اسم المنشأة (إنجليزي)", name_ar: "اسم المنشأة (عربي)", vat_number: "الرقم الضريبي",
    vatHint: "15 رقماً، يبدأ وينتهي بالرقم 3", cr_number: "السجل التجاري", address_en: "العنوان (إنجليزي)",
    address_ar: "العنوان (عربي)", invoice_prefix: "بادئة رقم الفاتورة", next_number: "الرقم التالي", saved: "تم حفظ ملف المنشأة",
  },
  dash: {
    monthSales: "مبيعات هذا الشهر", monthVat: "ضريبة المخرجات هذا الشهر", outstanding: "بانتظار السداد", drafts: "المسودات",
    invoices: "فاتورة", trend: "المبيعات آخر 6 أشهر", vatPart: "منها ضريبة", top: "أكبر العملاء", newInvoice: "فاتورة جديدة", none: "لا توجد فواتير مصدرة بعد.",
  },
  inv: {
    title: "الفواتير", new: "فاتورة جديدة", search: "ابحث برقم الفاتورة أو اسم العميل", all: "الكل", number: "الرقم",
    customer: "العميل", issued: "تاريخ الإصدار", total: "الإجمالي", vat: "الضريبة", status: "الحالة", type: "النوع",
    empty: "لا توجد فواتير مطابقة.", cash: "عميل نقدي", draftNo: "مسودة",
    kinds: { simplified: "مبسطة (للأفراد)", standard: "ضريبية (للمنشآت)", credit: "إشعار دائن" },
    statuses: { draft: "مسودة", issued: "مصدرة", paid: "مدفوعة" },
  },
  editor: {
    newTitle: "فاتورة جديدة", editTitle: "تعديل المسودة", kind: "نوع الفاتورة", customer: "العميل", notes: "ملاحظات",
    lines: "البنود", addLine: "إضافة بند", fromProduct: "اختر منتجاً…", description: "الوصف",
    descriptionAr: "الوصف (عربي)", qty: "الكمية", price: "سعر الوحدة", discount: "الخصم", category: "الضريبة",
    lineTotal: "إجمالي البند", saveDraft: "حفظ كمسودة", saveIssue: "حفظ وإصدار", delete: "حذف المسودة",
    b2bHint: "الفاتورة الضريبية للمنشآت تتطلب عميلاً لديه رقم ضريبي.", saved: "تم حفظ المسودة", deleted: "تم حذف المسودة",
    categories: { S: "15%", Z: "0% نسبة صفرية", E: "معفى" },
  },
  doc: {
    simplified: "فاتورة ضريبية مبسطة", standard: "فاتورة ضريبية", credit: "إشعار دائن", seller: "البائع", buyer: "المشتري",
    vatNo: "الرقم الضريبي", crNo: "السجل التجاري", issueDate: "تاريخ الإصدار", subtotal: "الإجمالي غير شامل الضريبة", discount: "الخصم",
    taxable: "المبلغ الخاضع للضريبة", vat: "ضريبة القيمة المضافة", grand: "الإجمالي شامل الضريبة", original: "الفاتورة الأصلية", reason: "السبب",
    issue: "إصدار الفاتورة", markPaid: "تسجيل كمدفوعة", creditAction: "إصدار إشعار دائن", print: "طباعة / PDF", edit: "تعديل",
    issuedToast: "تم إصدار الفاتورة", paidToast: "تم تسجيل السداد", creditToast: "تم إصدار الإشعار الدائن",
    qrNote: "امسح الرمز بتطبيق الهيئة للتحقق من البائع والرقم الضريبي والوقت والمبالغ.",
    hash: "بصمة الفاتورة (SHA-256)", prevHash: "البصمة السابقة", credited: "المُشعَر به حتى الآن", paidOn: "تاريخ السداد",
    creditTitle: "إشعار دائن", creditLead: "يعكس الفاتورة كاملة ما لم تخفّض الكميات أدناه.",
    creditReason: "السبب (إلزامي)", confirm: "إصدار الإشعار", cancel: "إلغاء", draftNote: "مسودة: لا تُعد فاتورة ضريبية قبل إصدارها.",
  },
  cust: { title: "العملاء", add: "إضافة عميل", name: "الاسم", vat: "الرقم الضريبي", email: "البريد", phone: "الجوال", city: "المدينة", address: "العنوان", saved: "تم حفظ العميل", removed: "تم حذف العميل", empty: "لا يوجد عملاء بعد." },
  prod: { title: "المنتجات والخدمات", add: "إضافة صنف", name_en: "الاسم (إنجليزي)", name_ar: "الاسم (عربي)", price: "سعر الوحدة (قبل الضريبة)", category: "فئة الضريبة", active: "فعّال", saved: "تم حفظ الصنف", empty: "لا توجد منتجات بعد." },
  vat: {
    title: "الإقرار الضريبي", lead: "أرقام مستخرجة من الفواتير المصدرة والإشعارات الدائنة، مصنّفة كما في نموذج إقرار الهيئة.",
    from: "من", to: "إلى", quarter: "الربع", category: "الفئة", sales: "المبيعات", adjustments: "التعديلات",
    net: "صافي الخاضع", vat: "الضريبة", total: "الإجمالي", export: "تصدير CSV", docs: "{n} فاتورة · {c} إشعار دائن",
    chainOk: "سلسلة البصمات سليمة: تم التحقق من {n} مستند", chainBad: "سلسلة البصمات مكسورة عند {num}",
    labels: { S: "المبيعات الخاضعة للنسبة الأساسية (15%)", Z: "المبيعات الخاضعة للنسبة الصفرية", E: "المبيعات المعفاة" },
  },
  common: { save: "حفظ", cancel: "إلغاء", edit: "تعديل", delete: "حذف", loading: "جارٍ التحميل…", error: "حدث خطأ ما", signOut: "تسجيل الخروج", lang: "English", theme: "المظهر", back: "رجوع" },
};

export const dictionaries: Record<Lang, Dict> = { en, ar };
export type { Dict };

export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ""));
}
