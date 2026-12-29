(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LifeStageSupportMatcher = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const GROUPS = [
    { name: '성별', codes: /^JA01(0[12])$/ },
    { name: '소득', codes: /^JA02\d{2}$/ },
    { name: '가족 조건', codes: /^JA030[123]$|^JA04\d{2}$/ },
    { name: '개인 조건', codes: /^JA03(1[3-9]|2[0289]|26|27|30)$/ },
    { name: '사업 상태', codes: /^JA11\d{2}$/ },
    { name: '사업 업종', codes: /^JA12\d{2}$|^JA22\d{2}$/ }
  ];

  function asArray(value) { return value == null ? [] : Array.isArray(value) ? value : [value]; }
  function isFlag(value) { return value === true || String(value).toUpperCase() === 'Y' || String(value).toUpperCase() === 'TRUE' || value === 1; }
  function ageOf(profile) {
    if (!Number.isFinite(Number(profile.birth_year))) return null;
    const year = Number.isFinite(Number(profile.reference_year)) ? Number(profile.reference_year) : new Date().getFullYear();
    return year - Number(profile.birth_year);
  }
  function profileCodes(profile) {
    const codes = new Set(asArray(profile.codes).filter(Boolean));
    for (const value of asArray(profile.sex)) if (/^JA01/.test(value)) codes.add(value);
    if (profile.sex === '남') codes.add('JA0101');
    if (profile.sex === '여') codes.add('JA0102');
    for (const field of ['income_band', 'family_cond', 'person_cond', 'biz_status', 'biz_type']) {
      for (const code of asArray(profile[field]).flatMap(v => Array.isArray(v) ? v : [v])) if (/^JA\d{4}$/.test(code)) codes.add(code);
    }
    return codes;
  }
  function rowCodes(row) {
    return Object.keys(row).filter(key => /^JA\d{4}$/.test(key) && isFlag(row[key]));
  }
  function ageRange(row) {
    const toAge = value => {
      if (value === null || value === undefined || String(value).trim() === '') return null;
      const number = Number(value);
      return Number.isFinite(number) ? number : null;
    };
    return { start: toAge(row.JA0110), end: toAge(row.JA0111) };
  }
  function serviceId(row) { return row.serviceId ?? row.serviceID ?? row.service_id ?? row.svcId ?? row.bizId; }
  function match(profile, conditionsRows) {
    const rows = Array.isArray(conditionsRows) ? conditionsRows : [];
    const codes = profileCodes(profile);
    const age = ageOf(profile);
    const byService = new Map();
    for (const row of rows) {
      const id = serviceId(row);
      if (!id) continue;
      if (!byService.has(id)) byService.set(id, []);
      byService.get(id).push(row);
    }
    const candidates = [];
    for (const [id, serviceRows] of byService) {
      const displayed = new Map();
      let range = { start: null, end: null };
      for (const row of serviceRows) {
        for (const code of rowCodes(row)) {
          const group = GROUPS.find(g => g.codes.test(code));
          if (group) { if (!displayed.has(group.name)) displayed.set(group.name, new Set()); displayed.get(group.name).add(code); }
        }
        const r = ageRange(row);
        if (r.start !== null) range.start = range.start === null ? r.start : Math.max(range.start, r.start);
        if (r.end !== null) range.end = range.end === null ? r.end : Math.min(range.end, r.end);
      }
      const reasons = [];
      let passes = true;
      if (range.start !== null || range.end !== null) {
        const inRange = age !== null && (range.start === null || age >= range.start) && (range.end === null || age <= range.end);
        if (!inRange) passes = false;
        reasons.push(`나이 ${range.start ?? ''}~${range.end ?? ''}세: ${inRange ? '일치' : '불일치'}`);
      }
      for (const [name, required] of displayed) {
        const hit = [...required].filter(code => codes.has(code));
        if (!hit.length) passes = false;
        reasons.push(`${name}: ${hit.length ? hit.join(', ') + ' 일치' : '불일치'}`);
      }
      if (!displayed.size && range.start === null && range.end === null) reasons.push('표시된 조건 없음: 제한 없음');
      if (passes) candidates.push({ serviceId: id, reasons });
    }
    return { status: '확인해 볼 후보', matchedServiceIds: candidates.map(c => c.serviceId), candidates };
  }
  return { match };
});
