import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeAssessment, cleanAssessment } from './run-iq.js';

const cases = [
  ['first 5K, Sunday only', 'beginner', '5K', 4, 1, ['sunday'], ['sunday']],
  ['first 10K, Tuesday only', 'beginner', '10K', 5, 1, ['tuesday'], ['tuesday']],
  ['first half, Friday only', 'beginner', 'half', 6, 1, ['friday'], ['friday']],
  ['weekday beginner, two days', 'beginner', '5K', 8, 2, ['monday', 'thursday'], ['monday', 'thursday']],
  ['weekend beginner, two days', 'beginner', '10K', 10, 2, ['friday', 'saturday'], ['friday', 'saturday']],
  ['returning runner, two days', 'intermediate', '10K', 18, 2, ['tuesday', 'sunday'], ['tuesday', 'sunday']],
  ['half marathon, two days', 'intermediate', 'half', 24, 2, ['wednesday', 'saturday'], ['wednesday', 'saturday']],
  ['advanced runner reduced to one day', 'advanced', '10K', 45, 1, ['thursday'], ['thursday']],
  ['beginners keep all three preferred days', 'beginner', '5K', 12, 3, ['tuesday', 'thursday', 'saturday'], ['tuesday', 'thursday', 'saturday']],
  ['10K cap on extra available days', 'intermediate', '10K', 22, 2, ['tuesday', 'friday', 'sunday'], ['tuesday', 'friday']],
  ['half marathon, four days', 'intermediate', 'half', 32, 4, ['monday', 'wednesday', 'friday', 'sunday'], ['monday', 'wednesday', 'friday', 'sunday']],
  ['advanced half marathon, five days', 'advanced', 'half', 55, 5, ['monday', 'tuesday', 'thursday', 'friday', 'sunday'], ['monday', 'tuesday', 'thursday', 'friday', 'sunday']],
  ['10K, frequency omitted with two selected days', 'intermediate', '10K', 22, 0, ['tuesday', 'friday'], ['tuesday', 'friday']],
  ['beginner, frequency omitted with one selected day', 'beginner', '5K', 6, 0, ['sunday'], ['sunday']],
  ['beginner, duplicate preferred day', 'beginner', '5K', 9, 2, ['tuesday', 'tuesday', 'thursday'], ['tuesday', 'thursday']],
  ['10K ignores an invalid day alongside a valid day', 'intermediate', '10K', 20, 2, ['holiday', 'saturday'], ['saturday']],
  ['no days selected, three-day default', 'beginner', '5K', 8, 3, [], ['monday', 'wednesday', 'saturday']],
  ['no days selected, one session reported', 'beginner', '5K', 5, 1, [], ['monday']],
  ['no days selected, two sessions reported', 'intermediate', '10K', 18, 2, [], ['monday', 'saturday']],
  ['no days or frequency, three-day default', 'beginner', '5K', 0, 0, [], ['monday', 'wednesday', 'saturday']],
];

for (const [name, experience, target_distance, weekly_km, frequency, days, expected] of cases) {
  test('Run IQ scheduling: ' + name, () => {
    const assessment = cleanAssessment({ experience, target_distance, weekly_km, frequency, days, goal: 'finish' });
    const { weekPlan } = analyzeAssessment(assessment);
    assert.deepEqual(weekPlan.map(session => session.day_key), expected);
  });
}

test('a zero-volume beginner and a low-mileage runner get conservative starter weeks', () => {
  const input = { experience: 'beginner', target_distance: 'marathon', goal: 'finish', frequency: 4 };
  const novice = analyzeAssessment(cleanAssessment({ ...input, weekly_km: 0 }));
  assert.deepEqual(novice.weekPlan.map(item => item.day_key), ['monday', 'wednesday', 'friday', 'sunday']);
  assert.ok(novice.weekPlan.every(item => item.km === 0));
  assert.match(novice.weekPlan[0].detail, /easy walking/);
  const low = analyzeAssessment(cleanAssessment({ ...input, weekly_km: 4, frequency: 5 }));
  assert.ok(low.weekPlan.reduce((sum, item) => sum + item.km, 0) <= 4);
});

test('reported limitations suppress prescribed running and implausible benchmarks are ignored', () => {
  const result = analyzeAssessment(cleanAssessment({
    experience: 'advanced', weekly_km: 55, target_distance: 'half', goal: 'time',
    frequency: 6, comfortable_pace: '0:30/km', limitations: 'Returning after injury',
  }));
  assert.equal(result.paces.currentPace, null);
  assert.ok(result.weekPlan.every(item => item.sport === 'recovery'));
});

test('the final split exactly matches the requested marathon finish time', () => {
  const result = analyzeAssessment(cleanAssessment({
    experience: 'intermediate', weekly_km: 35, target_distance: 'marathon',
    goal: 'time', target_time: '3:37:09',
  }));
  assert.equal(result.raceCard.splits.at(-1).cumulative, '3:37:09');
});
