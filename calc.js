/* أقساطي — حساب التقسيط (فايدة بسيطة على المبلغ المقسط) */
(function (root) {
  'use strict';

  var ARABIC_INDIC = /[\u0660-\u0669]/g;
  var EXTENDED_ARABIC_INDIC = /[\u06F0-\u06F9]/g;

  function toLatinDigits(str) {
    return String(str)
      .replace(ARABIC_INDIC, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(EXTENDED_ARABIC_INDIC, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
  }

  /** يقبل أرقام عربية أو إنجليزيزة، بفواصل أو من غيرها. بيرجع NaN لو مش رقم. */
  function parseNumber(raw) {
    if (raw === null || raw === undefined) return NaN;
    var s = toLatinDigits(String(raw)).trim();
    if (!s) return NaN;
    s = s
      .replace(/[\u066C\u060C,\s\u200e\u200f\u061c]/g, '') // ٬ ، , مسافات وعلامات اتجاه
      .replace(/\u066B/g, '.');                            // الفاصلة العشرية العربية
    if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
    var n = parseFloat(s);
    return isFinite(n) ? n : NaN;
  }

  var BASES = ['monthly', 'yearly', 'total'];

  function round2(v) { return Math.round(v * 100) / 100; }

  /**
   * computeOffer({price, down, months, rate, basis})
   * الفايدة بسيطة (ثابتة) على المبلغ المقسط = السعر - المقدم.
   *  monthly: النسبة في الشهر  -> النسبة على المدة = النسبة × عدد الشهور
   *  yearly : النسبة في السنة -> النسبة على المدة = النسبة × (عدد الشهور ÷ ١٢)
   *  total  : النسبة على المدة كلها مرة واحدة
   */
  function computeOffer(input) {
    var price = Number(input.price);
    var down = input.down === undefined || input.down === null || input.down === '' ? 0 : Number(input.down);
    var months = Number(input.months);
    var rate = input.rate === undefined || input.rate === null || input.rate === '' ? 0 : Number(input.rate);
    var basis = BASES.indexOf(input.basis) >= 0 ? input.basis : 'monthly';
    var errors = {};

    if (!(price > 0)) errors.price = 'اكتب سعر الحاجة الأول.';
    else if (price > 100000000) errors.price = 'السعر ده كبير أوي. اتأكد إنك كتبته صح.';

    if (down < 0) errors.down = 'المقدم مينفعش يكون بالسالب.';
    else if (price > 0 && down > price) errors.down = 'المقدم أكبر من سعر الحاجة نفسه.';
    else if (price > 0 && down === price) errors.down = 'لو المقدم = سعر الحاجة، مفيش حاجة تتقسط.';

    if (!(months >= 1)) errors.months = 'اكتب عدد الشهور (١ على الأقل).';
    else if (months !== Math.round(months)) errors.months = 'عدد الشهور لازم يكون رقم صحيح.';
    else if (months > 120) errors.months = 'عدد الشهور كبير أوي. خليه ١٢٠ شهر (١٠ سنين) أو أقل.';

    if (!(rate >= 0)) errors.rate = 'النسبة لازم تكون صفر أو أكتر.';
    else if (rate > 100) errors.rate = 'النسبة دي عالية جدًا. اتأكد إنك كتبتها صح.';

    if (Object.keys(errors).length) return { ok: false, errors: errors };

    var financed = price - down;
    var totalRatePercent;
    if (basis === 'yearly') totalRatePercent = rate * months / 12;
    else if (basis === 'total') totalRatePercent = rate;
    else totalRatePercent = rate * months;

    var interest = financed * totalRatePercent / 100;
    var totalFinanced = financed + interest;
    var monthly = totalFinanced / months;
    var totalPaid = down + totalFinanced;

    return {
      ok: true,
      price: price,
      down: down,
      months: months,
      rate: rate,
      basis: basis,
      financed: round2(financed),
      totalRatePercent: round2(totalRatePercent),
      interest: round2(interest),
      totalFinanced: round2(totalFinanced),
      monthly: round2(monthly),
      totalPaid: round2(totalPaid),
      extraVsCash: round2(totalPaid - price),
      extraPercent: round2(price > 0 ? ((totalPaid - price) / price) * 100 : 0)
    };
  }

  var api = { parseNumber: parseNumber, computeOffer: computeOffer, round2: round2, toLatinDigits: toLatinDigits };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AqsatyCalc = api;
})(typeof self !== 'undefined' ? self : this);
