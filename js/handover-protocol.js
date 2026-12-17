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
  // A nickname is not a full name on a document intended for signatures.
  function printableRenterName(value) {
    const name = String(value || '').trim().replace(/\s+/g, ' ');
    return name.split(/\s+/).filter(Boolean).length >= 2 ? name : '__________________________________';
  }
  const accessoriesText = {
    cs: ['Příslušenství a komponenty', 'Součást / příslušenství', 'Počet', 'Stav při předání', 'Stav při vrácení', 'Výrobní číslo / označení', 'Místo předání a vrácení'],
    sk: ['Príslušenstvo a komponenty', 'Súčasť / príslušenstvo', 'Počet', 'Stav pri odovzdaní', 'Stav pri vrátení', 'Výrobné číslo / označenie', 'Miesto odovzdania a vrátenia'],
    en: ['Accessories and components', 'Part / accessory', 'Qty', 'Handover condition', 'Return condition', 'Serial number / model', 'Handover and return location'],
    de: ['Zubehör und Komponenten', 'Teil / Zubehör', 'Anzahl', 'Zustand bei Übergabe', 'Zustand bei Rückgabe', 'Seriennummer / Modell', 'Übergabe- und Rückgabeort'],
    pl: ['Akcesoria i elementy', 'Element / akcesorium', 'Liczba', 'Stan przy przekazaniu', 'Stan przy zwrocie', 'Numer seryjny / model', 'Miejsce przekazania i zwrotu']
  };
  function accessoryCopy(lang) { return accessoriesText[lang] || accessoriesText.cs; }
  function pickupLocation(r) {
    const full = String(r.pickupFullAddress || '').trim();
    if (full) return full;
    const street = String(r.pickupStreet || '').trim();
    const city = String(r.pickupCity || r.city || '').trim();
    const postal = String(r.pickupPostalCode || '').trim();
    return [street, [postal, city].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  }
  function accessoriesTable(r, lang) {
    const t = accessoryCopy(lang);
    // Current offers contain a free-text description, not a structured list of
    // accessories. Never infer parts or quantities from that description.
    const items = Array.isArray(r.accessories) ? r.accessories.slice(0, 8) : [];
    const count = Math.max(4, items.length);
    const rows = Array.from({length: count}, (_, i) => {
      const item = items[i] || {};
      return `<tr><td>${esc(item.name || '')}</td><td>${esc(item.quantity || '')}</td><td>${esc(item.handoverCondition || '')}</td><td>${esc(item.returnCondition || '')}</td></tr>`;
    }).join('');
    return `<section class="accessories"><h2>${esc(t[0])}</h2><table><thead><tr>${[t[1],t[2],t[3],t[4]].map(label => `<th>${esc(label)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></section>`;
  }
  function formatBookingTerm(r, date, locale) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || ''));
    const day = match ? `${match[3]}.${match[2]}.${match[1]}` : String(date || '—');
    return `${day} ${String(r.pickupTime || '').slice(0,5)}`.trim();
  }
  function moneyFormatter(locale) {
    return n => new Intl.NumberFormat(locale, {style:'currency',currency:'CZK',maximumFractionDigits:2}).format(Number(n) || 0);
  }
  function rentalAmount(r) { return r.feePayer === 'renter' ? Number(r.ownerPayout || 0) : Number(r.totalPrice || 0); }
  function contractLabel(lang) {
    return ({cs:'Nájemní smlouva (CZ)',sk:'Nájomná zmluva (CZ)',en:'Rental agreement (CZ)',de:'Mietvertrag (CZ)',pl:'Umowa najmu (CZ)'})[lang] || 'Nájemní smlouva (CZ)';
  }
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
    const extra = accessoryCopy(lang);
    const location = pickupLocation(r);
    const rental = r.feePayer === 'renter' ? r.ownerPayout : r.totalPrice;
    return `<!doctype html><html lang="${esc(Object.hasOwn(labels,lang)?lang:'cs')}"><head><meta charset="utf-8"><title>${esc(heading)} – ${esc(r.reservationNumber)}</title><style>
      @page{size:A4;margin:12mm}*{box-sizing:border-box}body{font:10.2pt Arial,sans-serif;color:#202729;line-height:1.28;margin:0}main{max-width:186mm;margin:auto;padding:5mm 0}header{border-bottom:2px solid #222;padding-bottom:2mm;margin-bottom:3mm}.brand{font-size:18pt;font-weight:bold}h1{font-size:15pt;margin:1.5mm 0 0}h2{font-size:11.2pt;margin:0 0 2mm}.fields{display:grid;grid-template-columns:1fr 1fr;gap:2.4mm 6mm}.field{min-width:0;overflow-wrap:anywhere}.field span{display:block;color:#444;font-size:8.5pt}.field strong{font-size:10pt}.item{margin:0 0 3mm;padding:2.5mm 3mm;border:1px solid #777;background:#f8f8f8}.item-label{display:block;font-size:8.5pt;color:#444}.item-name{font-size:14pt;font-weight:bold;overflow-wrap:anywhere}.item-serial{margin-top:2mm;font-size:9pt}section{border-top:1px solid #888;margin-top:3mm;padding-top:2.5mm;break-inside:avoid}p{margin:2mm 0}.lines div{height:6mm;border-bottom:1px solid #aaa}.sign{display:grid;grid-template-columns:1fr 1fr;gap:12mm;margin-top:9mm}.sign div{border-top:1px solid #555;padding-top:1.5mm;text-align:center;font-size:8.5pt}footer{margin-top:3mm;font-size:8pt;color:#444}button{padding:10px 18px;font:inherit;cursor:pointer}.accessories table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:9pt}.accessories th{border:1px solid #888;text-align:left;background:#f0f0f0;padding:2mm}.accessories td{border:1px solid #aaa;height:7mm;padding:2mm;overflow-wrap:anywhere}.accessories th:first-child{width:40%}.accessories th:nth-child(2){width:11%}.accessories th:nth-child(3),.accessories th:nth-child(4){width:24.5%}@media screen{body{padding:16px;background:#eee}main{background:white;padding:8mm;box-shadow:0 1px 5px #aaa}.toolbar{margin:0 auto 12px;max-width:186mm}}@media print{.toolbar{display:none}main{max-width:none;padding:0}body{font-size:9.8pt;line-height:1.24}.sign{margin-top:7mm}.lines div{height:5mm}section{margin-top:2.5mm}}
      </style></head><body><div class="toolbar"><button type="button" id="print">${esc(l[18])}</button></div><main><header><div class="brand">Rentulo</div><h1>${esc(heading)}</h1></header><div class="item"><span class="item-label">${esc(l[4])}</span><div class="item-name">${esc(r.offerName || '—')}</div><div class="item-serial">${esc(extra[5])}: ${esc(r.serialNumber || '__________________________________')}</div></div><div class="fields">${field(2,r.reservationNumber)}${field(3,r.offerNumber)}${field(5,r.ownerName)}${field(6,printableRenterName(r.renterName))}${field(7,term(r.startDate))}${field(8,term(r.endDate))}${field(9,money(rental))}${r.feePayer==='renter'?field(10,money(r.platformFeeAmount))+field(11,money(r.totalPrice)):''}${location?`<div class="field"><span>${esc(extra[6])}</span><strong>${esc(location)}</strong></div>`:''}</div>${accessoriesTable(r,lang)}${returnOnly ? section(13) : section(12,1)+section(13,2)}<footer>${esc(footer)} · www.rentulo.com</footer></main></body></html>`;
  }
  function contractBuild(r) {
    // Czech-language voluntary paper summary of the already agreed rental.
    // For historical owner-paid reservations, do not add a renter service fee.
    const money = moneyFormatter('cs-CZ');
    const fmt = date => formatBookingTerm(r, date, 'cs-CZ');
    const rental = rentalAmount(r);
    const location = pickupLocation(r);
    const optional = value => esc(value || '____________________________');
    const field = (name,value) => `<div class="field"><span>${esc(name)}</span><strong>${optional(value)}</strong></div>`;
    const fee = r.feePayer === 'renter' ? `<p>Servisní poplatek platformy Rentulo: <strong>${esc(money(r.platformFeeAmount))}</strong>. Celková částka uhrazená nájemcem: <strong>${esc(money(r.totalPrice))}</strong>.</p>` : '<p>Celková částka uhrazená nájemcem odpovídá sjednanému nájemnému; případný poplatek platformy se u této starší rezervace nepřičítá.</p>';
    const contact = [r.renterEmail,r.renterPhone].filter(Boolean).join(' · ');
    const ownerContact = [r.ownerEmail,r.ownerPhone].filter(Boolean).join(' · ');
    return `<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>Nájemní smlouva – ${esc(r.reservationNumber)}</title><style>
      @page{size:A4;margin:13mm}*{box-sizing:border-box}body{font:9.8pt Arial,sans-serif;color:#202729;line-height:1.33;margin:0}main{max-width:182mm;margin:auto;padding:3mm 0}header{border-bottom:2px solid #222;padding-bottom:2mm;margin-bottom:3mm}.brand{font-size:18pt;font-weight:bold}h1{font-size:15pt;margin:1mm 0 0}small{font-size:8.5pt;color:#555}.fields{display:grid;grid-template-columns:1fr 1fr;gap:2.5mm 7mm;margin-bottom:3mm}.field{overflow-wrap:anywhere}.field span{display:block;font-size:8.5pt;color:#444}.field strong{font-size:10pt}section{break-inside:avoid;margin:2.5mm 0}h2{font-size:11pt;margin:0 0 1.5mm}p{margin:1.2mm 0;text-align:justify}.item{padding:2.5mm 3mm;border:1px solid #888;background:#f7f7f7;margin-bottom:3mm;font-size:12pt;font-weight:bold;overflow-wrap:anywhere}.sign{display:grid;grid-template-columns:1fr 1fr;gap:14mm;margin-top:12mm}.sign div{border-top:1px solid #666;padding-top:2mm;text-align:center;font-size:9pt}footer{margin-top:6mm;color:#555;font-size:8pt}button{padding:10px 18px;font:inherit;cursor:pointer}@media screen{body{padding:16px;background:#eee}main{background:#fff;padding:12mm;box-shadow:0 1px 5px #aaa}.toolbar{max-width:178mm;margin:0 auto 12px}}@media print{.toolbar{display:none}main{max-width:none;padding:0}}
    </style></head><body><div class="toolbar"><button type="button" id="print">Tisk / uložit jako PDF</button></div><main><header><div class="brand">Rentulo</div><h1>NÁJEMNÍ SMLOUVA O MOVITÉ VĚCI</h1><small>Dobrovolný tiskový záznam ujednání existující rezervace · § 2201 a násl. občanského zákoníku</small></header>
    <div class="fields">${field('Rezervace Rentulo',r.reservationNumber)}${field('Číslo nabídky',r.offerNumber)}${field('Pronajímatel',r.ownerName)}${field('Nájemce',printableRenterName(r.renterName))}${ownerContact?field('Kontakt pronajímatele',ownerContact):''}${contact?field('Kontakt nájemce',contact):''}</div>
    <section><h2>1. Předmět nájmu</h2><div class="item">${esc(r.offerName||'__________________________')}</div><p>Označení / výrobní číslo (je-li známo): ${optional(r.serialNumber)}</p><p>Součásti a příslušenství, zjištěný stav a případné vady se zapisují do předávacího protokolu k této rezervaci, který tvoří samostatný záznam o převzetí a vrácení.</p></section>
    <section><h2>2. Doba a místo nájmu</h2><p>Od <strong>${esc(fmt(r.startDate))}</strong> do <strong>${esc(fmt(r.endDate))}</strong>. Místo předání a vrácení: <strong>${optional(location)}</strong>, není-li mezi stranami dohodnuto jinak.</p><p>Schválené a uhrazené prodloužení v Rentulo aktualizuje dobu nájmu podle aktuální rezervace; není vyžadován nový osobní podpis tohoto tiskopisu.</p></section>
    <section><h2>3. Nájemné a úhrada</h2><p>Sjednané nájemné za dobu nájmu: <strong>${esc(money(rental))}</strong>.</p>${fee}<p>Úhrada a případné vrácení platby se řídí již sjednanými údaji rezervace a podmínkami Rentulo. Tento tiskopis nezavádí žádnou další platbu, kauci ani poplatek.</p></section>
    <section><h2>4. Předání a používání</h2><p>Pronajímatel předá věc ve sjednaném stavu a upozorní na známé vady a nutné pokyny. Nájemce užívá věc řádně, v souladu s jejím určením, chrání ji před poškozením a bez souhlasu pronajímatele ji nepřenechá jiné osobě. Stav při převzetí zaznamenají strany v předávacím protokolu. Systémové potvrzení převzetí PIN kódem zůstává zachováno.</p></section>
    <section><h2>5. Vrácení, vady a škody</h2><p>Nájemce vrátí věc a převzaté příslušenství ve sjednané době, s přihlédnutím k obvyklému opotřebení. Vady, poškození nebo chybějící součásti strany uvedou v části o vrácení v protokolu a oznámí si je bez zbytečného odkladu. Případná odpovědnost a náhrada škody se posuzují podle konkrétních okolností a právních předpisů.</p></section>
    <section><h2>6. Vztah k rezervaci</h2><p>Tento dobrovolný tiskopis pouze zachycuje základní ujednání již existující rezervace. Nezakládá druhou rezervaci ani nemění platební, storno či jiné závazné podmínky Rentulo. Nájemní vztah vzniká mezi pronajímatelem a nájemcem; provozovatel Rentulo není pronajímatelem. Nepodepsání tiskopisu samo o sobě neruší platnou rezervaci.</p></section>
    <p>Místo a datum podpisu: ___________________________________</p><div class="sign"><div>Podpis pronajímatele</div><div>Podpis nájemce</div></div><footer>Vzor k vlastní evidenci stran; před použitím jako závazný doplňující dokument doporučujeme právní kontrolu. www.rentulo.com</footer>
    </main></body></html>`;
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
  function openContract(r, ownerId, lang) {
    if (!canPrint(r, ownerId)) return false;
    const popup = root.open('', '_blank');
    if (!popup) { root.alert(copy(lang)[19]); return false; }
    popup.opener = null;
    popup.document.open();
    popup.document.write(contractBuild(r));
    popup.document.close();
    popup.document.getElementById('print').addEventListener('click', () => popup.print());
    popup.focus();
    return true;
  }
  const api = { canPrint, build, open, label, contractBuild, contractLabel, openContract, pickupLocation, accessoriesTable };
  root.RentuloHandoverProtocol = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
