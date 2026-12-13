let historyCurrentUser = null;
let historyReservations = [];
let historyReviews = [];
let historyLoadState = "idle";
let historyEmailReservationScrolled = false;

const HISTORY_LOCALES = {
  cs: "cs-CZ",
  sk: "sk-SK",
  en: "en-GB",
  de: "de-DE",
  pl: "pl-PL"
};

function historyT(key, fallback) {
  let text = fallback || key;
  if (typeof window.rentuloTranslate === "function") {
    text = window.rentuloTranslate(key);
  }
  if (text === key) {
    text = fallback || key;
  }
  return text;
}

function historyLocale() {
  const language = typeof window.getRentuloLanguage === "function"
    ? window.getRentuloLanguage()
    : "cs";
  return HISTORY_LOCALES[language] || HISTORY_LOCALES.cs;
}

function historyFormatNumber(value) {
  const numberValue = Number(value);

  if (!Number.isFinite(numberValue)) {
    return String(value === undefined || value === null ? "" : value);
  }

  return numberValue.toLocaleString(historyLocale());
}

function historyFormatMoney(value) {
  return historyFormatNumber(value) + " Kč";
}

// The original reservation price is a financial snapshot. Paid extensions
// have their own charges and must be added only for display, never written
// back into the reservation or counted while pending/approved/rejected.
function historyPriceBreakdown(reservation) {
  const original = Number(reservation.total_price ?? reservation.totalPrice ?? 0);
  const paidExtensions = Array.isArray(reservation.historyPaidExtensions)
    ? reservation.historyPaidExtensions.filter(function (extension) {
        return extension.status === "paid";
      })
    : [];
  const extensionsTotal = paidExtensions.reduce(function (sum, extension) {
    return sum + Number(extension.amount_total);
  }, 0);
  const breakdown = { original, paidExtensions, total: original + extensionsTotal };
  if (reservation.fee_payer === "renter") {
    const parts = [{ amount_total: original, owner_payout: reservation.owner_payout, platform_fee_amount: reservation.platform_fee_amount }, ...paidExtensions];
    const amounts = parts.map(part => [part.amount_total, part.owner_payout, part.platform_fee_amount].map(historyWholeCzk));
    if (amounts.every(([total, rental, fee]) => total !== null && rental !== null && fee !== null && rental + fee === total)) {
      const rental = amounts.reduce((sum, part) => sum + part[1], 0);
      const fee = amounts.reduce((sum, part) => sum + part[2], 0);
      if ([rental, fee, breakdown.total].every(Number.isSafeInteger) && rental + fee === breakdown.total) {
        breakdown.renterPaid = { rental, fee, originalRental: amounts[0][1] };
      }
    }
  }
  return breakdown;
}

function historyAttachPaidExtensions(reservations, extensions) {
  const byReservation = new Map();
  const reservationIds = new Set(reservations.map(historyGetReservationId));

  extensions.forEach(function (extension) {
    const reservationId = String(extension.reservation_id || "");
    if (extension.status !== "paid" || !reservationIds.has(reservationId)) return;
    if (!byReservation.has(reservationId)) byReservation.set(reservationId, []);
    byReservation.get(reservationId).push(extension);
  });

  return reservations.map(function (reservation) {
    return Object.assign({}, reservation, {
      historyPaidExtensions: byReservation.get(historyGetReservationId(reservation)) || []
    });
  });
}

// The private financial read is limited by SQL to the authenticated owner.
// A missing or invalid payment snapshot must not be rendered as a payout.
function historyAttachOwnerTransfers(reservations, ownerTransfers) {
  const byReservation = new Map();
  ownerTransfers.forEach(function (record) {
    const id = String(record.reservation_id || "");
    if (id) byReservation.set(id, record);
  });
  const currentUserId = String(historyCurrentUser && historyCurrentUser.id || "");
  return reservations.map(function (reservation) {
    const owned = currentUserId && historyGetOwnerId(reservation) === currentUserId;
    return Object.assign({}, reservation, {
      historyOwnerTransfer: owned ? (byReservation.get(historyGetReservationId(reservation)) || null) : null
    });
  });
}

function historyWholeCzk(value) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

function historyOwnerFinanceSnapshot(reservation) {
  const payment = reservation.historyOwnerTransfer;
  if (!payment || payment.payment_provider !== "stripe" ||
      payment.payment_status !== "paid" ||
      payment.stripe_payment_intent_status !== "succeeded" ||
      payment.refund_status !== "not_requested") return null;

  const original = historyWholeCzk(payment.original_amount_total);
  const originalFee = historyWholeCzk(payment.original_platform_fee_amount);
  const originalPayout = historyWholeCzk(payment.original_owner_payout);
  if (original === null || original <= 0 || originalFee === null ||
      originalPayout === null || originalFee + originalPayout !== original ||
      historyWholeCzk(reservation.total_price ?? reservation.totalPrice) !== original) return null;

  // An altered reservation snapshot must never pass as a financial statement.
  const storedFee = reservation.platform_fee_amount ?? reservation.platformFeeAmount;
  const storedPayout = reservation.owner_payout ?? reservation.ownerPayout;
  if ((storedFee !== undefined && historyWholeCzk(storedFee) !== originalFee) ||
      (storedPayout !== undefined && historyWholeCzk(storedPayout) !== originalPayout)) return null;

  const paidExtensions = historyPriceBreakdown(reservation).paidExtensions;
  let extensionTotal = 0;
  let extensionFees = 0;
  let extensionPayouts = 0;
  for (const extension of paidExtensions) {
    const amount = historyWholeCzk(extension.amount_total);
    const fee = historyWholeCzk(extension.platform_fee_amount);
    const payout = historyWholeCzk(extension.owner_payout);
    if (amount === null || amount <= 0 || fee === null || payout === null ||
        fee + payout !== amount) return null;
    extensionTotal += amount;
    extensionFees += fee;
    extensionPayouts += payout;
  }
  const total = original + extensionTotal;
  const commission = originalFee + extensionFees;
  const payout = originalPayout + extensionPayouts;
  if (![total, commission, payout].every(Number.isSafeInteger) ||
      commission + payout !== total) return null;

  return {
    original, originalFee, originalPayout, paidExtensions,
    extensionTotal, commission, total, payout,
    originalTransferStatus: payment.original_transfer_status,
    payoutBlocked: payment.payout_blocked === true
  };
}

