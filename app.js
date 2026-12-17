/* أقساطي — منطق الواجهة */
(function () {
  'use strict';

  var C = window.AqsatyCalc;
  var LS = { offers: 'aqsaty.offers.v1', form: 'aqsaty.form.v1', theme: 'aqsaty.theme.v1' };
  var MAX_OFFERS = 4;

  var el = {
    form: document.getElementById('calcForm'),
    price: document.getElementById('price'),
    down: document.getElementById('down'),
    months: document.getElementById('months'),
    rate: document.getElementById('rate'),
    offerName: document.getElementById('offerName'),
    priceErr: document.getElementById('priceErr'),
    downErr: document.getElementById('downErr'),
    monthsErr: document.getElementById('monthsErr'),
    rateErr: document.getElementById('rateErr'),
    basisHint: document.getElementById('basisHint'),
    resultCard: document.getElementById('resultCard'),
    resMonthly: document.getElementById('resMonthly'),
    resMonthlySub: document.getElementById('resMonthlySub'),
    resTotal: document.getElementById('resTotal'),
    resInterest: document.getElementById('resInterest'),
    resExtra: document.getElementById('resExtra'),
    resDown: document.getElementById('resDown'),
    resFinanced: document.getElementById('resFinanced'),
    resPeriodRate: document.getElementById('resPeriodRate'),
    resExplain: document.getElementById('resExplain'),
    addOfferBtn: document.getElementById('addOfferBtn'),
    addOfferNote: document.getElementById('addOfferNote'),
    offersList: document.getElementById('offersList'),
    offersEmpty: document.getElementById('offersEmpty'),
    compareSummary: document.getElementById('compareSummary'),
    clearOffers: document.getElementById('clearOffers'),
    compareCard: document.getElementById('compareCard'),
    themeBtn: document.getElementById('themeBtn'),
    installBtn: document.getElementById('installBtn')
  };

  var state = { basis: 'monthly', result: null, offers: [], justAdded: null };

  /* ---------- تنسيق الأرقام ---------- */
  var nf = new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 2 });

  function num(v) { return nf.format(C.round2(v)); }
  function money(v) { return num(v) + ' ج.م'; }
  function pct(v) { return num(v) + '٪'; }

  var BASIS_LABEL = { monthly: 'في الشهر', yearly: 'في السنة', total: 'على المدة كلها' };
  var BASIS_SHORT = { monthly: 'شهري', yearly: 'سنوي', total: 'على المدة' };
  var BASIS_HINT = {
    monthly: 'زي ما الشركات بتقول «٢٪ شهريًا»: النسبة بتتحسب كل شهر على المبلغ اللي هيتقسط.',
    yearly: 'زي ما البنوك بتقول «٥٪ سنويًا»: بنحوّلها لنسبة على المدة كلها حسب عدد الشهور.',
    total: 'زي «مصاريف إدارية ١٠٪»: النسبة بتتحسب مرة واحدة على المبلغ كله، مش كل شهر ولا كل سنة.'
  };

  /* ---------- التخزين المحلي ---------- */
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* التخزين مقفول */ }
  }
  function load(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }

  /* ---------- الوضع الليلي ---------- */
  function applyTheme(theme) {
    if (theme === 'dark' || theme === 'light') {
      document.documentElement.setAttribute('data-theme', theme);
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    var isDark = theme === 'dark' ||
      (theme !== 'light' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    el.themeBtn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
    el.themeBtn.title = isDark ? 'الوضع النهاري' : 'الوضع الليلي';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isDark ? '#0b1211' : '#0f766e');
  }

  function currentThemeChoice() {
    var saved = load(LS.theme, null);
    return saved === 'dark' || saved === 'light' ? saved : 'auto';
  }

  el.themeBtn.addEventListener('click', function () {
    var next = currentThemeChoice() === 'dark' ? 'light' : 'dark';
    save(LS.theme, next);
    applyTheme(next);
  });

  /* ---------- قراءة الفورم ---------- */
  function readForm() {
    var downRaw = el.down.value.trim();
    var rateRaw = el.rate.value.trim();
    var data = {
      price: C.parseNumber(el.price.value),
      down: downRaw ? C.parseNumber(downRaw) : 0,
      months: C.parseNumber(el.months.value),
      rate: rateRaw ? C.parseNumber(rateRaw) : 0,
      basis: state.basis,
      name: el.offerName.value.trim()
    };
    if (downRaw && isNaN(data.down)) {
      return { ok: false, errors: { down: 'اكتب المقدم بأرقام، أو سيب الخانة فاضية لو مفيش مقدم.' } };
    }
    if (rateRaw && isNaN(data.rate)) {
      return { ok: false, errors: { rate: 'اكتب النسبة بأرقام، أو سيبها فاضية لو مفيش فايدة.' } };
    }
    var computed = C.computeOffer(data);
    if (computed.ok) computed.name = data.name;
    return computed;
  }

  function clearErrors() {
    [['price', el.priceErr], ['down', el.downErr], ['months', el.monthsErr], ['rate', el.rateErr]].forEach(function (pair) {
      var input = el[pair[0]];
      var node = pair[1];
      node.hidden = true;
      node.textContent = '';
      input.removeAttribute('aria-invalid');
    });
  }

  function showErrors(errors) {
    var order = ['price', 'down', 'months', 'rate'];
    var firstInput = null;
    order.forEach(function (key) {
      if (!errors[key]) return;
      var input = el[key];
      var node = el[key + 'Err'];
      node.textContent = errors[key];
      node.hidden = false;
      input.setAttribute('aria-invalid', 'true');
      if (!firstInput) firstInput = input;
    });
    if (firstInput) firstInput.focus();
  }

  /* ---------- النتيجة ---------- */
  function explainBlocks(r) {
    var blocks = [];
    var monthlyFormula = {
      kind: 'formula', label: 'القسط الشهري',
      code: '(' + num(r.financed) + ' + ' + num(r.interest) + ') ÷ ' + num(r.months) + ' = ' + num(r.monthly)
    };

    if (r.interest <= 0.0001) {
      blocks.push({ kind: 'p', text: 'مفيش فايدة ولا مصاريف على العرض ده، فالقسط = المبلغ اللي هيتقسط ÷ عدد الشهور.' });
      blocks.push({
        kind: 'formula', label: 'القسط الشهري',
        code: num(r.financed) + ' ÷ ' + num(r.months) + ' = ' + num(r.monthly)
      });
    } else if (r.basis === 'monthly') {
      blocks.push({
        kind: 'p',
        text: 'الفايدة بتتحسب على المبلغ اللي هيتقسط بعد المقدم (' + money(r.financed) + ') بنسبة ' + pct(r.rate) +
          ' في الشهر، ولمدة ' + num(r.months) + ' شهر.'
      });
      blocks.push({
        kind: 'formula', label: 'الفايدة بالجنيه',
        code: num(r.financed) + ' × ' + pct(r.rate) + ' × ' + num(r.months) + ' = ' + num(r.interest)
      });
      blocks.push(monthlyFormula);
    } else if (r.basis === 'yearly') {
      blocks.push({
        kind: 'p',
        text: 'النسبة ' + pct(r.rate) + ' في السنة، والمدة ' + num(r.months) + ' شهر، يعني ' +
          pct(r.totalRatePercent) + ' على المدة كلها.'
      });
      blocks.push({
        kind: 'formula', label: 'الفايدة بالجنيه',
        code: num(r.financed) + ' × ' + pct(r.totalRatePercent) + ' = ' + num(r.interest)
      });
      blocks.push(monthlyFormula);
    } else {
      blocks.push({
        kind: 'p',
        text: 'النسبة ' + pct(r.rate) + ' على المدة كلها مرة واحدة (مش في الشهر ولا في السنة).'
      });
      blocks.push({
        kind: 'formula', label: 'الفايدة بالجنيه',
        code: num(r.financed) + ' × ' + pct(r.rate) + ' = ' + num(r.interest)
      });
      blocks.push(monthlyFormula);
    }

    blocks.push({
      kind: 'p',
      text: 'إجمالي اللي هتدفعه = المقدم ' + money(r.down) + ' + الأقساط ' + money(r.totalFinanced) + ' = ' +
        money(r.totalPaid) + '، يعني زيادة ' + money(r.extraVsCash) + ' عن سعر الكاش (' + pct(r.extraPercent) + ' من السعر).'
    });
    return blocks;
  }

  function renderResult(r) {
    state.result = r;
    el.resMonthly.textContent = money(r.monthly);
    el.resMonthlySub.textContent = 'على ' + num(r.months) + ' شهر' + (r.down > 0 ? ' + مقدم ' + money(r.down) : '');
    el.resTotal.textContent = money(r.totalPaid);
    el.resInterest.textContent = money(r.interest);
    el.resExtra.textContent = money(r.extraVsCash);
    el.resDown.textContent = money(r.down);
    el.resFinanced.textContent = money(r.financed);
    el.resPeriodRate.textContent = pct(r.totalRatePercent);

    el.resExplain.textContent = '';
    explainBlocks(r).forEach(function (block) {
      if (block.kind === 'formula') {
        var box = document.createElement('div');
        box.className = 'formula';
        var label = document.createElement('span');
        label.className = 'formula-label';
        label.textContent = block.label;
        var code = document.createElement('code');
        code.textContent = block.code;
        box.appendChild(label);
        box.appendChild(code);
        el.resExplain.appendChild(box);
        return;
      }
      var p = document.createElement('p');
      p.textContent = block.text;
      el.resExplain.appendChild(p);
    });

    el.resultCard.hidden = false;
    updateAddButton();
  }

  var noteTimer = null;
  function showAddNote(text, ms) {
    el.addOfferNote.hidden = false;
    el.addOfferNote.textContent = text;
    if (noteTimer) clearTimeout(noteTimer);
    noteTimer = setTimeout(function () { noteTimer = null; updateAddButton(); }, ms || 4000);
  }

  function updateAddButton() {
    var full = state.offers.length >= MAX_OFFERS;
    el.addOfferBtn.disabled = full;
    el.addOfferBtn.textContent = full ? 'المقارنة مليانة (٤ عروض)' : 'ضيف العرض للمقارنة';
    el.addOfferNote.hidden = !full;
    el.addOfferNote.textContent = full ? 'امسح عرض من المقارنة عشان تضيف عرض جديد.' : '';
  }

  /* ---------- المقارنة ---------- */
  function offerRecord(r) {
    return {
      id: 'o' + Date.now() + Math.random().toString(36).slice(2, 7),
      name: r.name || '',
      price: r.price,
      down: r.down,
      months: r.months,
      rate: r.rate,
      basis: r.basis
    };
  }

  function offerTotals(record) {
    return C.computeOffer({ price: record.price, down: record.down, months: record.months, rate: record.rate, basis: record.basis });
  }

  function sameOffer(a, b) {
    return a.price === b.price && a.down === b.down && a.months === b.months &&
      a.rate === b.rate && a.basis === b.basis;
  }

  function persistOffers() { save(LS.offers, state.offers); }

  function offerLabel(record, index) {
    return record.name ? record.name : 'عرض ' + num(index + 1);
  }

  function renderOffers() {
    var rows = state.offers.map(function (record, index) {
      var t = offerTotals(record);
      return { record: record, totals: t, index: index, label: offerLabel(record, index) };
    }).filter(function (row) { return row.totals.ok; });

    rows.sort(function (a, b) { return a.totals.totalPaid - b.totals.totalPaid; });

    el.offersList.textContent = '';

    if (!rows.length) {
      el.offersEmpty.hidden = false;
      el.compareSummary.hidden = true;
      el.clearOffers.hidden = true;
      updateAddButton();
      return;
    }

    el.offersEmpty.hidden = true;
    el.clearOffers.hidden = false;

    var cheapest = rows[0];
    var priciest = rows[rows.length - 1];

    el.compareSummary.hidden = false;
    if (rows.length === 1) {
      el.compareSummary.textContent = 'في المقارنة عرض واحد بس: ' + cheapest.label + ' — قسط ' +
        money(cheapest.totals.monthly) + ' وإجمالي ' + money(cheapest.totals.totalPaid) +
        '. ضيف عرض تاني عشان تشوف الفرق بينهم.';
    } else {
      var gap = C.round2(priciest.totals.totalPaid - cheapest.totals.totalPaid);
      el.compareSummary.textContent = 'الأرخص: ' + cheapest.label + ' — قسط ' + money(cheapest.totals.monthly) +
        ' وإجمالي ' + money(cheapest.totals.totalPaid) + '. الفرق بين الأرخص والأغلى ' + money(gap) + '.';
    }

    rows.forEach(function (row, position) {
      var t = row.totals;
      var card = document.createElement('article');
      card.className = 'offer' + (position === 0 && rows.length > 1 ? ' is-cheapest' : '') +
        (state.justAdded && row.record.id === state.justAdded ? ' is-new' : '');

      var head = document.createElement('div');
      head.className = 'offer-head';
      var name = document.createElement('span');
      name.className = 'offer-name';
      name.textContent = row.label;
      head.appendChild(name);
      if (position === 0 && rows.length > 1) {
        var badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = 'الأرخص';
        head.appendChild(badge);
      }
      card.appendChild(head);

      var nums = document.createElement('div');
      nums.className = 'offer-nums';
      var mBlock = document.createElement('div');
      var mLabel = document.createElement('span');
      mLabel.textContent = 'القسط الشهري';
      var mValue = document.createElement('strong');
      mValue.textContent = money(t.monthly);
      mBlock.appendChild(mLabel);
      mBlock.appendChild(mValue);
      var tBlock = document.createElement('div');
      var tLabel = document.createElement('span');
      tLabel.textContent = 'إجمالي المدفوع';
      var tValue = document.createElement('strong');
      tValue.textContent = money(t.totalPaid);
      tBlock.appendChild(tLabel);
      tBlock.appendChild(tValue);
      nums.appendChild(mBlock);
      nums.appendChild(tBlock);
      card.appendChild(nums);

      var meta = document.createElement('ul');
      meta.className = 'offer-meta';
      [
        ['السعر', money(t.price)],
        ['المقدم', t.down > 0 ? money(t.down) : 'من غير مقدم'],
        ['المدة', num(t.months) + ' شهر'],
        ['الفايدة', pct(t.rate) + ' ' + BASIS_SHORT[t.basis]]
      ].forEach(function (pair) {
        var li = document.createElement('li');
        var k = document.createElement('span');
        k.textContent = pair[0];
        var v = document.createElement('strong');
        v.textContent = pair[1];
        li.appendChild(k);
        li.appendChild(v);
        meta.appendChild(li);
      });
      card.appendChild(meta);

      var diff = document.createElement('p');
      diff.className = 'offer-diff';
      if (position === 0 && rows.length > 1) {
        diff.textContent = 'أرخص عرض في المقارنة';
      } else {
        var extra = C.round2(t.totalPaid - cheapest.totals.totalPaid);
        var extraMonthly = C.round2(t.monthly - cheapest.totals.monthly);
        diff.textContent = 'أغلى من الأرخص بـ ' + money(extra) + ' في الإجمالي' +
          (extraMonthly > 0 ? ' (القسط أغلى بـ ' + money(extraMonthly) + ')' : '');
      }
      card.appendChild(diff);

      var foot = document.createElement('div');
      foot.className = 'offer-foot';
      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'mini-btn';
      remove.textContent = 'امسح العرض';
      remove.setAttribute('data-remove', row.record.id);
      remove.setAttribute('aria-label', 'امسح ' + row.label + ' من المقارنة');
      foot.appendChild(remove);
      card.appendChild(foot);

      el.offersList.appendChild(card);
    });

    state.justAdded = null;
    updateAddButton();
  }

  el.addOfferBtn.addEventListener('click', function () {
    var r = state.result;
    if (!r || !r.ok) return;
    var record = offerRecord(r);

    var duplicate = null;
    state.offers.forEach(function (existing) { if (sameOffer(existing, record)) duplicate = existing; });

    if (duplicate) {
      if (record.name) duplicate.name = record.name;
      persistOffers();
      renderOffers();
      showAddNote('العرض ده موجود في المقارنة بالفعل' + (duplicate.name ? ' باسم «' + duplicate.name + '»' : '') + '.', 4500);
      el.compareCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    if (state.offers.length >= MAX_OFFERS) {
      updateAddButton();
      return;
    }

    state.offers.push(record);
    state.justAdded = record.id;
    persistOffers();
    renderOffers();
    el.compareCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  el.offersList.addEventListener('click', function (event) {
    var btn = event.target.closest('[data-remove]');
    if (!btn) return;
    var id = btn.getAttribute('data-remove');
    state.offers = state.offers.filter(function (record) { return record.id !== id; });
    persistOffers();
    renderOffers();
  });

  el.clearOffers.addEventListener('click', function () {
    state.offers = [];
    persistOffers();
    renderOffers();
  });

  /* ---------- النسبة: الاختيار ---------- */
  function setBasis(basis, silent) {
    state.basis = basis;
    Array.prototype.forEach.call(document.querySelectorAll('.seg'), function (btn) {
      var on = btn.getAttribute('data-basis') === basis;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    el.basisHint.textContent = BASIS_HINT[basis];
    if (!silent && !el.resultCard.hidden) recalcIfValid();
  }

  Array.prototype.forEach.call(document.querySelectorAll('.seg'), function (btn) {
    btn.addEventListener('click', function () { setBasis(btn.getAttribute('data-basis')); });
    btn.addEventListener('keydown', function (event) {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      var buttons = Array.prototype.slice.call(document.querySelectorAll('.seg'));
      var i = buttons.indexOf(btn);
      var next = event.key === 'ArrowRight' ? i - 1 : i + 1; // RTL
      if (next < 0) next = buttons.length - 1;
      if (next >= buttons.length) next = 0;
      buttons[next].focus();
      setBasis(buttons[next].getAttribute('data-basis'));
    });
  });

  /* ---------- الحساب ---------- */
  function recalcIfValid() {
    var computed = readForm();
    if (!computed.ok) return false;
    clearErrors();
    renderResult(computed);
    return true;
  }

  el.form.addEventListener('submit', function (event) {
    event.preventDefault();
    var computed = readForm();
    clearErrors();
    if (!computed.ok) { showErrors(computed.errors); return; }
    renderResult(computed);
    save(LS.form, {
      price: el.price.value, down: el.down.value, months: el.months.value,
      rate: el.rate.value, basis: state.basis, name: el.offerName.value
    });
    el.resultCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  ['price', 'down', 'months', 'rate'].forEach(function (key) {
    el[key].addEventListener('input', function () {
      el[key].removeAttribute('aria-invalid');
      el[key + 'Err'].hidden = true;
      if (!el.resultCard.hidden) recalcIfValid();
    });
    el[key].addEventListener('blur', function () {
      // بنعرض الرقم بأرقام عربية بعد ما تخلص كتابة، عشان يبان زي باقي التطبيق
      var v = C.parseNumber(el[key].value);
      if (!isNaN(v)) el[key].value = nf.format(v);
    });
  });

  /* ---------- استرجاع آخر استخدام ---------- */
  (function restore() {
    var saved = load(LS.form, null);
    if (saved) {
      el.price.value = saved.price || '';
      el.down.value = saved.down || '';
      el.months.value = saved.months || '';
      el.rate.value = saved.rate || '';
      el.offerName.value = saved.name || '';
      setBasis(saved.basis || 'monthly', true);
    } else {
      setBasis('monthly', true);
    }
    var offers = load(LS.offers, []);
    if (Array.isArray(offers)) {
      state.offers = offers.filter(function (record) {
        return record && typeof record === 'object' && offerTotals(record).ok;
      });
    }
    renderOffers();
  })();

  /* ---------- أماكن الإعلانات المحجوزة ----------
     العناصر #ad-slot-mid و #ad-slot-bottom موجودة في الصفحة عشان أي شبكة إعلانات تتركب فيها بعدين.
     دلوقتي مفيش شبكة ولا كود تتبّع: العنصر بيفضل مخفي وهو فاضي، وبيفضل مخفي لو التليفون مش متوصل بالنت. */
  var adSlots = Array.prototype.slice.call(document.querySelectorAll('.ad-slot'));

  function syncAdSlots() {
    var online = navigator.onLine !== false;
    adSlots.forEach(function (slot) {
      var filled = slot.getAttribute('data-ad-filled') === 'true' && slot.childElementCount > 0;
      slot.hidden = !online || !filled;
    });
  }

  window.addEventListener('online', syncAdSlots);
  window.addEventListener('offline', syncAdSlots);
  syncAdSlots();

  /* ---------- تثبيت التطبيق ---------- */
  var installPrompt = null;
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    installPrompt = event;
    el.installBtn.hidden = false;
  });
  el.installBtn.addEventListener('click', function () {
    if (!installPrompt) return;
    installPrompt.prompt();
    installPrompt.userChoice.then(function () {
      installPrompt = null;
      el.installBtn.hidden = true;
    });
  });
  window.addEventListener('appinstalled', function () { el.installBtn.hidden = true; });

  /* ---------- التشغيل أوفلاين ---------- */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* التطبيق بيشتغل عادي من غير أوفلاين */ });
    });
  }

  applyTheme(currentThemeChoice());
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var onChange = function () { if (currentThemeChoice() === 'auto') applyTheme('auto'); };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
  }
})();
