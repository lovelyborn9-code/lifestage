const assert = require('node:assert/strict');
const { match } = require('./match.js');
const codebook = require('./codebook.json');
const sampleData = require('./sample_conditions.json');
const sample = sampleData.rows;

assert.equal(sampleData._note, '예시 데이터 — 실제 API 아님');

function profile(overrides = {}) {
  const base = {
    birth_year: 1990,
    reference_year: 2026,
    sex: '남',
    income_band: '0~50%',
    family_cond: ['다자녀 가구'],
    person_cond: ['근로자·직장인'],
    biz_status: '해당 없음',
    biz_type: '해당 없음',
    ...overrides
  };
  const codes = new Set(base.codes || []);
  for (const field of ['sex', 'income_band', 'family_cond', 'person_cond', 'biz_status', 'biz_type']) {
    for (const value of (Array.isArray(base[field]) ? base[field] : [base[field]])) {
      const mapped = codebook.question_fields[field]?.[value];
      for (const code of (Array.isArray(mapped) ? mapped : [mapped])) if (code) codes.add(code);
    }
  }
  return { ...base, codes: [...codes] };
}

assert.equal(codebook.question_fields.sex['남'], 'JA0101');
assert.equal(codebook.question_fields.income_band['0~50%'], 'JA0201');
assert.equal(codebook.question_fields.family_cond['다자녀 가구'], 'JA0411');
assert.equal(codebook.question_fields.person_cond['근로자·직장인'], 'JA0326');
assert.equal(codebook.question_fields.biz_status['창업 준비 중'], 'JA1101');
assert.equal(codebook.question_fields.biz_type['음식점업'], 'JA1201');

const cases = [
  ['male low-income worker', profile(), ['svc_male_low_income_worker']],
  ['female student', profile({ birth_year: 2005, sex: '여', income_band: '76~100%', family_cond: ['해당 없음'], person_cond: ['대학생·대학원생'], biz_status: '해당 없음', biz_type: '해당 없음' }), ['svc_female_student']],
  ['pregnant single household', profile({ birth_year: 1995, sex: '여', family_cond: ['임신 중', '1인 가구'], person_cond: ['근로자·직장인'] }), ['svc_pregnant_single']],
  ['farmer business', profile({ birth_year: 1980, income_band: '101~200%', family_cond: ['해당 없음'], person_cond: ['농업인'], biz_status: '영업 중', biz_type: '농업·임업·어업' }), ['svc_farmer_business']],
  ['disabled veteran', profile({ birth_year: 1960, sex: '남', income_band: '51~75%', family_cond: ['해당 없음'], person_cond: ['장애인', '국가보훈대상자'], biz_status: '해당 없음', biz_type: '해당 없음' }), ['svc_disabled_veteran']],
  ['founder manufacturing', profile({ birth_year: 1998, sex: '남', income_band: '76~100%', family_cond: ['무주택 세대'], person_cond: ['구직자·실업자'], biz_status: '창업 준비 중', biz_type: '제조업' }), ['svc_founder_manufacturing']],
  ['multicultural family', profile({ birth_year: 1988, sex: '여', income_band: '0~50%', family_cond: ['다문화가족'], person_cond: ['해당 없음'], biz_status: '해당 없음', biz_type: '해당 없음' }), ['svc_multicultural']],
  ['unrestricted service', profile({ birth_year: 1950, sex: '여', income_band: '200% 넘음', family_cond: ['해당 없음'], person_cond: ['해당 없음'], biz_status: '해당 없음', biz_type: '해당 없음' }), ['svc_unrestricted']]
];

for (const [name, input, expected] of cases) {
  const result = match(input, sample);
  const wanted = expected.includes('svc_unrestricted') ? expected : [...expected, 'svc_unrestricted'];
  assert.deepEqual(result.matchedServiceIds, wanted, name);
  assert.equal(result.status, '확인해 볼 후보', name);
  for (const candidate of result.candidates) assert.ok(candidate.reasons.length > 0, name);
}