function historyOwnerTransferStatus(status, blocked) {
  // A card dispute cannot erase a transfer already created in Stripe.
  if (status === "succeeded") {
    return historyT("history.finance.status.succeeded", "Převedeno na účet Stripe");
  }
  if (status === "reversed") {
    return historyT("history.finance.status.reversed", "Převod byl vrácen");
  }
  if (blocked) {
    return historyT("history.finance.status.blocked", "Výplata pozastavena (spor)");
  }
  const statuses = {
    not_created: ["history.finance.status.waiting", "Čeká na výplatu"],
    pending: ["history.finance.status.pending", "Převod se zpracovává"],
    failed: ["history.finance.status.failed", "Převod se nezdařil"],
    reversed: ["history.finance.status.reversed", "Převod byl vrácen"]
  };
  const copy = statuses[String(status || "")];
  return copy
    ? historyT(copy[0], copy[1])
    : historyT("history.finance.status.unknown", "Stav nelze ověřit");
}

function historyOwnerFinanceEligible(reservation, role) {
  return role === "owner" && Boolean(historyCurrentUser) &&
    historyGetOwnerId(reservation) === String(historyCurrentUser.id) &&
    ["returned", "no_show"].includes(historyNormalizeStatus(reservation.status));
}

function historyRenderOwnerFinance(reservation, role, finance) {
  if (!historyOwnerFinanceEligible(reservation, role)) return "";

  const heading = escapeHtml(historyT("history.finance.heading", "Finanční vyúčtování"));
  if (!finance) {
    return `<section class="history-owner-finance"><h3>${heading}</h3><p class="history-finance-unavailable">${escapeHtml(historyT("history.finance.unavailable", "Finanční údaje se nepodařilo ověřit. Zkuste stránku obnovit."))}</p></section>`;
  }

  const line = function (label, amount, klass = "", prefix = "") {
    return `<div class="${klass}"><span>${escapeHtml(label)}</span><strong>${escapeHtml(prefix + historyFormatMoney(amount))}</strong></div>`;
  };
  const statusLine = function (label, result) {
    return `<div><span>${escapeHtml(label)}</span><strong>${escapeHtml(result)}</strong></div>`;
  };
  const transfers = [{
    label: historyT("history.finance.originalStatus", "Původní převod"),
    result: historyOwnerTransferStatus(finance.originalTransferStatus, finance.payoutBlocked)
  }].concat(finance.paidExtensions.map(function (extension) {
    return {
      label: historyT("history.finance.extensionStatus", "Prodloužení do") + " " + historyFormatDate(extension.new_end_date),
      result: historyOwnerTransferStatus(extension.transfer_status, finance.payoutBlocked)
    };
  }));
  // A single status suffices when every transfer has the same effective result.
  // Different outcomes must remain visible for the original and each extension.
  const sameStatus = transfers.every(function (transfer) {
    return transfer.result === transfers[0].result;
  });
  const transferMarkup = sameStatus
    ? statusLine(historyT("history.finance.statusLabel", "Stav výplaty"), transfers[0].result)
    : transfers.map(function (transfer) {
        return statusLine(transfer.label, transfer.result);
      }).join("");

  return `
    <section class="history-owner-finance">
      <h3>${heading}</h3>
      <div class="history-detail-grid">
        ${line(historyT("history.finance.original", "Původní pronájem"), reservation.fee_payer === "renter" ? finance.originalPayout : finance.original)}
        ${finance.extensionTotal > 0
          ? line(historyT("history.finance.extension", "Prodloužení"), reservation.fee_payer === "renter" ? finance.payout - finance.originalPayout : finance.extensionTotal, "", "+")
          : ""}
        ${reservation.fee_payer === "renter" ? line(historyT("history.finance.serviceFee", "Servisní poplatek Rentulo"), finance.commission, "", "+") : ""}
        ${line(historyT("history.finance.paidTotal", "Celkem zaplaceno"), finance.total, "history-finance-total")}
        ${reservation.fee_payer === "renter" ? "" : line(historyT("history.finance.commission", "Provize Rentulo"), -finance.commission)}
        ${line(historyT("history.finance.totalPayout", "Celkem k výplatě"), finance.payout, "history-finance-total")}
      </div>
      <div class="history-owner-transfer-states">${transferMarkup}</div>
      <p class="history-owner-finance-note">${escapeHtml(historyT("history.finance.stripeNote", "Převod na Stripe neznamená připsání na bankovní účet."))}</p>
    </section>
  `;
}

let historySuccessNoticeTimer = null;

function historyShowSuccessNotice(message) {
  const historySwitch = document.querySelector(".history-switch");
  if (!historySwitch) return;

  let notice = document.getElementById("historySuccessNotice");
  if (!notice) {
    notice = document.createElement("div");
    notice.id = "historySuccessNotice";
    notice.className = "history-success-notice";
    notice.hidden = true;
    historySwitch.insertAdjacentElement("afterend", notice);
  }

  notice.setAttribute("role", "status");
  notice.setAttribute("aria-live", "polite");
  notice.textContent = "✓ " + message;
  notice.hidden = false;

  if (historySuccessNoticeTimer) {
    window.clearTimeout(historySuccessNoticeTimer);
  }

  historySuccessNoticeTimer = window.setTimeout(function () {
    notice.hidden = true;
    historySuccessNoticeTimer = null;
  }, 4500);
}

