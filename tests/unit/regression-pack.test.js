// Runs every automated test case in the regression pack (app/data/qa.js) – same checks as
// the in-app "Run regression pack" button – and writes a JUnit-style summary for the pipeline.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../../app/assets/rules.js');
const seed = require('../../app/data/seed.json');
const qa = require('../../app/data/qa.js');
const checks = require('../../app/assets/checks.js')(R, seed, '2026-12-09');

for (const tc of qa.testCases.filter(t => t.auto)) {
  test(`${tc.id} [${tc.req}] ${tc.title}`, () => {
    assert.ok(checks[tc.auto], 'missing automation: ' + tc.auto);
    const r = checks[tc.auto]();
    assert.equal(r.pass, true, r.detail);
  });
}
test('every requirement is covered by at least one test case', () => {
  qa.requirements.forEach(rq => assert.ok(qa.testCases.some(t => t.req === rq.id), rq.id + ' has no tests'));
});
test('every defect links to an existing test case', () => {
  qa.defects.forEach(d => assert.ok(qa.testCases.some(t => t.id === d.found), d.id));
});
