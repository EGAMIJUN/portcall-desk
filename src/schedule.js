// Husbanding task template and date helpers (pure functions, no Forge imports).
// Offsets are hours relative to the vessel's ETA or ETD. They are sensible defaults
// for a Japanese port call and are meant to be edited per port / per agency.

export const TZ = 'Asia/Tokyo';

export const TEMPLATE = [
  // Pre-arrival
  { id: 'entry-notice', phase: 'Pre-arrival', anchor: 'ETA', hours: -24, ja: '入港届の提出', en: 'Submit port entry notification',
    note: 'Notify the port authority (入港届). Confirm form and deadline with the port authority.' },
  { id: 'customs-pre', phase: 'Pre-arrival', anchor: 'ETA', hours: -24, ja: '税関への入港前手続 (NACCS)', en: 'Customs pre-arrival filing via NACCS',
    note: 'File the arrival-related customs notices through NACCS.' },
  { id: 'quarantine', phase: 'Pre-arrival', anchor: 'ETA', hours: -24, ja: '検疫の事前通報', en: 'Quarantine pre-notification',
    note: 'Maritime declaration of health and quarantine notice to the quarantine station.' },
  { id: 'immigration', phase: 'Pre-arrival', anchor: 'ETA', hours: -24, ja: '入管へ乗員名簿・上陸許可の準備', en: 'Immigration: crew list and shore-leave applications',
    note: 'Prepare the crew and passenger lists and any landing / shore-leave applications.' },
  { id: 'berth', phase: 'Pre-arrival', anchor: 'ETA', hours: -36, ja: '着岸バース・時刻の確定', en: 'Confirm berth and berthing time',
    note: 'Confirm berth, berthing time and cargo plan with the terminal.' },
  { id: 'pilot-in', phase: 'Pre-arrival', anchor: 'ETA', hours: -12, ja: '水先人の手配(入港)', en: 'Book pilot (inbound)',
    note: 'Book the pilot for arrival; share ETA with the pilot station.' },
  { id: 'tug-in', phase: 'Pre-arrival', anchor: 'ETA', hours: -12, ja: '引船の手配(入港)', en: 'Book tugs (inbound)',
    note: 'Book tugs for berthing.' },
  { id: 'line-in', phase: 'Pre-arrival', anchor: 'ETA', hours: -6, ja: '綱取りの手配', en: 'Arrange line handlers',
    note: 'Arrange line handlers (mooring crew) at the berth.' },
  { id: 'pda', phase: 'Pre-arrival', anchor: 'ETA', hours: -72, ja: '前払見積(PDA)の送付・入金確認', en: 'Send pro-forma disbursement account (PDA) and confirm funds',
    note: 'Send the PDA to the principal and confirm that the advance has arrived.' },
  { id: 'isps', phase: 'Pre-arrival', anchor: 'ETA', hours: -24, ja: '船舶保安情報の通報 (ISPS)', en: 'Ship security pre-arrival notification (ISPS)',
    note: 'Report security level, ISSC and last port calls before arrival.' },
  { id: 'manifest-in', phase: 'Pre-arrival', anchor: 'ETA', hours: -24, ja: '積荷目録(マニフェスト)の提出', en: 'File the inbound cargo manifest',
    note: 'Collect B/L data from the carrier and file the manifest.' },
  { id: 'dg', phase: 'Pre-arrival', anchor: 'ETA', hours: -24, ja: '危険物の荷役許可・届出', en: 'Dangerous goods handling permit and notification',
    note: 'Skip if the vessel carries no dangerous goods. Confirm DG list with the master and terminal.' },
  { id: 'harbour-master', phase: 'Pre-arrival', anchor: 'ETA', hours: -24, ja: '港長への入港・停泊場所の届出・許可', en: 'Harbour master notification and anchorage / berth permission',
    note: 'Arrival notice, anchorage or berth designation and any night-entry permission required by the harbour master.' },
  { id: 'dues', phase: 'Pre-arrival', anchor: 'ETA', hours: -24, ja: '入港料・岸壁使用料の申請', en: 'Apply for port dues and berth usage',
    note: 'Apply for port dues and quay / berth usage with the port administrator.' },
  { id: 'ballast', phase: 'Pre-arrival', anchor: 'ETA', hours: -24, ja: 'バラスト水の報告', en: 'Ballast water report',
    note: 'Collect the ballast water reporting form and check exchange / treatment records.' },
  { id: 'sanitation', phase: 'Pre-arrival', anchor: 'ETA', hours: -24, ja: '船舶衛生証明(SSCC)の有効期限確認', en: 'Check ship sanitation certificate (SSCC) validity',
    note: 'Arrange inspection or extension if the certificate expires during the call.' },
  { id: 'stores-decl', phase: 'Pre-arrival', anchor: 'ETA', hours: -24, ja: '船用品(ストア)の税関申告', en: "Ship's stores declaration to customs",
    note: "Collect the ship's stores list (bonded stores, tobacco, alcohol) and declare it to customs." },
  { id: 'waste-notice', phase: 'Pre-arrival', anchor: 'ETA', hours: -24, ja: '廃棄物の事前通報', en: 'Advance waste notification',
    note: 'Report waste and slops on board and what will be delivered ashore before arrival.' },
  { id: 'launch', phase: 'Pre-arrival', anchor: 'ETA', hours: -6, ja: '通船・交通船・車両の手配', en: 'Arrange launch boat and transport',
    note: 'Launch boat or car for officials, agent attendance and crew movements.' },
  // In port
  { id: 'officials', phase: 'In port', anchor: 'ETA', hours: 2, ja: '検疫・入管・税関の臨船対応', en: 'Receive quarantine, immigration and customs officers',
    note: 'Meet and guide the officers on board; hand over documents.' },
  { id: 'cargo-liaison', phase: 'In port', anchor: 'ETA', hours: 2, ja: '荷役開始の調整', en: 'Coordinate start of cargo operations',
    note: 'Coordinate with the terminal and stevedores; confirm working hours.' },
  { id: 'bunker', phase: 'In port', anchor: 'ETA', hours: 6, ja: '燃料(バンカー)の手配', en: 'Arrange bunkering',
    note: 'Confirm quantity, supplier and timing with the master / chief engineer.' },
  { id: 'provisions', phase: 'In port', anchor: 'ETA', hours: 6, ja: '食料・清水(真水)・船用品の手配', en: 'Arrange provisions, fresh water and ship stores',
    note: 'Collect the requisition and arrange delivery alongside.' },
  { id: 'crew-change', phase: 'In port', anchor: 'ETA', hours: 12, ja: '船員交代・病院等の手配', en: 'Crew change and medical arrangements',
    note: 'Transport, hotel and travel for sign-on / sign-off; hospital if needed.' },
  { id: 'waste', phase: 'In port', anchor: 'ETA', hours: 12, ja: '廃棄物・スロップ処理の手配', en: 'Arrange garbage and slop disposal',
    note: 'Arrange licensed contractors for disposal.' },
  { id: 'attendance', phase: 'In port', anchor: 'ETA', hours: 0, ja: '代理店の乗船・NOR受領・書類受け取り', en: 'Agent attendance on board, NOR and ship documents',
    note: 'Board on arrival, accept the notice of readiness and collect certificates and crew documents.' },
  { id: 'cash-mail', phase: 'In port', anchor: 'ETA', hours: 6, ja: '船長への現金・郵便物の受け渡し', en: 'Cash to master and ship mail',
    note: 'Deliver cash to master and mail / parcels; get receipts.' },
  { id: 'repairs', phase: 'In port', anchor: 'ETA', hours: 12, ja: '修理・検査・サーベイの手配', en: 'Arrange repairs, inspections and surveys',
    note: 'Arrange workshops, class or flag surveyors and port state control follow-up if requested.' },
  // Departure
  { id: 'manifest-out', phase: 'Departure', anchor: 'ETD', hours: -12, ja: '出港時の積荷目録・船積み書類の提出', en: 'File outbound manifest and shipping documents',
    note: 'File the outbound manifest and loading documents before departure.' },
  { id: 'docs-out', phase: 'Departure', anchor: 'ETD', hours: -12, ja: '出港書類・立替費用の確認', en: 'Prepare departure documents and check disbursements',
    note: 'Collect invoices and confirm costs with the principal.' },
  { id: 'clear-out', phase: 'Departure', anchor: 'ETD', hours: -6, ja: '税関・入管の出港手続', en: 'Customs and immigration departure clearance',
    note: 'Complete departure clearance with customs and immigration.' },
  { id: 'pilot-out', phase: 'Departure', anchor: 'ETD', hours: -4, ja: '水先人の手配(出港)', en: 'Book pilot (outbound)',
    note: 'Book the pilot for departure.' },
  { id: 'tug-out', phase: 'Departure', anchor: 'ETD', hours: -4, ja: '引船の手配(出港)', en: 'Book tugs (outbound)',
    note: 'Book tugs for unberthing.' },
  { id: 'dep-notice', phase: 'Departure', anchor: 'ETD', hours: -2, ja: '出港届の提出', en: 'Submit departure notification',
    note: 'Notify the port authority of departure.' },
  // Post departure
  { id: 'next-port', phase: 'Post-departure', anchor: 'ETD', hours: 2, ja: '出港報告・次港代理店への連絡', en: 'Departure report and handover to next port agent',
    note: 'Send the departure report (ATD, draft, ROB) to the principal and the next port agent.' },
  { id: 'sof-da', phase: 'Post-departure', anchor: 'ETD', hours: 24, ja: 'SOF・最終精算(DA)の作成', en: 'Finalize statement of facts and disbursement account',
    note: 'Send SOF and the final disbursement account to the principal.' },
];

