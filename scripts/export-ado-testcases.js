// Exports app/data/qa.js to the Azure DevOps Test Plans CSV import format.
const fs = require('fs'), path = require('path');
const qa = require('../app/data/qa.js');
const q = s => '"' + String(s).replace(/"/g, '""') + '"';
const rows = ['ID,Work Item Type,Title,Test Step,Step Action,Step Expected,Area Path,Assigned To,State,Priority,Tags'];
qa.testCases.forEach(t => {
  rows.push([',Test Case', q(t.title), '', '', '', q('Halden\\WealthCRM\\' + t.suite), '', 'Design', t.priority, q([t.type, t.req, t.id, t.auto ? 'Automated' : 'Manual'].join('; '))].join(','));
  t.steps.forEach((s, i) => rows.push([',', '', i + 1, q(s[0]), q(s[1]), '', '', '', '', ''].join(',')));
});
const out = path.join(__dirname, '..', 'test-management', 'ado-test-cases.csv');
fs.writeFileSync(out, rows.join('\n') + '\n');
console.log('Wrote ' + qa.testCases.length + ' test cases to ' + path.relative(process.cwd(), out));
