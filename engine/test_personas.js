const assert = require('node:assert/strict');
const data = require('./personas.json');

assert.equal(data.schema_version, 'T64-v1');
assert.ok(Array.isArray(data.personas) && data.personas.length >= 15);
assert.ok(data.needs_catalog && typeof data.needs_catalog === 'object');
assert.equal(data.aspirations.applies_to, 'all_personas');
for (const key of ['goal_options', 'time_horizon_options', 'blocker_options', 'challenge_style_options', 'available_hours_options', 'preferred_help_options', 'questions']) assert.ok(Array.isArray(data.aspirations[key]) && data.aspirations[key].length > 0, `aspirations.${key}`);
assert.ok(data.match_rule_sketch.recommendation_shape.why_recommended.includes('왜 추천했나'));

for (const persona of data.personas) {
  assert.ok(persona.id && persona.name);
  assert.ok(persona.trigger && Array.isArray(persona.trigger.all) && Array.isArray(persona.trigger.any));
  for (const predicate of [...persona.trigger.all, ...persona.trigger.any]) {
    assert.ok(predicate.field && ['eq', 'in', 'gte', 'lte'].includes(predicate.op), `${persona.id}: invalid trigger`);
    assert.ok(predicate.value !== undefined, `${persona.id}: missing trigger value`);
  }
  assert.ok(persona.questions.length >= 8 && persona.questions.length <= 15, `${persona.id}: question count`);
  for (const question of persona.questions) {
    assert.ok(question.id && question.type && question.text, `${persona.id}: incomplete question`);
    assert.ok(['one', 'many'].includes(question.type), `${persona.id}: unsupported question type`);
    assert.ok(Array.isArray(question.options) && question.options.length >= 2, `${persona.id}: options`);
    assert.ok(!/이름|성명|질병명|병명/.test(question.text), `${persona.id}: asks for prohibited free detail`);
  }
  for (const group of persona.needs) {
    assert.ok(group.category && Array.isArray(group.items), `${persona.id}: invalid need group`);
    for (const id of group.items) assert.ok(data.needs_catalog[id], `${persona.id}: unknown need ${id}`);
  }
}

const categories = new Set();
for (const need of Object.values(data.needs_catalog)) {
  assert.ok(need.title && need.what_to_check && need.url && need.checked_date, `${need.id}: missing need field`);
  for (const tag of ['goals', 'blockers', 'challenge_styles']) assert.ok(Array.isArray(need[tag]) && need[tag].length > 0, `${need.id}: missing ${tag}`);
  assert.match(need.checked_date, /^2026-12-29$/);
  categories.add(need.category);
  if (need.category === '부업·소득') assert.match(need.what_to_check, /직장 규정\(겸직·영리업무 제한\)을 먼저 확인/);
  if (need.url === '[미확인]') assert.equal(need.source_status, 'unverified');
  else assert.match(need.url, /^https:\/\//);
}
for (const category of ['결혼·만남', '집·청약', '저축·자산', '부업·소득', '보험·보험금', '병원·진단서·의료비', '돌봄', '사기·과소비 예방', '일자리', '디지털']) assert.ok(categories.has(category), `missing category ${category}`);
assert.ok(data.personas.some(p => p.id === 'single_40s_office'));
assert.ok(data.personas.some(p => p.id === 'elderly'));
const challenger = data.personas.find(p => p.id === 'working_challenger');
assert.ok(challenger && challenger.questions.length >= 8);
assert.ok(challenger.needs.some(group => group.items.includes('naeil_baeum')));
assert.ok(challenger.needs.some(group => group.items.includes('lifelong_voucher')));
assert.ok(challenger.needs.some(group => group.items.includes('kmooc_learning')));
assert.match(data.needs_catalog.naeil_baeum.what_to_check, /지원자격과 제외 대상/);

function valueAt(profile, field) {
  if (Object.prototype.hasOwnProperty.call(profile, field)) return profile[field];
  return field.split('.').reduce((value, key) => value == null ? undefined : value[key], profile);
}

function predicateMatches(profile, predicate) {
  const actual = valueAt(profile, predicate.field);
  if (predicate.op === 'eq') return actual === predicate.value;
  if (predicate.op === 'gte') return typeof actual === 'number' && actual >= predicate.value;
  if (predicate.op === 'lte') return typeof actual === 'number' && actual <= predicate.value;
  if (predicate.op === 'in') {
    const expected = Array.isArray(predicate.value) ? predicate.value : [predicate.value];
    return Array.isArray(actual) ? actual.some(value => expected.includes(value)) : expected.includes(actual);
  }
  return false;
}

function triggerMatches(persona, profile) {
  const { all, any } = persona.trigger;
  return all.every(predicate => predicateMatches(profile, predicate)) && (any.length === 0 || any.some(predicate => predicateMatches(profile, predicate)));
}

const simulations = [
  ['teen', { age: 6 }],
  ['teen', { age: 12 }],
  ['teen', { age: 18 }],
  ['college', { age: 21, person_cond: ['대학생·대학원생'], edu: '대학교(4년제 이상)' }],
  ['early_youth', { age: 24, work_now: '했음' }],
  ['single_30s', { age: 34, household_type: '혼자 삶' }],
  ['single_40s_office', { age: 44, marital: '미혼', work_now: '했음' }],
  ['newlywed', { age: 29, marital: '배우자 있음(동거 포함)' }],
  ['infant_parent', { age: 35, household_type: '부부와 자녀' }],
  ['single_parent', { age: 38, household_type: '나와 자녀(배우자 없이)' }],
  ['midlife_dual_income', { age: 45, household_type: '부부와 자녀', work_now: '했음' }],
  ['retirement_prep', { age: 60 }],
  ['active_senior', { age: 70 }],
  ['elderly', { age: 80 }],
  ['disabled_self', { person_cond: ['장애인'] }],
  ['disabled_family', { household_type: '3대가 함께', 'DC.1': ['장애가 있는 가족'], 'DC.3': '있음', care_parent: '함께 살며 돌봄', main_carer: '본인', family_help: ['병원·차편 도움 받음'], family_worry: ['돈 문제'] }],
  ['family_caregiver', { care_parent: '따로 살며 자주 챙김', main_carer: '본인', family_help: ['병원·차편 도움 받음'], family_worry: ['돈 문제'] }],
  ['working_challenger', { work_now: '했음', aspirations: { goal: ['자격증'] } }]
];
for (const [personaId, profile] of simulations) {
  const persona = data.personas.find(item => item.id === personaId);
  assert.ok(persona && triggerMatches(persona, profile), `trigger simulation failed: ${personaId}`);
}
const college = data.personas.find(item => item.id === 'college');
assert.equal(triggerMatches(college, { age: 21, edu: '대학교(4년제 이상)', person_cond: ['근로자·직장인'] }), false, 'college must use person_cond');
const earlyYouth = data.personas.find(item => item.id === 'early_youth');
assert.equal(triggerMatches(earlyYouth, { age: 35, work_now: '했음', household_type: '부부와 자녀' }), false, 'early_youth must not catch 35+ working parents');
const disabledFamily = data.personas.find(item => item.id === 'disabled_family');
assert.equal(triggerMatches(disabledFamily, { household_type: '부부와 자녀', care_parent: '함께 살며 돌봄', main_carer: '본인' }), false, 'disabled_family must require disability evidence');
console.log(`PASS: ${data.personas.length} personas, ${Object.keys(data.needs_catalog).length} needs, ${simulations.length} trigger simulations`);