// Actual times of a port call, shared with everyone who works on it (like a port's timestamp feed).
export const EVENTS = [
  { id: 'eosp', ja: '入港・到着(ATA)', en: 'Arrived (ATA / end of sea passage)' },
  { id: 'anchored', ja: '錨泊', en: 'Anchored' },
  { id: 'pob-in', ja: '水先人乗船(入港)', en: 'Pilot on board (inbound)' },
  { id: 'all-fast', ja: '着岸(オールファスト)', en: 'All fast (berthed)' },
  { id: 'nor', ja: 'NOR通知', en: 'Notice of readiness tendered' },
  { id: 'free-pratique', ja: '検疫許可', en: 'Free pratique granted' },
  { id: 'cargo-start', ja: '荷役開始', en: 'Cargo operations started' },
  { id: 'cargo-end', ja: '荷役終了', en: 'Cargo operations completed' },
  { id: 'pob-out', ja: '水先人乗船(出港)', en: 'Pilot on board (outbound)' },
  { id: 'departed', ja: '出港(ATD)', en: 'Departed (ATD / last line)' },
];

export function findEvent(input) {
  const v = String(input || '').trim().toLowerCase();
  if (!v) return null;
  return EVENTS.find((e) => e.id === v || e.en.toLowerCase() === v || e.ja === String(input).trim())
    || EVENTS.find((e) => e.en.toLowerCase().startsWith(v) || v.includes(e.id));
}