function historyShowErrorNotice(message) {
  const historySwitch = document.querySelector(".history-switch");
  if (!historySwitch) {
    console.error(message);
    return;
  }

  let notice = document.getElementById("historySuccessNotice");
  if (!notice) {
    notice = document.createElement("div");
    notice.id = "historySuccessNotice";
    notice.className = "history-success-notice";
    notice.hidden = true;
    historySwitch.insertAdjacentElement("afterend", notice);
  }

  notice.setAttribute("role", "alert");
  notice.setAttribute("aria-live", "assertive");
  notice.textContent = "⚠ " + message;
  notice.hidden = false;

  if (historySuccessNoticeTimer) {
    window.clearTimeout(historySuccessNoticeTimer);
  }

  historySuccessNoticeTimer = window.setTimeout(function () {
    notice.hidden = true;
    historySuccessNoticeTimer = null;
  }, 4500);
}

const HISTORY_FINISHED_STATUSES = new Set([
  "returned",
  "completed",
  "cancelled",
  "expired",
  "no_show",
  "canceled",
  "rejected",
  "declined",
  "vráceno",
  "dokončeno",
  "zrušeno",
  "odmítnuto"
]);

function historyNormalizeStatus(status) {
  const rawStatus = String(status || "").trim().toLowerCase();

  if (typeof normalizeReservationStatus === "function") {
    return String(normalizeReservationStatus(status || "")).trim().toLowerCase();
  }

  return rawStatus;
}

function historyIsHistorical(reservation) {
  const rawStatus = String(reservation.status || "").trim().toLowerCase();
  const normalizedStatus = historyNormalizeStatus(reservation.status);
  return HISTORY_FINISHED_STATUSES.has(rawStatus) || HISTORY_FINISHED_STATUSES.has(normalizedStatus);
}

function historyCanReview(reservation) {
  const status = historyNormalizeStatus(reservation.status);
  return status === "returned" || status === "completed";
}

function historyGetReservationId(reservation) {
  return String(reservation.id || reservation.reservationId || "");
}

function historyGetOwnerId(reservation) {
  return String(reservation.owner_id || reservation.ownerId || "");
}

function historyGetRenterId(reservation) {
  return String(reservation.renter_id || reservation.renterId || "");
}

function historyGetSortTime(reservation) {
  const value = reservation.updated_at || reservation.updatedAt || reservation.created_at || reservation.createdAt || 0;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function historyFindReview(reservationId, reviewerId) {
  return historyReviews.find(function (review) {
    return String(review.reservation_id || "") === String(reservationId) &&
      String(review.reviewer_id || "") === String(reviewerId);
  }) || null;
}

function historyStars(rating) {
  const safeRating = Math.max(0, Math.min(5, Number(rating || 0)));
  return "★".repeat(safeRating) + "☆".repeat(5 - safeRating);
}

function historyFormatDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString(historyLocale());
}

function historyFormatDateTime(value) {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString(historyLocale());
}

function historyStatusText(status) {
  const normalizedStatus = historyNormalizeStatus(status);
  const statusMap = {
    returned: historyT("history.status.returned", "Vráceno"),
    completed: historyT("history.status.completed", "Dokončeno"),
    cancelled: historyT("history.status.cancelled", "Zrušeno"),
    expired: historyT("reservation.status.expired", "Vypršela lhůta"),
    no_show: historyT("reservation.status.noShow", "Nevyzvednuto"),
    canceled: historyT("history.status.cancelled", "Zrušeno"),
    rejected: historyT("history.status.rejected", "Odmítnuto"),
    declined: historyT("history.status.rejected", "Odmítnuto")
  };

  return statusMap[normalizedStatus] ||
    (typeof getReservationStatusText === "function" ? getReservationStatusText(normalizedStatus) : String(status || ""));
}

function historyExpirationReasonText(reservation, role) {
  if (historyNormalizeStatus(reservation.status) !== "expired") return "";

  const reason = String(reservation.expiry_reason || reservation.expiryReason || "").trim();
  const isOwner = role === "owner";
  if (reason === "owner_no_response") {
    return isOwner
      ? historyT("history.expiry.ownerNoResponse.owner", "Žádost jste nepotvrdili ve stanovené lhůtě.")
      : historyT("history.expiry.ownerNoResponse.renter", "Majitel žádost nepotvrdil ve stanovené lhůtě.");
  }
  if (reason === "payment_timeout") {
    return isOwner
      ? historyT("history.expiry.paymentTimeout.owner", "Zájemce nedokončil platbu ve stanovené lhůtě.")
      : historyT("history.expiry.paymentTimeout.renter", "Platbu jste nedokončili ve stanovené lhůtě.");
  }

  return historyT("history.expiry.unknown", "Důvod vypršení není k dispozici.");
}

function historyNoShowReasonText(reservation, role) {
  if (historyNormalizeStatus(reservation.status) !== "no_show") return "";
  return role === "owner"
    ? historyT("history.noShow.owner", "Zájemce si věc do konce dne převzetí nevyzvedl. Rezervace byla ukončena a výplata se zpracovává.")
    : historyT("history.noShow.renter", "Věc jste si do konce dne převzetí nevyzvedli. Rezervace skončila, termín je uvolněn a platba se nevrací.");
}

