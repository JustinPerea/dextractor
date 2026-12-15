// Fixtures for the two screens (piece 6): English, German at slot limits,
// Arabic for RTL, a max-data Orders, and an empty Orders. Every string that
// fills a manifest slot is listed in `texts` by component and slot so the
// static check can prove it is within the slot's limit.
import type { BadgeTone } from "../generated/library/Badge/function.tsx";

export type Row = { id: string; customer: string; status: string; tone: BadgeTone; amount: string; selected?: boolean };
export type OrdersData = {
  title: string;
  tabs: { value: string; label: string }[];
  searchLabel: string;
  searchValue: string;
  statusLabel: string;
  statusOptions: { value: string; label: string }[];
  statusValue: string;
  exportLabel: string;
  caption: string;
  rows: Row[];
  empty?: { title: string; body: string; actionLabel: string };
};
export type SettingsData = {
  title: string;
  notificationsTitle: string;
  termsTitle: string;
  cards: { title: string; body: string; fields: { label: string; value: string }[] }[];
  countryLabel: string;
  countryOptions: { value: string; label: string }[];
  countryValue: string;
  switches: { label: string; checked: boolean }[];
  terms: { label: string; description: string; checked: boolean };
  actions: { save: string; cancel: string; delete: string };
};
export type Fixture = { orders: OrdersData; settings: SettingsData; texts: { component: string; slot: string; text: string }[] };

function collect(f: { orders: OrdersData; settings: SettingsData }): Fixture["texts"] {
  const t: Fixture["texts"] = [];
  const add = (component: string, slot: string, text: string) => { if (text) t.push({ component, slot, text }); };
  for (const tab of f.orders.tabs) add("Tabs", "tab", tab.label);
  add("TextField", "label", f.orders.searchLabel);
  add("TextField", "value", f.orders.searchValue);
  add("Select", "label", f.orders.statusLabel);
  for (const o of f.orders.statusOptions) add("Select", "option", o.label);
  add("Button", "label", f.orders.exportLabel);
  add("Button", "icon", "download");
  add("Table", "caption", f.orders.caption);
  for (const r of f.orders.rows) { add("Table", "row", r.customer); add("Badge", "label", r.status); }
  if (f.orders.empty) { add("EmptyState", "title", f.orders.empty.title); add("EmptyState", "body", f.orders.empty.body); add("EmptyState", "actionLabel", f.orders.empty.actionLabel); }
  for (const c of f.settings.cards) { add("Card", "title", c.title); add("Card", "body", c.body); for (const field of c.fields) { add("TextField", "label", field.label); add("TextField", "value", field.value); } }
  add("Card", "title", f.settings.notificationsTitle);
  add("Card", "title", f.settings.termsTitle);
  add("Select", "label", f.settings.countryLabel);
  for (const o of f.settings.countryOptions) add("Select", "option", o.label);
  for (const s of f.settings.switches) add("Switch", "label", s.label);
  add("Checkbox", "label", f.settings.terms.label);
  add("Checkbox", "description", f.settings.terms.description);
  add("Button", "label", f.settings.actions.save);
  add("Button", "label", f.settings.actions.cancel);
  add("Button", "label", f.settings.actions.delete);
  return t;
}

const rows = (customers: [string, string, BadgeTone][], selectedFirst = false): Row[] =>
  customers.map(([customer, status, tone], i) => ({ id: `r${i}`, customer, status, tone, amount: `$${(120 - i * 13).toFixed(2)}`, selected: selectedFirst && i === 0 }));

const en: Fixture = {
  orders: {
    title: "Orders",
    tabs: [{ value: "all", label: "All" }, { value: "open", label: "Open" }, { value: "refunded", label: "Refunded" }],
    searchLabel: "Search orders", searchValue: "Ada",
    statusLabel: "Status",
    statusOptions: [{ value: "all", label: "All" }, { value: "open", label: "Open" }, { value: "refunded", label: "Refunded" }],
    statusValue: "all",
    exportLabel: "Export",
    caption: "Orders",
    rows: rows([["Ada Lovelace", "Paid", "success"], ["Grace Hopper", "Pending", "warning"], ["Alan Turing", "Failed", "danger"]], true),
  },
  settings: {
    title: "Account settings",
    notificationsTitle: "Notifications",
    termsTitle: "Terms",
    cards: [
      { title: "Profile", body: "Your name and email.", fields: [{ label: "Full name", value: "Ada Lovelace" }, { label: "Email", value: "ada@example.com" }] },
      { title: "Billing", body: "VAT number and address.", fields: [{ label: "VAT number", value: "GB123456789" }] },
    ],
    countryLabel: "Country", countryOptions: [{ value: "gb", label: "United Kingdom" }, { value: "de", label: "Germany" }], countryValue: "gb",
    switches: [{ label: "Product updates", checked: true }, { label: "Weekly summary", checked: false }],
    terms: { label: "I accept the terms", description: "You can change this later.", checked: true },
    actions: { save: "Save changes", cancel: "Cancel", delete: "Delete account" },
  },
  texts: [],
};