const ageOut = match(profile({ birth_year: 2005, sex: '남', family_cond: ['해당 없음'], person_cond: ['해당 없음'] }), [
  { serviceId: 'age_only', JA0110: 40, JA0111: 50 }
]);
assert.deepEqual(ageOut.matchedServiceIds, []);

const groupAnd = match(profile({ family_cond: ['다문화가족'], person_cond: ['장애인'] }), [
  { serviceId: 'both_groups', JA0401: 'Y', JA0328: 'Y' },
  { serviceId: 'family_only', JA0401: 'Y' }
]);
assert.deepEqual(groupAnd.matchedServiceIds, ['both_groups', 'family_only']);

const workerOnly = match({ codes: [] }, [{ serviceId: 'worker_only', JA0326: 'Y' }]);
assert.deepEqual(workerOnly.matchedServiceIds, [], 'JA0326 must not match a profile with no personal-condition code');

const explicitNone = match({ codes: ['JA0322', 'JA0410'] }, [{ serviceId: 'explicit_none', JA0322: 'Y', JA0410: 'Y' }]);
assert.deepEqual(explicitNone.matchedServiceIds, ['explicit_none'], 'JA0322/JA0410 require explicit profile codes');
const implicitNone = match({ codes: [] }, [{ serviceId: 'implicit_none', JA0322: 'Y', JA0410: 'Y' }]);
assert.deepEqual(implicitNone.matchedServiceIds, [], 'absence of codes is not an implicit 해당 없음 match');

const noAgeLimit = match(profile({ birth_year: 1990 }), [{ serviceId: 'blank_age', JA0110: '', JA0111: '' }, { serviceId: 'null_age', JA0110: null, JA0111: null }]);
assert.deepEqual(noAgeLimit.matchedServiceIds, ['blank_age', 'null_age'], 'blank and null age bounds mean no limit');
const lowerOnly = match(profile({ birth_year: 2000 }), [{ serviceId: 'lower_only', JA0110: 19, JA0111: null }]);
assert.deepEqual(lowerOnly.matchedServiceIds, ['lower_only'], 'a lower-only age bound has no upper limit');
const upperOnly = match(profile({ birth_year: 2015 }), [{ serviceId: 'upper_only', JA0110: '', JA0111: 18 }]);
assert.deepEqual(upperOnly.matchedServiceIds, ['upper_only'], 'an upper-only age bound has no lower limit');
const mergedAge = match(profile({ birth_year: 1990 }), [
  { serviceId: 'merged_age', JA0110: 20, JA0111: 40 },
  { serviceId: 'merged_age', JA0110: 30, JA0111: 50 }
]);
assert.deepEqual(mergedAge.matchedServiceIds, ['merged_age'], 'multiple rows use the intersected age range');

const stageChild = match(profile({ birth_year: 2010, person_cond: ['고등학생'] }), [{ serviceId: 'stage_1_child', JA0319: 'Y' }]);
assert.deepEqual(stageChild.matchedServiceIds, ['stage_1_child'], 'stage 1 under-18 profile');
const stageRetirement = match(profile({ birth_year: 1966, income_band: '200% 넘음' }), [{ serviceId: 'stage_6_retirement', JA0110: 40, JA0111: 60, JA0205: 'Y' }]);
assert.deepEqual(stageRetirement.matchedServiceIds, ['stage_6_retirement'], 'stage 6 profile at age 60');
const stageLateSenior = match(profile({ birth_year: 1942, family_cond: ['해당 없음'], person_cond: ['질병·질환이 있음'] }), [{ serviceId: 'stage_8_late_senior', JA0330: 'Y' }]);
assert.deepEqual(stageLateSenior.matchedServiceIds, ['stage_8_late_senior'], 'stage 8 profile over 80');

console.log(`PASS: ${cases.length + 12} virtual profiles and condition-group checks`);