function historyRenderSavedReview(review, title) {
  if (!review) return "";

  return `
    <div class="history-review-box history-review-saved">
      <strong>${escapeHtml(title)}</strong>
      <div class="history-review-stars">${escapeHtml(historyStars(review.rating))}</div>
      <div>${escapeHtml(review.text || historyT("history.review.noComment", "Bez komentáře"))}</div>
      <small>${escapeHtml(historyT("history.review.sentAt", "Odesláno"))}: ${escapeHtml(historyFormatDateTime(review.created_at))}</small>
    </div>
  `;
}

function historyGetCounterpart(reservation, role) {
  const ownerName = reservation.owner_name || reservation.ownerName || historyT("history.fallback.owner", "Majitel");
  const renterName = reservation.renter_name || reservation.renterName || historyT("history.fallback.renter", "Zákazník");

  return role === "renter"
    ? {
        label: historyT("history.detail.owner", "Majitel"),
        name: ownerName
      }
    : {
        label: historyT("history.detail.renter", "Zájemce"),
        name: renterName
      };
}

function historyRenderPhotoMarkup(reservation, name) {
  const photoUrl = reservation.photo_url || reservation.photoUrl || "";

  if (!photoUrl) {
    return '<div class="history-row-photo history-row-photo-empty" aria-hidden="true"></div>';
  }

  return `
    <div class="history-row-photo">
      <img src="${escapeHtml(photoUrl)}" alt="${escapeHtml(name)}" loading="lazy" />
    </div>
  `;
}

function historyRenderReviewForm(reservation, role) {
  if (!historyCanReview(reservation)) return "";

  const reservationId = historyGetReservationId(reservation);
  const currentUserId = String(historyCurrentUser.id);
  const existingReview = historyFindReview(reservationId, currentUserId);
  const isRenter = role === "renter";
  const title = isRenter
    ? historyT("history.review.rateOwner", "Ohodnotit majitele")
    : historyT("history.review.rateRenter", "Ohodnotit zákazníka");
  const ratingInputId = "history-rating-" + reservationId + "-" + role;

  if (existingReview) {
    return historyRenderSavedReview(
      existingReview,
      historyT("history.review.sentTitle", "Hodnocení bylo odesláno")
    );
  }

  const stars = [1, 2, 3, 4, 5].map(function (rating) {
    return `
      <button
        type="button"
        class="history-star-button"
        data-history-star="${rating}"
        data-history-rating-target="${escapeHtml(ratingInputId)}"
        aria-label="${rating} / 5"
        aria-pressed="false"
      >★</button>
    `;
  }).join("");

  return `
    <div class="history-review-box">
      <strong>${escapeHtml(title)}</strong>
      <div class="history-rating-control">
        <span>${escapeHtml(historyT("history.review.stars", "Počet hvězdiček"))}</span>
        <div class="history-star-picker" role="group" aria-label="${escapeHtml(historyT("history.review.stars", "Počet hvězdiček"))}">
          ${stars}
        </div>
        <input id="${escapeHtml(ratingInputId)}" type="hidden" value="" data-history-rating />
      </div>
      <label>
        ${escapeHtml(historyT("history.review.commentOptional", "Komentář (nepovinný)"))}
        <textarea id="history-text-${escapeHtml(reservationId)}-${escapeHtml(role)}" rows="3" placeholder="${escapeHtml(historyT("history.review.placeholder", "Jak proběhlo půjčení?"))}"></textarea>
      </label>
      <button type="button" class="history-primary-button" data-history-review="${escapeHtml(reservationId)}" data-history-role="${escapeHtml(role)}" disabled>
        ${escapeHtml(historyT("history.review.submit", "Odeslat hodnocení"))}
      </button>
    </div>
  `;
}

function historyRenderReceivedReview(reservation, role) {
  if (!historyCanReview(reservation)) return "";

  const reservationId = historyGetReservationId(reservation);
  const otherReviewerId = role === "renter" ? historyGetOwnerId(reservation) : historyGetRenterId(reservation);
  const review = historyFindReview(reservationId, otherReviewerId);
  const title = role === "renter" ? historyT("history.review.fromOwner", "Hodnocení od majitele") : historyT("history.review.fromRenter", "Hodnocení od zákazníka");

  if (!review) {
    return `
      <div class="history-review-box history-review-waiting">
        <strong>${escapeHtml(title)}</strong>
        <span>${escapeHtml(historyT("history.review.waiting", "Druhá strana vás zatím neohodnotila."))}</span>
      </div>
    `;
  }

  return historyRenderSavedReview(review, title);
}