const de: Fixture = {
  orders: {
    title: "Bestellungen",
    tabs: [{ value: "all", label: "Alle" }, { value: "open", label: "Offen" }, { value: "refunded", label: "Erstattet" }],
    searchLabel: "Bestellungen suchen", searchValue: "Ada",
    statusLabel: "Status",
    statusOptions: [{ value: "all", label: "Alle" }, { value: "open", label: "Offen" }, { value: "refunded", label: "Erstattet" }],
    statusValue: "all",
    exportLabel: "Exportieren",
    caption: "Bestellungen",
    rows: rows([["Ada Lovelace", "Bezahlt", "success"], ["Grace Hopper", "Ausstehend", "warning"], ["Alan Turing", "Fehlgeschlagen", "danger"]], true),
  },
  settings: {
    title: "Kontoeinstellungen",
    notificationsTitle: "Benachrichtigungen",
    termsTitle: "Bedingungen",
    cards: [
      { title: "Profil", body: "Ihr Name und Ihre E-Mail-Adresse.", fields: [{ label: "Vollständiger Name", value: "Ada Lovelace" }, { label: "E-Mail-Adresse", value: "ada@example.com" }] },
      { title: "Abrechnung", body: "Umsatzsteuer-Identifikationsnummer und Adresse.", fields: [{ label: "Umsatzsteuer-Identifikationsnummer", value: "DE123456789" }] },
    ],
    countryLabel: "Land", countryOptions: [{ value: "gb", label: "Vereinigtes Königreich" }, { value: "de", label: "Deutschland" }], countryValue: "de",
    switches: [{ label: "Produkt-Updates", checked: true }, { label: "Wöchentliche Zusammenfassung", checked: false }],
    terms: { label: "Ich akzeptiere die Bedingungen", description: "Sie können dies später ändern.", checked: true },
    actions: { save: "Änderungen speichern", cancel: "Abbrechen", delete: "Konto löschen" },
  },
  texts: [],
};

const ar: Fixture = {
  orders: {
    title: "الطلبات",
    tabs: [{ value: "all", label: "الكل" }, { value: "open", label: "مفتوح" }, { value: "refunded", label: "مسترد" }],
    searchLabel: "ابحث في الطلبات", searchValue: "Ada",
    statusLabel: "الحالة",
    statusOptions: [{ value: "all", label: "الكل" }, { value: "open", label: "مفتوح" }, { value: "refunded", label: "مسترد" }],
    statusValue: "all",
    exportLabel: "تصدير",
    caption: "الطلبات",
    rows: rows([["Ada Lovelace", "مدفوع", "success"], ["Grace Hopper", "قيد الانتظار", "warning"], ["Alan Turing", "فشل", "danger"]], true),
  },
  settings: {
    title: "إعدادات الحساب",
    notificationsTitle: "الإشعارات",
    termsTitle: "الشروط",
    cards: [
      { title: "الملف الشخصي", body: "اسمك وبريدك الإلكتروني.", fields: [{ label: "الاسم الكامل", value: "Ada Lovelace" }, { label: "البريد الإلكتروني", value: "ada@example.com" }] },
      { title: "الفوترة", body: "رقم الضريبة والعنوان.", fields: [{ label: "رقم ضريبة القيمة المضافة", value: "GB123456789" }] },
    ],
    countryLabel: "البلد", countryOptions: [{ value: "gb", label: "المملكة المتحدة" }, { value: "de", label: "ألمانيا" }], countryValue: "gb",
    switches: [{ label: "تحديثات المنتج", checked: true }, { label: "ملخص أسبوعي", checked: false }],
    terms: { label: "أوافق على الشروط", description: "يمكنك تغيير هذا لاحقًا.", checked: true },
    actions: { save: "حفظ التغييرات", cancel: "إلغاء", delete: "حذف الحساب" },
  },
  texts: [],
};

