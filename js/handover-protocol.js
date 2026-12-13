/* Optional paper protocol. Uses only the existing authenticated booking snapshot. */
(function (root) {
  'use strict';
  const labels = {
    cs: ['Předávací protokol','Předávací a přebírací protokol','Číslo rezervace','Číslo nabídky','Předmět pronájmu','Pronajímatel','Nájemce','Plánované předání','Plánované vrácení','Cena pronájmu','Servisní poplatek Rentulo','Celkem uhrazeno','Předání předmětu','Vrácení předmětu','Skutečné datum a čas','Stav předmětu a příslušenství, závady a poznámky','Podpis pronajímatele','Podpis nájemce','Tisk / uložit jako PDF','Okno protokolu se nepodařilo otevřít. Povolte vyskakovací okna.','Dobrovolný dokument. Nenahrazuje potvrzení předání PIN kódem ani potvrzení vrácení v Rentulo.'],
    sk: ['Preberací protokol','Preberací a odovzdávací protokol','Číslo rezervácie','Číslo ponuky','Predmet prenájmu','Prenajímateľ','Nájomca','Plánované odovzdanie','Plánované vrátenie','Cena prenájmu','Servisný poplatok Rentulo','Celkovo uhradené','Odovzdanie predmetu','Vrátenie predmetu','Skutočný dátum a čas','Stav predmetu a príslušenstva, poškodenia a poznámky','Podpis prenajímateľa','Podpis nájomcu','Tlač / uložiť ako PDF','Okno protokolu sa nepodarilo otvoriť. Povoľte vyskakovacie okná.','Dobrovoľný dokument. Nenahrádza potvrdenie prevzatia PIN kódom ani potvrdenie vrátenia v Rentulo.'],
    en: ['Handover form','Rental handover and return form','Reservation number','Listing number','Rental item','Owner','Renter','Scheduled handover','Scheduled return','Rental price','Rentulo service fee','Total paid','Item handover','Item return','Actual date and time','Item and accessory condition, defects and notes','Owner signature','Renter signature','Print / save as PDF','Could not open the form. Allow pop-up windows.','Optional document. It does not replace PIN handover confirmation or return confirmation in Rentulo.'],
    de: ['Übergabeprotokoll','Übergabe- und Rückgabeprotokoll','Reservierungsnummer','Angebotsnummer','Mietgegenstand','Vermieter','Mieter','Geplante Übergabe','Geplante Rückgabe','Mietpreis','Rentulo-Servicegebühr','Insgesamt bezahlt','Übergabe des Gegenstands','Rückgabe des Gegenstands','Tatsächliches Datum und Uhrzeit','Zustand des Gegenstands und Zubehörs, Mängel und Anmerkungen','Unterschrift Vermieter','Unterschrift Mieter','Drucken / als PDF speichern','Das Protokollfenster konnte nicht geöffnet werden. Bitte Pop-ups zulassen.','Freiwilliges Dokument. Es ersetzt weder die Übergabebestätigung per PIN noch die Rückgabebestätigung in Rentulo.'],
    pl: ['Protokół przekazania','Protokół przekazania i zwrotu','Numer rezerwacji','Numer oferty','Przedmiot najmu','Wynajmujący','Najemca','Planowane przekazanie','Planowany zwrot','Cena najmu','Opłata serwisowa Rentulo','Łącznie zapłacono','Przekazanie przedmiotu','Zwrot przedmiotu','Faktyczna data i godzina','Stan przedmiotu i akcesoriów, uszkodzenia i uwagi','Podpis wynajmującego','Podpis najemcy','Drukuj / zapisz jako PDF','Nie udało się otworzyć protokołu. Zezwól na wyskakujące okna.','Dokument dobrowolny. Nie zastępuje potwierdzenia przekazania kodem PIN ani potwierdzenia zwrotu w Rentulo.']
  };
  const returnLabels = {
    cs: ['Protokol o vrácení','Aktuální údaje zahrnují zaplacená prodloužení. Při prodloužení není nutné protokol znovu podepisovat. Dobrovolný dokument. Nenahrazuje potvrzení vrácení v Rentulo.'],
    sk: ['Protokol o vrátení','Aktuálne údaje zahŕňajú zaplatené predĺženia. Pri predĺžení nie je potrebné protokol znova podpisovať. Dobrovoľný dokument. Nenahrádza potvrdenie vrátenia v Rentulo.'],
    en: ['Return form','Current details include paid extensions. No new signature is required when extending the rental. Optional document. It does not replace return confirmation in Rentulo.'],
    de: ['Rückgabeprotokoll','Die aktuellen Angaben enthalten bezahlte Verlängerungen. Bei einer Verlängerung ist keine erneute Unterschrift erforderlich. Freiwilliges Dokument. Es ersetzt nicht die Rückgabebestätigung in Rentulo.'],
    pl: ['Protokół zwrotu','Aktualne dane uwzględniają opłacone przedłużenia. Przedłużenie nie wymaga ponownego podpisania protokołu. Dokument dobrowolny. Nie zastępuje potwierdzenia zwrotu w Rentulo.']
  };
  function copy(lang) { return labels[lang] || labels.cs; }
  function returnCopy(lang) { return returnLabels[lang] || returnLabels.cs; }
  function label(lang, status) { return status === 'picked_up' ? returnCopy(lang)[0] : copy(lang)[0]; }
  function esc(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]); }
  function canPrint(r, ownerId) {
    return Boolean(r && ownerId && r.ownerId === ownerId && r.contactVisibleAfterPayment === true && ['paid','picked_up'].includes(r.status));
  }
  function build(r, lang) {
    const l = copy(lang);
    const returnOnly = r.status === 'picked_up';
    const heading = returnOnly ? returnCopy(lang)[0] : l[1];
    const footer = returnOnly ? returnCopy(lang)[1] : l[20];
    const locale = ({cs:'cs-CZ',sk:'sk-SK',en:'en-GB',de:'de-DE',pl:'pl-PL'})[lang] || 'cs-CZ';
    const money = n => new Intl.NumberFormat(locale,{style:'currency',currency:'CZK',maximumFractionDigits:2}).format(n);
    const term = d => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d)); return (m ? `${m[3]}.${m[2]}.${m[1]}` : String(d || '—')) + ' ' + String(r.pickupTime || '').slice(0,5); };
    const field = (k,v) => `<div class="field"><span>${esc(l[k])}</span><strong>${esc(v || '—')}</strong></div>`;
    const section = (k, number) => `<section><h2>${number ? number + '. ' : ''}${esc(l[k])}</h2><p>${esc(l[14])}: ________________________________________</p><p>${esc(l[15])}:</p><div class="lines"><div></div><div></div><div></div></div><div class="sign"><div>${esc(l[16])}</div><div>${esc(l[17])}</div></div></section>`;
    const rental = r.feePayer === 'renter' ? r.ownerPayout : r.totalPrice;
    return `<!doctype html><html lang="${esc(Object.hasOwn(labels,lang)?lang:'cs')}"><head><meta charset="utf-8"><title>${esc(heading)} – ${esc(r.reservationNumber)}</title><style>
      @page{size:A4;margin:14mm}*{box-sizing:border-box}body{font:11pt Arial,sans-serif;color:#202729;line-height:1.35;margin:0}main{max-width:182mm;margin:auto;padding:8mm 0}header{border-bottom:2px solid #222;padding-bottom:3mm;margin-bottom:4mm}.brand{font-size:20pt;font-weight:bold}h1{font-size:17pt;margin:2mm 0 0}h2{font-size:13pt;margin:0 0 3mm}.fields{display:grid;grid-template-columns:1fr 1fr;gap:3mm 6mm}.field{min-width:0;overflow-wrap:anywhere}.field span{display:block;color:#444;font-size:9pt}.field strong{font-size:11pt}section{border-top:1px solid #888;margin-top:5mm;padding-top:4mm;break-inside:avoid}p{margin:2mm 0}.lines div{height:8mm;border-bottom:1px solid #aaa}.sign{display:grid;grid-template-columns:1fr 1fr;gap:12mm;margin-top:14mm}.sign div{border-top:1px solid #555;padding-top:2mm;text-align:center;font-size:9pt}footer{margin-top:5mm;font-size:9pt;color:#444}button{padding:10px 18px;font:inherit;cursor:pointer}@media screen{body{padding:16px;background:#eee}main{background:white;padding:10mm;box-shadow:0 1px 5px #aaa}.toolbar{margin:0 auto 12px;max-width:182mm}}@media print{.toolbar{display:none}main{max-width:none;padding:0}}
      </style></head><body><div class="toolbar"><button type="button" id="print">${esc(l[18])}</button></div><main><header><div class="brand">Rentulo</div><h1>${esc(heading)}</h1></header><div class="fields">${field(2,r.reservationNumber)}${field(3,r.offerNumber)}${field(4,r.offerName)}${field(9,money(rental))}${field(5,r.ownerName)}${field(6,r.renterName)}${field(7,term(r.startDate))}${field(8,term(r.endDate))}${r.feePayer==='renter'?field(10,money(r.platformFeeAmount))+field(11,money(r.totalPrice)):''}</div>${returnOnly ? section(13) : section(12,1)+section(13,2)}<footer>${esc(footer)}<p>www.rentulo.com</p></footer></main></body></html>`;
  }
  function open(r, ownerId, lang) {
    if (!canPrint(r, ownerId)) return false;
    const popup = root.open('', '_blank');
    if (!popup) { root.alert(copy(lang)[19]); return false; }
    popup.opener = null;
    popup.document.open();
    popup.document.write(build(r,lang));
    popup.document.close();
    popup.document.getElementById('print').addEventListener('click', () => popup.print());
    popup.focus();
    return true;
  }
  const api = { canPrint, build, open, label };
  root.RentuloHandoverProtocol = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