function historyRenderDetail(reservation, role) {
  const reservationId = historyGetReservationId(reservation);
  const startDate = reservation.date_from || reservation.start_date || reservation.startDate || "";
  const endDate = reservation.date_to || reservation.end_date || reservation.endDate || "";
  const price = historyPriceBreakdown(reservation);
  const counterpart = historyGetCounterpart(reservation, role);
  const expiryReason = historyExpirationReasonText(reservation, role);
  const noShowReason = historyNoShowReasonText(reservation, role);
  const ownerFinance = historyOwnerFinanceEligible(reservation, role)
    ? historyOwnerFinanceSnapshot(reservation)
    : null;

  return `
    <div class="history-detail" id="history-detail-${escapeHtml(reservationId)}-${escapeHtml(role)}">
      <div class="history-detail-grid">
        <div><span>${escapeHtml(historyT("history.detail.term", "Termín"))}</span><strong>${escapeHtml(historyFormatDate(startDate))} – ${escapeHtml(historyFormatDate(endDate))}</strong></div>
        ${!ownerFinance ? (price.renterPaid ? `
          ${price.paidExtensions.length ? `
            <div><span>${escapeHtml(historyT("history.finance.original", "Původní pronájem"))}</span><strong>${escapeHtml(historyFormatMoney(price.renterPaid.originalRental))}</strong></div>
            ${price.paidExtensions.map(function (extension) {
              return `<div><span>${escapeHtml(historyT("history.price.extensionUntil", "Zaplacené prodloužení do"))} ${escapeHtml(historyFormatDate(extension.new_end_date))}</span><strong>+ ${escapeHtml(historyFormatMoney(extension.owner_payout))}</strong></div>`;
            }).join("")}
          ` : ""}
          <div><span>${escapeHtml(historyT("history.finance.rental", "Cena pronájmu"))}</span><strong>${escapeHtml(historyFormatMoney(price.renterPaid.rental))}</strong></div>
          <div><span>${escapeHtml(historyT("history.finance.serviceFee", "Servisní poplatek Rentulo"))}</span><strong>${escapeHtml(historyFormatMoney(price.renterPaid.fee))}</strong></div>
          <div><span>${escapeHtml(historyT("history.finance.payable", "Celková platba"))}</span><strong>${escapeHtml(historyFormatMoney(price.total))}</strong></div>
        ` : `
          ${price.paidExtensions.length ? `
            <div><span>${escapeHtml(historyT("history.price.original", "Původní cena"))}</span><strong>${escapeHtml(historyFormatMoney(price.original))}</strong></div>
            ${price.paidExtensions.map(function (extension) {
              return `<div><span>${escapeHtml(historyT("history.price.extensionUntil", "Zaplacené prodloužení do"))} ${escapeHtml(historyFormatDate(extension.new_end_date))}</span><strong>+ ${escapeHtml(historyFormatMoney(extension.amount_total))}</strong></div>`;
            }).join("")}
          ` : ""}
          <div><span>${escapeHtml(historyT("history.detail.total", "Celková cena"))}</span><strong>${escapeHtml(historyFormatMoney(price.total))}</strong></div>
        `) : ""}
        <div><span>${escapeHtml(counterpart.label)}</span><strong>${escapeHtml(counterpart.name)}</strong></div>
        ${reservation.reservation_number ? `<div><span>${escapeHtml(historyT("reference.reservation", "Číslo rezervace"))}</span><strong>${escapeHtml(reservation.reservation_number)}</strong></div>` : ""}
        ${reservation.offer_number ? `<div><span>${escapeHtml(historyT("reference.offer", "Číslo nabídky"))}</span><strong>${escapeHtml(reservation.offer_number)}</strong></div>` : ""}
        ${expiryReason ? `<div><span>${escapeHtml(historyT("history.detail.expiryReason", "Důvod vypršení"))}</span><strong>${escapeHtml(expiryReason)}</strong></div>` : ""}
        ${noShowReason ? `<div><span>${escapeHtml(historyT("history.detail.noShowReason", "Důvod ukončení"))}</span><strong>${escapeHtml(noShowReason)}</strong></div>` : ""}
      </div>
      ${historyRenderOwnerFinance(reservation, role, ownerFinance)}
      <div class="history-review-grid">
        ${historyRenderReviewForm(reservation, role)}
        ${historyRenderReceivedReview(reservation, role)}
      </div>
    </div>
  `;
}

function historyRenderRow(reservation, role) {
  const reservationId = historyGetReservationId(reservation);
  const name = reservation.offer_name || reservation.offerName || historyT("history.fallback.offer", "Nabídka");
  const startDate = reservation.date_from || reservation.start_date || reservation.startDate || "";
  const endDate = reservation.date_to || reservation.end_date || reservation.endDate || "";
  const price = historyPriceBreakdown(reservation);
  const normalizedStatus = historyNormalizeStatus(reservation.status);
  const status = historyStatusText(reservation.status);
  const counterpart = historyGetCounterpart(reservation, role);

  return `
    <article class="history-record">
      <div class="simple-reservation-row">
        <div class="simple-reservation-main">
          ${historyRenderPhotoMarkup(reservation, name)}
          <div class="simple-reservation-info">
            <strong>${escapeHtml(name)}</strong>
            <span>${escapeHtml(counterpart.label)}: ${escapeHtml(counterpart.name)}${reservation.reservation_number ? ` · ${escapeHtml(historyT("reference.reservation", "Číslo rezervace"))}: ${escapeHtml(reservation.reservation_number)}` : ""}</span>
          </div>
        </div>
        <div class="simple-reservation-date">${escapeHtml(historyFormatDate(startDate))} – ${escapeHtml(historyFormatDate(endDate))}</div>
        <div class="simple-reservation-price">${escapeHtml(historyFormatMoney(role === "owner" && price.renterPaid ? price.renterPaid.rental : price.total))}</div>
        <div class="simple-reservation-status status-${escapeHtml(normalizedStatus)}">${escapeHtml(status)}</div>
        <button type="button" class="history-detail-button" data-history-toggle="${escapeHtml(reservationId)}" data-history-role="${escapeHtml(role)}">${escapeHtml(historyT("history.detail.show", "Detail rezervace"))}</button>
      </div>
      ${historyRenderDetail(reservation, role)}
    </article>
  `;
}

function historyRenderList(reservations, emptyText, role) {
  if (!reservations.length) {
    return `<p class="section-empty-note">${escapeHtml(emptyText)}</p>`;
  }

  return `<div class="reservation-card-list history-list">${reservations.map(function (reservation) {
    return historyRenderRow(reservation, role);
  }).join("")}</div>`;
}