const maxRows: [string, string, BadgeTone][] = [
  ["Ada Lovelace", "Paid", "success"], ["Grace Hopper", "Pending", "warning"], ["Alan Turing", "Failed", "danger"], ["Katherine Johnson", "Paid", "success"],
  ["Margaret Hamilton", "Refunded", "info"], ["Barbara Liskov", "Pending", "warning"], ["Frances Allen", "Paid", "success"], ["Radia Perlman", "Failed", "danger"],
];
const max: Fixture = {
  ...JSON.parse(JSON.stringify(en)),
  orders: { ...en.orders, rows: rows(maxRows, true), tabs: [{ value: "all", label: "All" }, { value: "open", label: "Open" }, { value: "refunded", label: "Refunded" }, { value: "paid", label: "Paid" }, { value: "failed", label: "Failed" }] },
  texts: [],
};


const deMax: Fixture = {
  ...JSON.parse(JSON.stringify(de)),
  orders: {
    ...de.orders,
    tabs: [
      { value: "all", label: "Alle Bestellungen" },
      { value: "open", label: "Offene Bestellungen" },
      { value: "refunded", label: "Erstattete Bestellungen" },
      { value: "pending", label: "Unbearbeitete Aufträge" },
      { value: "cancelled", label: "Stornierte Aufträge" },
    ],
    searchLabel: "Umsatzsteuer-Identifikationsnummer",
    searchValue: "Musterstraße 123, 10115 Berlin, Deutschland",
    statusLabel: "Bestellstatus auswählen",
    statusOptions: [{ value: "all", label: "Vereinigtes Königreich" }, { value: "open", label: "Erstattungsanträge" }, { value: "refunded", label: "Deutschland" }],
    exportLabel: "Einstellungen speichern",
    caption: "Alle Bestellungen des laufenden Geschäftsjahres",
    rows: rows([["Umsatzsteuer-Identifikationsnummer", "Zurückerstattet", "info"], ["Maximilian Mustermann", "In Bearbeitung", "warning"], ["Fehlgeschlagene Zahlung", "Fehlgeschlagen", "danger"]], true),
  },
  settings: {
    ...de.settings,
    cards: [
      { title: "Umsatzsteuer-Identifikationsnummer und Rechnungsadresse", body: "Diese Angaben erscheinen auf jeder Rechnung und müssen mit dem Handelsregister übereinstimmen.", fields: [{ label: "Umsatzsteuer-Identifikationsnummer", value: "DE123456789" }, { label: "Vollständige Rechnungsadresse", value: "Musterstraße 123, 10115 Berlin, Deutschland" }] },
      { title: "Benachrichtigungseinstellungen für das Konto", body: "Wählen Sie, welche Zusammenfassungen wir Ihnen senden.", fields: [{ label: "E-Mail-Adresse für Benachrichtigungen", value: "ada@example.com" }] },
    ],
    notificationsTitle: "Benachrichtigungseinstellungen",
    termsTitle: "Allgemeine Geschäftsbedingungen",
    countryLabel: "Land der Rechnungsstellung",
    countryOptions: [{ value: "gb", label: "Vereinigtes Königreich" }, { value: "de", label: "Deutschland" }],
    switches: [{ label: "Wöchentliche Zusammenfassung aller Aktivitäten", checked: true }, { label: "Produkt-Updates und Ankündigungen", checked: false }],
    terms: { label: "Ich akzeptiere die allgemeinen Geschäftsbedingungen", description: "Sie können diese Einstellung jederzeit in Ihrem Konto ändern.", checked: true },
    actions: { save: "Einstellungen speichern", cancel: "Abbrechen", delete: "Konto endgültig löschen" },
  },
  texts: [],
};

const empty: Fixture = {
  ...JSON.parse(JSON.stringify(en)),
  orders: { ...en.orders, rows: [], empty: { title: "No orders yet", body: "When you make a sale, it shows here.", actionLabel: "Create order" } },
  texts: [],
};

for (const f of [en, de, ar, max, empty, deMax]) f.texts = collect(f);

export const FIXTURES: Record<string, Fixture> = { en, de, ar, max, empty, demax: deMax };
export function getFixture(name: string): Fixture {
  return FIXTURES[name] ?? FIXTURES.en;
}
