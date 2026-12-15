// Fixture localization for the component rows (plan 3.6: German fixtures at
// each slot's maxLength; Arabic for RTL; max data fills count slots). The same
// per-slot-kind table applies to every component and every site, sized to the
// component's own manifest limit, so nothing is tuned to one string.
export type Locale = "en" | "de" | "ar" | "max";

const DE: Record<string, string> = {
  label: "Einstellungen für Benachrichtigungen und Kontodaten, die für alle Benutzer gelten und jederzeit geändert werden können",
  title: "Benachrichtigungen und Kontoeinstellungen für das gesamte Team und alle verbundenen Geräte",
  body: "Diese Einstellungen gelten für alle Benutzer und alle verbundenen Geräte und können jederzeit geändert werden; Änderungen werden sofort übernommen und in der Bestellübersicht angezeigt.",
  caption: "Bestellungen des laufenden Geschäftsjahres mit allen Erstattungen und offenen Posten",
  tab: "Offene Bestellungen und Erstattungen",
  option: "Vereinigtes Königreich und Nordirland",
  description: "Sie können diese Einstellung jederzeit ändern oder vollständig zurücksetzen",
  value: "Musterstraße 123, 10115 Berlin, Deutschland",
  help: "Wir verwenden diese Angabe ausschließlich für Rechnungen und Belege",
  error: "Bitte geben Sie einen gültigen Wert ein, bevor Sie fortfahren",
  actionLabel: "Bestellung jetzt erstellen",
};

const AR: Record<string, string> = {
  label: "إعدادات الإشعارات وبيانات الحساب التي تنطبق على جميع المستخدمين ويمكن تغييرها في أي وقت",
  title: "الإشعارات وإعدادات الحساب للفريق بأكمله ولجميع الأجهزة المتصلة",
  body: "تنطبق هذه الإعدادات على جميع المستخدمين وجميع الأجهزة المتصلة ويمكن تغييرها في أي وقت؛ تُطبَّق التغييرات فورًا وتظهر في قائمة الطلبات.",
  caption: "طلبات السنة المالية الحالية مع جميع المبالغ المستردة والبنود المفتوحة",
  tab: "الطلبات المفتوحة والمبالغ المستردة",
  option: "المملكة المتحدة وأيرلندا الشمالية",
  description: "يمكنك تغيير هذا الإعداد في أي وقت أو إعادة تعيينه بالكامل",
  value: "شارع المثال ١٢٣، برلين، ألمانيا",
  help: "نستخدم هذه المعلومة للفواتير والإيصالات فقط",
  error: "يرجى إدخال قيمة صالحة قبل المتابعة",
  actionLabel: "إنشاء الطلب الآن",
};

/** Exactly `n` code points: slice a long phrase, or repeat a filler to reach it. */
function toLength(base: string, n: number): string {
  const chars = [...base];
  if (chars.length >= n) return chars.slice(0, n).join("");
  const filler = /[؀-ۿ]/.test(base) ? " و" : " und";
  let out = base;
  while ([...out].length < n) out += filler;
  return [...out].slice(0, n).join("");
}

/** Localize one text slot to its manifest maxLength. `max` keeps English and only fills counts. */
export function localizeSlot(slot: string, original: string, maxLength: number | undefined, locale: Locale): string {
  if (locale === "en" || locale === "max") return original;
  const base = (locale === "de" ? DE : AR)[slot] ?? original;
  return maxLength ? toLength(base, maxLength) : base;
}

/** How many items a count slot gets in this locale. `max` fills to the manifest max. */
export function countFor(locale: Locale, max: number): number {
  return locale === "max" ? max : Math.min(3, max);
}