function historyRenderState(title, text, allowRetry) {
  return `
    <div class="section-empty-note history-state-note">
      <strong>${escapeHtml(title)}</strong>
      <span>${escapeHtml(text)}</span>
      ${allowRetry ? `
        <button type="button" class="history-primary-button" data-history-retry>
          ${escapeHtml(historyT("history.loadError.retry", "Zkusit znovu"))}
        </button>
      ` : ""}
    </div>
  `;
}

function historyRenderLoadingState() {
  historyLoadState = "loading";
  const markup = historyRenderState(
    historyT("history.loading.title", "Načítám historii..."),
    historyT("history.loading.text", "Chvíli strpení, načítáme rezervace a hodnocení."),
    false
  );

  document.getElementById("rentalHistoryList").innerHTML = markup;
  document.getElementById("offerHistoryList").innerHTML = markup;
}

function historyRenderLoadErrorState() {
  historyLoadState = "error";
  const markup = historyRenderState(
    historyT("history.loadError.title", "Historii se nepodařilo načíst."),
    historyT("history.loadError.text", "Obnovte stránku nebo zkuste načtení znovu."),
    true
  );

  document.getElementById("rentalHistoryList").innerHTML = markup;
  document.getElementById("offerHistoryList").innerHTML = markup;
}

function historySyncReviewSubmitButton(ratingElement) {
  if (!ratingElement) return;

  const reviewBox = ratingElement.closest(".history-review-box");
  const submitButton = reviewBox ? reviewBox.querySelector("[data-history-review]") : null;
  if (!submitButton || submitButton.dataset.busy === "true") return;

  const rating = Number(ratingElement.value || 0);
  submitButton.disabled = !(rating >= 1 && rating <= 5);

  if (reviewBox) {
    reviewBox.querySelectorAll("[data-history-star]").forEach(function (starButton) {
      const starRating = Number(starButton.dataset.historyStar || 0);
      const selected = rating >= starRating;
      starButton.classList.toggle("selected", selected);
      starButton.setAttribute("aria-pressed", selected ? "true" : "false");
    });
  }
}

function historyCaptureUiState() {
  const openDetailIds = Array.from(document.querySelectorAll(".history-detail.open"))
    .map(function (detail) { return detail.id; });
  const reviewValues = {};

  document
    .querySelectorAll('[id^="history-rating-"], [id^="history-text-"]')
    .forEach(function (element) {
      reviewValues[element.id] = element.value;
    });

  return {
    openDetailIds: openDetailIds,
    reviewValues: reviewValues
  };
}

function historyRestoreUiState(state) {
  if (!state) return;

  const openDetailIds = new Set(state.openDetailIds || []);

  document.querySelectorAll("[data-history-toggle]").forEach(function (toggle) {
    const detailId = "history-detail-" + toggle.dataset.historyToggle + "-" + toggle.dataset.historyRole;
    const detail = document.getElementById(detailId);
    const shouldOpen = Boolean(detail && openDetailIds.has(detailId));

    if (detail) {
      detail.classList.toggle("open", shouldOpen);
    }

    toggle.textContent = shouldOpen
      ? historyT("history.detail.hide", "Skrýt detail")
      : historyT("history.detail.show", "Detail rezervace");
  });

  Object.keys(state.reviewValues || {}).forEach(function (elementId) {
    const element = document.getElementById(elementId);
    if (element) {
      element.value = state.reviewValues[elementId];
    }
  });

  document.querySelectorAll("[data-history-rating]").forEach(function (ratingElement) {
    historySyncReviewSubmitButton(ratingElement);
  });
}

function historyRerenderForLanguageChange() {
  const uiState = historyCaptureUiState();
  historyRenderAll();
  historyRestoreUiState(uiState);
  historyFocusEmailReservation();
}