export const DEFAULT_STAY_HOURS = 48;
const HOUR = 3600 * 1000;

/** Parse "2026-11-12T09:00" / "2026-11-12 09:00" (taken as JST) or any ISO string with Z / offset. */
export function parseWhen(input) {
  if (input === undefined || input === null) return null;
  const s = String(input).trim();
  if (!s) return null;
  const m = s.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(:\d{2})?$/);
  const d = new Date(m ? `${m[1]}T${m[2]}${m[3] || ':00'}+09:00` : s);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function defaultEtd(eta) {
  return new Date(eta.getTime() + DEFAULT_STAY_HOURS * HOUR);
}

export function dueFor(item, eta, etd) {
  const base = item.anchor === 'ETD' ? etd : eta;
  return new Date(base.getTime() + item.hours * HOUR);
}

function parts(date) {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  const o = {};
  for (const p of f.formatToParts(date)) o[p.type] = p.value;
  return o;
}

export const fmtDate = (date) => { const p = parts(date); return `${p.year}-${p.month}-${p.day}`; };
export const fmtDateTime = (date) => { const p = parts(date); return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`; };

export const epicSummary = (vessel, eta) => `Port Call: ${vessel} (ETA ${fmtDateTime(eta)} JST)`;
export const taskSummary = (item) => `[${item.phase}] ${item.ja} / ${item.en}`;
export const taskLabel = (item) => `pc-${item.id}`;
export const templateByLabel = (label) => TEMPLATE.find((t) => taskLabel(t) === label);

export function parseEpicSummary(summary) {
  const m = String(summary || '').match(/^Port Call: (.*) \(ETA (\d{4}-\d{2}-\d{2} \d{2}:\d{2}) JST\)$/);
  return m ? { vessel: m[1], eta: m[2] } : null;
}
