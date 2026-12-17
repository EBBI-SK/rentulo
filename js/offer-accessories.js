/* One small, shared editor for optional offer components. No modal or extra screen. */
(function (root) {
  'use strict';
  const MAX_ROWS = 8;

  function translate(key, fallback) {
    const result = typeof root.rentuloTranslate === 'function' ? root.rentuloTranslate(key) : key;
    return result && result !== key ? result : fallback;
  }
  function asText(value, maxLength) {
    return String(value == null ? '' : value).trim().slice(0, maxLength);
  }
  function normalize(items) {
    if (!Array.isArray(items)) return [];
    return items.slice(0, MAX_ROWS).map(function (item) {
      const entry = item && typeof item === 'object' ? item : {};
      return {
        name: asText(entry.name, 120),
        quantity: asText(entry.quantity || '1', 3),
        handoverCondition: asText(entry.handoverCondition, 160)
      };
    }).filter(function (item) { return item.name; });
  }
  function mount(listId, addButtonId) {
    const list = document.getElementById(listId);
    const addButton = document.getElementById(addButtonId);
    if (!list || !addButton) return null;

    function updateLabels() {
      const names = {
        name: translate('offer.accessoryName', 'Součást / příslušenství'),
        quantity: translate('offer.accessoryQuantity', 'Počet'),
        handoverCondition: translate('offer.accessoryCondition', 'Stav při předání')
      };
      list.querySelectorAll('[data-accessory-label]').forEach(function (label) {
        label.textContent = names[label.dataset.accessoryLabel] || '';
      });
      list.querySelectorAll('[data-remove-accessory]').forEach(function (button) {
        const label = translate('offer.removeAccessory', 'Odebrat');
        button.textContent = label;
        button.setAttribute('aria-label', label);
      });
      addButton.textContent = translate('offer.addAccessory', 'Přidat součást');
    }
    function updateButtons() {
      addButton.disabled = list.children.length >= MAX_ROWS;
    }
    function addRow(item) {
      if (list.children.length >= MAX_ROWS) return;
      const row = document.createElement('div');
      row.className = 'rentulo-accessories-row';
      row.innerHTML = '<label><span data-accessory-label="name"></span><input data-accessory-field="name" type="text" maxlength="120" autocomplete="off"></label>' +
        '<label><span data-accessory-label="quantity"></span><input data-accessory-field="quantity" type="number" min="1" max="99" step="1" inputmode="numeric"></label>' +
        '<label><span data-accessory-label="handoverCondition"></span><input data-accessory-field="handoverCondition" type="text" maxlength="160" autocomplete="off"></label>' +
        '<button type="button" class="rentulo-accessories-remove" data-remove-accessory></button>';
      const entry = item && typeof item === 'object' ? item : {};
      row.querySelector('[data-accessory-field="name"]').value = asText(entry.name, 120);
      row.querySelector('[data-accessory-field="quantity"]').value = asText(entry.quantity || '1', 3);
      row.querySelector('[data-accessory-field="handoverCondition"]').value = asText(entry.handoverCondition, 160);
      row.querySelector('[data-remove-accessory]').addEventListener('click', function () {
        row.remove();
        if (!list.children.length) addRow({});
        updateButtons();
      });
      list.appendChild(row);
      updateLabels();
      updateButtons();
    }
    addButton.addEventListener('click', function () { addRow({}); });
    document.addEventListener('rentuloLanguageChanged', updateLabels);
    addRow({});

    return {
      set: function (items) {
        list.replaceChildren();
        const entries = normalize(items);
        (entries.length ? entries : [{}]).forEach(addRow);
        updateButtons();
      },
      read: function () {
        const items = [];
        let invalid = null;
        list.querySelectorAll('.rentulo-accessories-row').forEach(function (row) {
          const nameInput = row.querySelector('[data-accessory-field="name"]');
          const qtyInput = row.querySelector('[data-accessory-field="quantity"]');
          const conditionInput = row.querySelector('[data-accessory-field="handoverCondition"]');
          const name = nameInput.value.trim();
          const qty = qtyInput.value.trim();
          const condition = conditionInput.value.trim();
          if (!name && !condition && (!qty || qty === '1')) return;
          if (!name) { invalid = invalid || nameInput; return; }
          if (!/^[1-9]\d?$/.test(qty)) { invalid = invalid || qtyInput; return; }
          items.push({ name, quantity: qty, handoverCondition: condition });
        });
        if (invalid) {
          invalid.focus();
          return { ok: false, items: [], message: translate('offer.accessoriesInvalid', 'Doplňte název součásti a platný počet (1–99).') };
        }
        return { ok: true, items };
      }
    };
  }
  root.RentuloOfferAccessories = { mount, normalize, MAX_ROWS };
  if (typeof module !== 'undefined') module.exports = { normalize, MAX_ROWS };
})(typeof window !== 'undefined' ? window : globalThis);