function historyFocusEmailReservation() {
  if (typeof URLSearchParams === "undefined" ||
      typeof window === "undefined" || !window.location || !window.location.search) return;
  const requested = new URLSearchParams(window.location.search).get("reservation") || "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requested)) return;
  const id = requested.toLowerCase();
  // Only the signed-in participant's rendered history can be focused.
  const renterDetail = document.getElementById("history-detail-" + id + "-renter");
  const ownerDetail = document.getElementById("history-detail-" + id + "-owner");
  const detail = renterDetail || ownerDetail;
  if (!detail) return;
  const role = renterDetail ? "renter" : "owner";
  const view = role === "owner" ? "offers" : "rentals";
  document.querySelectorAll(".history-switch-button").forEach(function (button) {
    button.classList.toggle("active", button.dataset.historyView === view);
  });
  document.getElementById("rentalHistorySection").hidden = view !== "rentals";
  document.getElementById("offerHistorySection").hidden = view !== "offers";
  detail.classList.add("open");
  const toggle = Array.from(document.querySelectorAll("[data-history-toggle]"))
    .find(function (item) { return item.dataset.historyToggle === id && item.dataset.historyRole === role; });
  if (toggle) toggle.textContent = historyT("history.detail.hide", "Skr\u00fdt detail");
  const card = detail.closest(".history-record");
  if (!card) return;
  card.classList.add("email-reservation-target");
  if (!historyEmailReservationScrolled) {
    historyEmailReservationScrolled = true;
    window.setTimeout(function () {
      if (card.isConnected) card.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 0);
  }
}

function historyRenderAll() {
  historyLoadState = "ready";
  const currentUserId = String(historyCurrentUser.id);
  const rentalHistory = historyReservations
    .filter(function (reservation) {
      return historyGetRenterId(reservation) === currentUserId && historyIsHistorical(reservation);
    })
    .sort(function (a, b) { return historyGetSortTime(b) - historyGetSortTime(a); });

  const offerHistory = historyReservations
    .filter(function (reservation) {
      return historyGetOwnerId(reservation) === currentUserId && historyIsHistorical(reservation);
    })
    .sort(function (a, b) { return historyGetSortTime(b) - historyGetSortTime(a); });

  document.getElementById("rentalHistoryList").innerHTML = historyRenderList(
    rentalHistory,
    historyT("history.empty.rentals", "Zatím nemáte žádné dokončené, zrušené ani odmítnuté rezervace."),
    "renter"
  );

  document.getElementById("offerHistoryList").innerHTML = historyRenderList(
    offerHistory,
    historyT("history.empty.offers", "Zatím nemáte žádné dokončené, zrušené ani odmítnuté žádosti k vašim nabídkám."),
    "owner"
  );
}

async function historyLoadReservations() {
  const client = typeof getSupabaseClient === "function" ? getSupabaseClient() : null;
  if (!client) {
    return { data: [], error: new Error("Supabase client is unavailable.") };
  }

  try {
    const result =
      typeof window.getRentuloReservationsData === "function"
        ? await window.getRentuloReservationsData()
        : {
            data: [],
            error: new Error("Shared reservation data loader is unavailable.")
          };

    if (result.error) {
      console.warn("Historii rezervací se nepodařilo načíst.", result.error);
      return { data: [], error: result.error };
    }

    const rows = Array.isArray(result.data) ? result.data : [];
    const reservations = rows.map(function (row) {
      return typeof apiNormalizeReservation === "function"
        ? apiNormalizeReservation(row)
        : row;
    });

    return { data: reservations, error: null };
  } catch (error) {
    console.warn("Historii rezervací se nepodařilo načíst.", error);
    return { data: [], error: error };
  }
}

async function historyLoadPaidExtensions() {
  const client = typeof getSupabaseClient === "function" ? getSupabaseClient() : null;
  if (!client) {
    return { data: [], error: new Error("Supabase client is unavailable.") };
  }

  try {
    // Same authenticated, participant-scoped reader as "Moje rezervace".
    // Never query reservation_extensions directly: Stripe details are private.
    const result = await client.rpc("get_my_reservation_extensions");
    if (result.error || !Array.isArray(result.data)) {
      console.warn("Prodloužení v historii se nepodařilo načíst.", result.error);
      return { data: [], error: result.error || new Error("Reservation extensions response is invalid.") };
    }
    return { data: result.data, error: null };
  } catch (error) {
    console.warn("Prodloužení v historii se nepodařilo načíst.", error);
    return { data: [], error };
  }
}

async function historyLoadOwnerTransfers() {
  const client = typeof getSupabaseClient === "function" ? getSupabaseClient() : null;
  if (!client) return { data: [], error: new Error("Supabase client is unavailable.") };
  try {
    // New TEST-only, owner-scoped SQL reader. Never expose payments table.
    const result = await client.rpc("get_my_history_owner_transfers");
    if (result.error || !Array.isArray(result.data)) {
      console.warn("Stavy výplat v historii se nepodařilo načíst.", result.error);
      return { data: [], error: result.error || new Error("Owner transfer response is invalid.") };
    }
    return { data: result.data, error: null };
  } catch (error) {
    console.warn("Stavy výplat v historii se nepodařilo načíst.", error);
    return { data: [], error };
  }
}

async function historyLoadReviews() {
  const client = typeof getSupabaseClient === "function" ? getSupabaseClient() : null;
  if (!client || !historyCurrentUser) {
    return { data: [], error: new Error("Review data is unavailable.") };
  }

  try {
    const result = await client
      .from("reviews")
      .select("*")
      .or("reviewer_id.eq." + historyCurrentUser.id + ",reviewed_user_id.eq." + historyCurrentUser.id)
      .order("created_at", { ascending: false });

    if (result.error) {
      console.warn("Hodnocení se nepodařilo načíst.", result.error);
      return { data: [], error: result.error };
    }

    return {
      data: Array.isArray(result.data) ? result.data : [],
      error: null
    };
  } catch (error) {
    console.warn("Hodnocení se nepodařilo načíst.", error);
    return { data: [], error: error };
  }
}

async function historyLoadData() {
  historyRenderLoadingState();

  const results = await Promise.all([
    historyLoadReservations(),
    historyLoadReviews(),
    historyLoadPaidExtensions()
  ]);
  const reservationResult = results[0];
  const reviewResult = results[1];
  const extensionResult = results[2];

  // Do not show understated totals if the extension reader is unavailable.
  if (reservationResult.error || reviewResult.error || extensionResult.error) {
    historyRenderLoadErrorState();
    return false;
  }

  historyReservations = historyAttachPaidExtensions(reservationResult.data, extensionResult.data);
  // Owners of completed reservations get a separate payment-status snapshot.
  // When the TEST migration has not yet been deployed, only this optional
  // statement is unavailable; renter prices and History must keep working.
  const userId = String(historyCurrentUser && historyCurrentUser.id || "");
  const needsOwnerFinance = historyReservations.some(function (reservation) {
    return historyGetOwnerId(reservation) === userId &&
      ["returned", "no_show"].includes(historyNormalizeStatus(reservation.status));
  });
  if (needsOwnerFinance) {
    const transfersResult = await historyLoadOwnerTransfers();
    historyReservations = historyAttachOwnerTransfers(
      historyReservations, transfersResult.error ? [] : transfersResult.data
    );
  }
  historyReviews = reviewResult.data;
  historyRenderAll();
  historyFocusEmailReservation();
  return true;
}

async function historySaveReview(reservationId, role) {
  const reservation = historyReservations.find(function (item) {
    return historyGetReservationId(item) === String(reservationId);
  });

  if (!reservation || !historyCanReview(reservation)) {
    historyShowErrorNotice(historyT("history.error.afterReturn", "Hodnocení lze odeslat až po vrácení věci."));
    return;
  }

  const currentUserId = String(historyCurrentUser.id);
  if (historyFindReview(reservationId, currentUserId)) {
    historyShowErrorNotice(historyT("history.error.alreadyReviewed", "Tuto rezervaci jste už hodnotili."));
    return;
  }

  const ratingElement = document.getElementById("history-rating-" + reservationId + "-" + role);
  const textElement = document.getElementById("history-text-" + reservationId + "-" + role);
  const rating = Number(ratingElement ? ratingElement.value : 0);
  const text = textElement ? textElement.value.trim() : "";

  if (!rating || rating < 1 || rating > 5) {
    historyShowErrorNotice(historyT("history.error.selectStars", "Vyberte počet hvězdiček."));
    return;
  }

  const reviewedUserId = role === "renter"
    ? historyGetOwnerId(reservation)
    : historyGetRenterId(reservation);

  if (!reviewedUserId) {
    historyShowErrorNotice(historyT("history.error.userId", "Chybí ID hodnoceného uživatele."));
    return;
  }

  const client = typeof getSupabaseClient === "function" ? getSupabaseClient() : null;
  if (!client) {
    historyShowErrorNotice(historyT("history.error.supabase", "Služba je dočasně nedostupná. Obnovte stránku."));
    return;
  }

  const result = await client
    .from("reviews")
    .insert({
      reservation_id: reservationId,
      rating: rating,
      text: text
    })
    .select("reservation_id, reviewer_id, reviewed_user_id, rating, text, created_at")
    .single();

  if (result.error) {
    console.error("Chyba při ukládání hodnocení:", result.error);
    if (String(result.error.message || "").toLowerCase().includes("duplicate")) {
      historyShowErrorNotice(historyT("history.error.alreadyReviewed", "Tuto rezervaci jste už hodnotili."));
    } else {
      historyShowErrorNotice(historyT("history.error.save", "Hodnocení se nepodařilo uložit."));
    }
    return;
  }

  const uiState = historyCaptureUiState();
  historyReviews.unshift(result.data);

  historyRenderAll();
  historyRestoreUiState(uiState);

  const detail = document.getElementById("history-detail-" + reservationId + "-" + role);
  if (detail) detail.classList.add("open");

  historyShowSuccessNotice(historyT("history.success.saved", "Hodnocení bylo uloženo."));
}

document.addEventListener("change", function (event) {
  const ratingElement = event.target.closest("[data-history-rating]");
  if (!ratingElement) return;

  historySyncReviewSubmitButton(ratingElement);
});

document.addEventListener("click", async function (event) {
  const starButton = event.target.closest("[data-history-star]");
  if (starButton) {
    const targetId = starButton.dataset.historyRatingTarget;
    const ratingElement = targetId ? document.getElementById(targetId) : null;
    if (!ratingElement) return;

    ratingElement.value = String(starButton.dataset.historyStar || "");
    historySyncReviewSubmitButton(ratingElement);
    return;
  }
  const toggle = event.target.closest("[data-history-toggle]");
  if (toggle) {
    const reservationId = toggle.dataset.historyToggle;
    const role = toggle.dataset.historyRole;
    const detail = document.getElementById("history-detail-" + reservationId + "-" + role);
    if (!detail) return;

    const willOpen = !detail.classList.contains("open");
    detail.classList.toggle("open", willOpen);
    toggle.textContent = willOpen ? historyT("history.detail.hide", "Skrýt detail") : historyT("history.detail.show", "Detail rezervace");
    return;
  }

  const retryButton = event.target.closest("[data-history-retry]");
  if (retryButton) {
    if (retryButton.dataset.busy === "true") return;

    retryButton.dataset.busy = "true";
    retryButton.disabled = true;

    try {
      await historyLoadData();
    } finally {
      if (retryButton.isConnected) {
        delete retryButton.dataset.busy;
        retryButton.disabled = false;
      }
    }

    return;
  }

  const reviewButton = event.target.closest("[data-history-review]");
  if (reviewButton) {
    if (reviewButton.dataset.busy === "true") return;

    reviewButton.dataset.busy = "true";
    reviewButton.disabled = true;

    try {
      await historySaveReview(reviewButton.dataset.historyReview, reviewButton.dataset.historyRole);
    } finally {
      if (reviewButton.isConnected) {
        delete reviewButton.dataset.busy;
        reviewButton.disabled = false;
      }
    }
  }
});

document.addEventListener("rentuloLanguageChanged", function () {
  if (typeof renderSharedNavigation === "function") {
    renderSharedNavigation("historie");
  }

  if (!historyCurrentUser) return;

  if (historyLoadState === "loading") {
    historyRenderLoadingState();
  } else if (historyLoadState === "error") {
    historyRenderLoadErrorState();
  } else if (historyLoadState === "ready") {
    historyRerenderForLanguageChange();
  }
});

document.addEventListener("DOMContentLoaded", async function () {
  if (!window.rentuloAuthGuard) {
    window.location.replace("prihlaseni.html?returnTo=historie.html");
    return;
  }

  historyCurrentUser = await window.rentuloAuthGuard.requireUser();
  if (!historyCurrentUser) return;

  const historyButtons = document.querySelectorAll(".history-switch-button");
  const rentalHistorySection = document.getElementById("rentalHistorySection");
  const offerHistorySection = document.getElementById("offerHistorySection");

  historyButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      const selectedView = button.dataset.historyView;
      historyButtons.forEach(function (item) { item.classList.remove("active"); });
      button.classList.add("active");
      rentalHistorySection.hidden = selectedView !== "rentals";
      offerHistorySection.hidden = selectedView !== "offers";
    });
  });

  await historyLoadData();
});
