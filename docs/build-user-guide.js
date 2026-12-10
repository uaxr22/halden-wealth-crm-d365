// Builds docs/Halden-Wealth-CRM-User-Guide.docx   (node docs/build-user-guide.js)
const fs = require('fs');
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell, WidthType,
  ShadingType, BorderStyle, LevelFormat, TableOfContents, Header, Footer, PageNumber, PageBreak, ExternalHyperlink
} = require('docx');

const GREEN = '0F3B2E', BRASS = 'B98B2E', GREY = '5B665F', LINE = 'C9D1CC', TINT = 'EEF4F1', NOTE = 'FFF6D6';
const W = 9638; // A4 text width at 1" margins (DXA)
const APP = 'https://orgf2905a5a.crm17.dynamics.com/main.aspx?appid=8eb0ca04-8cf4-f111-a5eb-e4fade0d7484';
const PBI = 'https://app.powerbi.com/groups/me/reports/c2599d70-83b7-4ead-bce9-0af393b5051d';
const WEB = 'https://uaxr22.github.io/halden-wealth-crm-d365/';

// ---------- helpers
const t = (text, o) => new TextRun(Object.assign({ text }, o || {}));
const p = (children, o) => new Paragraph(Object.assign({ children: Array.isArray(children) ? children : [t(children)], spacing: { after: 120 } }, o || {}));
const rich = s => s.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map(x => x.startsWith('**') ? t(x.slice(2, -2), { bold: true }) : t(x));
const para = s => p(rich(s));
const H1S = []; let firstH1 = true;
const h1 = s => { H1S.push(s); const pb = firstH1; firstH1 = false; return new Paragraph({ heading: HeadingLevel.HEADING_1, children: [t(s)], pageBreakBefore: pb }); };
const h2 = s => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [t(s)] });
const h3 = s => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [t(s)] });
const bullets = items => items.map(s => new Paragraph({ numbering: { reference: 'bul', level: 0 }, children: rich(s), spacing: { after: 60 } }));
let listN = 0;
const steps = items => { const ref = 'num' + (++listN); numberingConfigs.push({ reference: ref, levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 360 } } } }] }); return items.map(s => new Paragraph({ numbering: { reference: ref, level: 0 }, children: rich(s), spacing: { after: 60 } })); };
const numberingConfigs = [{ reference: 'bul', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 300 } } } }] }];
const border = { style: BorderStyle.SINGLE, size: 4, color: LINE };
const borders = { top: border, bottom: border, left: border, right: border };
function table(head, rows, widths) {
  const total = widths.reduce((a, b) => a + b, 0);
  const cell = (txt, w, isHead) => new TableCell({
    width: { size: w, type: WidthType.DXA }, borders,
    shading: isHead ? { type: ShadingType.CLEAR, color: 'auto', fill: GREEN } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: String(txt).split('\n').map(line => new Paragraph({ spacing: { after: 0 }, children: isHead ? [t(line, { bold: true, color: 'FFFFFF', size: 19 })] : rich(line).map(r => { r.options = r.options; return r; }) }))
  });
  return new Table({
    width: { size: total, type: WidthType.DXA }, columnWidths: widths,
    rows: [new TableRow({ tableHeader: true, children: head.map((h, i) => cell(h, widths[i], true)) })].concat(rows.map(r => new TableRow({ cantSplit: true, children: r.map((c, i) => cell(c, widths[i], false)) })))
  });
}
const gap = () => new Paragraph({ spacing: { after: 60 }, children: [] });
function note(label, text, fill) {
  return new Table({
    width: { size: W, type: WidthType.DXA }, columnWidths: [W],
    rows: [new TableRow({ cantSplit: true, children: [new TableCell({
      width: { size: W, type: WidthType.DXA }, shading: { type: ShadingType.CLEAR, color: 'auto', fill: fill || NOTE },
      borders: { top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, left: { style: BorderStyle.SINGLE, size: 24, color: BRASS } },
      margins: { top: 100, bottom: 100, left: 160, right: 160 },
      children: [new Paragraph({ spacing: { after: 0 }, children: [t(label + '  ', { bold: true })].concat(rich(text)) })]
    })] })]
  });
}
const link = (text, url) => new ExternalHyperlink({ link: url, children: [t(text, { style: 'Hyperlink' })] });

// ---------- content
const body = [];
const add = (...x) => x.flat().forEach(e => body.push(e));

// 1 About
add(h1('1. About this guide'),
  para('This guide explains how to use **Halden Wealth CRM**, the wealth management system that Halden Private Wealth runs on Microsoft Dynamics 365 Customer Engagement. It covers everyday tasks for advisers, client services, compliance and managers: finding and creating clients, onboarding, KYC screening, wealth accounts, service cases and complaints, and reporting.'),
  note('Note', 'Halden Private Wealth is a fictitious firm. All clients, accounts and identifiers in the system are invented sample data for demonstration and testing.'),
  gap(),
  h2('1.1 Who should read it'),
  table(['Role', 'Main tasks in this guide'], [
    ['Wealth adviser', 'Find and create clients, take a client through onboarding, record interactions (sections 4–7, 9)'],
    ['Client services', 'Update client details, service requests, complaints, case deadlines (sections 4, 8)'],
    ['Compliance', 'KYC screening outcomes, enhanced due diligence (EDD) approval, sanctions referrals (section 6)'],
    ['Team leads and managers', 'Overdue cases, Wealth Overview dashboard, Power BI report (sections 8.5, 12)'],
    ['Testers and support', 'Interface monitor, automations, business rules, troubleshooting (sections 10, 11, 13, appendix)']
  ], [2600, W - 2600]),
  gap(),
  h2('1.2 What the system does for you'),
  bullets([
    '**Checks data as you type and save** – for example NI number format, UK postcode, age 18+.',
    '**Guides onboarding** with a five-stage process bar that will not let a client move on until each stage is genuinely complete.',
    '**Works out the risk profile** from the attitude-to-risk score.',
    '**Screens KYC results automatically** and raises a compliance case when enhanced due diligence or a sanctions review is needed.',
    '**Tells the custodian** (CustodyHub) when an active client’s address changes.',
    '**Sets a resolve-by date on every case** and escalates cases that miss it.',
    '**Reports** assets under management, clients, cases and interface health in the app and in Power BI.'
  ]));

// 2 Getting started
add(h1('2. Getting started'),
  h2('2.1 Where to find the system'),
  table(['What', 'Address', 'Sign in'], [
    ['Halden Wealth CRM (Dynamics 365)', APP, 'Your Microsoft work account'],
    ['Power BI report – Halden Wealth Overview', PBI, 'Same work account'],
    ['Web prototype (training/demo only)', WEB, 'No sign-in; not connected to live data']
  ], [2700, 4900, W - 7600]),
  gap(),
  para('You can also open the app from **make.powerapps.com**: choose the environment **NorthstarDev** (top right), select **Apps**, then **Halden Wealth CRM**.'),
  note('Tip', 'If the link says you do not have access, you are probably signed in with a different Microsoft account. Open the link in a private browser window and sign in with your work account, or ask your administrator for a security role.'),
  gap(),
  h2('2.2 The screen at a glance'),
  table(['Part of the screen', 'What it is for'], [
    ['Site map (left)', 'Moves between pages: Overview, Clients, Accounts, Service, Integration. Collapse it with the ≡ button.'],
    ['Command bar (top)', 'Actions for the current page: New, Save, Save & Close, Delete, Refresh, Flow, Share.'],
    ['View selector', 'Above a list, e.g. “Active Clients”. Click the name to switch views (for example to Inactive Clients).'],
    ['Filter by keyword', 'Quick search box above a list – type part of a name and press Enter.'],
    ['Record header', 'Key facts at the top of a record, e.g. client ref, status, KYC and adviser.'],
    ['Process bar', 'On a client: the Client Onboarding stages. Click a stage to open it.'],
    ['Tabs', 'Groups of fields on a record, e.g. Summary, Accounts, Cases & KYC, Interactions.'],
    ['Notifications bar', 'Red messages under the command bar explain why a save or stage move was blocked.']
  ], [2600, W - 2600]),
  gap(),
  h2('2.3 Saving and required fields'),
  bullets([
    'Fields marked with a red asterisk (*) are required. The record will not save until they are filled in.',
    'Use **Save** (or Ctrl+S) to stay on the record, or **Save & Close** to go back to the list.',
    'If something is wrong, a red message appears next to the field and at the top of the form. Correct the field and the message clears.',
    'Fields with a padlock are calculated by the system and cannot be typed into (for example Risk profile, Client ref, Resolve by).'
  ]));

// 3 Navigation
add(h1('3. Finding your way around'),
  para('The site map on the left is the same for everyone who uses the app.'),
  table(['Area', 'Page', 'What you will find'], [
    ['Overview', 'Wealth Overview', 'Dashboard with six charts: AUM by product, clients by risk profile, onboarding pipeline, open cases by category, SLA escalation, interface messages by status'],
    ['Clients', 'Clients', 'All client records. Default view: Active Clients'],
    ['Clients', 'KYC screenings', 'Identity and AML screening results from VerifyID'],
    ['Accounts', 'Wealth accounts', 'ISAs, SIPPs, general investment, discretionary portfolios and cash accounts'],
    ['Service', 'Wealth cases', 'Service requests, complaints, KYC reviews and vulnerable-client cases'],
    ['Service', 'Interactions', 'Calls, meetings, emails and annual reviews with clients'],
    ['Integration', 'Interface monitor', 'Messages exchanged with CustodyHub, VerifyID, DocuVault and Finance GL']
  ], [1500, 2000, W - 3500]),
  gap(),
  h2('3.1 Searching'),
  steps(['Open a list, for example **Clients**.', 'Type part of the name in **Filter by keyword** and press Enter.', 'To search everything, use the magnifier at the top of the screen and type a name or client reference such as HPW-100121.']),
  h2('3.2 Sorting and filtering a list'),
  bullets(['Click a column heading to sort or filter by it.', 'Use **Edit columns** to add a column such as SLA escalated, and **Edit filters** to narrow the list.', 'Changes to a view are personal until you save them as a new view.']));

// 4 Clients
add(h1('4. Working with clients'),
  h2('4.1 Opening a client'),
  para('Open **Clients** and click the client’s name. The client record has four tabs:'),
  table(['Tab', 'Contents'], [
    ['Summary', 'Personal details, contact, address, relationship (adviser, segment, vulnerable flag), suitability and onboarding status'],
    ['Accounts', 'The client’s wealth accounts'],
    ['Cases & KYC', 'Service cases and KYC screenings for the client'],
    ['Interactions', 'Client interactions and the integration messages sent or received for this client']
  ], [2000, W - 2000]),
  gap(),
  h2('4.2 Creating a new client'),
  steps([
    'Open **Clients** and select **New**.',
    'Complete **Personal details**: full name, first name, last name, date of birth and NI number.',
    'Complete **Contact** (email, mobile) and **Address** (address line 1, town/city, postcode, country). Country defaults to United Kingdom.',
    'Choose the **Adviser** and **Segment** under Relationship.',
    'Select **Save**. The system assigns a **Client ref** in the format HPW-nnnnnn and starts the Client Onboarding process at Identify.'
  ]),
  h2('4.3 Rules checked when you save'),
  table(['Field', 'Rule', 'Message if wrong'], [
    ['First name, last name, date of birth, email, NI number, address line 1, town/city', 'Required', 'Field-level “Required” message'],
    ['Date of birth', 'Client must be 18 or over on the day', 'Client must be 18 or over'],
    ['NI number', 'HMRC format, e.g. AB123456C. Spaces and lower case are tidied automatically', 'National Insurance number format is invalid'],
    ['Postcode', 'Required for UK addresses; valid UK format. Stored as e.g. SW3 4HN', 'UK postcode format is invalid / Postcode is required'],
    ['Email', 'Must look like name@domain', 'Email format is invalid'],
    ['Mobile', 'UK mobile starting 07 or +447', 'Mobile must be a UK number (07… or +447…)']
  ], [2900, 3600, W - 6500]),
  gap(),
  note('Tip', 'If several fields are wrong, the message at the top tells you how many: “Fix 2 field error(s) before saving.”'),
  gap(),
  h2('4.4 Attitude to risk and the risk profile'),
  para('Enter the client’s **Attitude-to-risk score** (0–100) in the Suitability section. The **Risk profile** is filled in immediately and is locked.'),
  table(['Score', 'Risk profile'], [['0 – 20', 'Cautious'], ['21 – 40', 'Moderately Cautious'], ['41 – 60', 'Balanced'], ['61 – 80', 'Growth'], ['81 – 100', 'Adventurous']], [3000, W - 3000]),
  gap(),
  h2('4.5 Updating a client'),
  bullets([
    'Change the fields and **Save**. Every change is recorded in **Related › Audit history** (when auditing is enabled).',
    'For an **active** client, changing the address or status automatically sends an update to the custodian (see section 10). Check the Interactions tab › Integration messages to confirm it was sent.',
    'Tick **Vulnerable client** when a client needs extra care. Record the circumstances in a Vulnerable Client case.'
  ]));

// 5 Onboarding
add(h1('5. Client onboarding'),
  para('Every client follows the **Client Onboarding** process shown in the bar at the top of the client record. Completed stages show a tick; the current stage is highlighted.'),
  table(['Stage', 'What you complete', 'You can move on when'], [
    ['1. Identify', 'First name, last name, date of birth, NI number, email', 'All are filled in and pass the rules in 4.3'],
    ['2. KYC & AML', 'KYC status (set automatically from the KYC screening)', 'KYC status is Cleared or Cleared (EDD)'],
    ['3. Suitability', 'Attitude-to-risk score, investment objective, time horizon, capacity for loss', 'All four are completed'],
    ['4. Account Opening', 'Adviser, segment; add the requested wealth accounts on the Accounts tab', 'Both are completed'],
    ['5. Activate', 'Client status', 'Final stage – client status becomes Active']
  ], [1800, 4200, W - 6000]),
  gap(),
  h2('5.1 Moving a client to the next stage'),
  steps(['Open the client.', 'Click the current stage in the process bar to open its panel.', 'Fill in any empty steps (required ones show a red *).', 'Select **Next Stage**.']),
  para('The system saves the client and updates the **Onboarding stage** field. At **Activate** the client status changes to **Active**, which also sends the client to CustodyHub.'),
  h2('5.2 When the system will not let you move on'),
  table(['Message', 'What it means', 'What to do'], [
    ['KYC & AML: KYC outcome must be Cleared before suitability (currently EDD Required)', 'The client is a politically exposed person or has a high-risk country link', 'Wait for Compliance to approve EDD on the KYC screening (section 6.3)'],
    ['… (currently Manual Review)', 'Identity verification needs a manual check', 'Complete the check; update the screening'],
    ['… (currently Referred – Sanctions)', 'Possible sanctions match', 'Do not proceed. Compliance handles the referral case'],
    ['Identify: <field message>', 'A personal detail is missing or invalid', 'Correct the field shown'],
    ['Required step not completed', 'A step in the stage panel is empty', 'Fill it in, then Next Stage']
  ], [3400, 3100, W - 6500]),
  gap(),
  note('Note', 'You can move back a stage with the arrow in the stage panel. Moving back does not undo data you have entered.'));

// 6 KYC
add(h1('6. KYC and AML screening'),
  para('Each client has a **KYC screening** record holding the result from the identity verification provider, VerifyID. You can see it on the client’s **Cases & KYC** tab or under **Clients › KYC screenings**.'),
  h2('6.1 Recording or updating a screening'),
  steps(['Open **KYC screenings** and select **New** (or open the client’s existing screening).', 'Choose the **Client**.', 'Set **Identity verification** (Pass, Refer or Fail) and the flags: Politically exposed person, Sanctions match, High-risk country link, Proof of address received.', 'Select **Save**.']),
  para('Within about a minute the automation **HWM – KYC screening outcome** sets the screening **Outcome** and the client’s **KYC status**, and records the result in the Interface monitor.'),
  h2('6.2 How the outcome is decided'),
  table(['Screening result', 'Outcome / KYC status', 'Automatic action'], [
    ['Identity verification = Fail', 'Rejected', '—'],
    ['Sanctions match = Yes', 'Referred – Sanctions', 'High-priority case “Sanctions referral – compliance review”'],
    ['PEP or high-risk country = Yes', 'EDD Required', 'High-priority case “Enhanced due diligence review”'],
    ['…and EDD approved by Compliance = Yes', 'Cleared (EDD)', '—'],
    ['Identity verification = Refer', 'Manual Review', '—'],
    ['Identity verification = Pass, no flags', 'Cleared', '—']
  ], [3300, 2300, W - 5600]),
  gap(),
  h2('6.3 Approving enhanced due diligence (Compliance)'),
  steps(['Open the High-priority **Enhanced due diligence review** case in **Wealth cases**.', 'Complete your checks and record them in the case.', 'Open the client’s KYC screening and tick **EDD approved by Compliance**; Save.', 'The KYC status changes to **Cleared (EDD)** and the adviser can continue onboarding. Resolve the case with resolution notes.']));

// 7 Accounts
add(h1('7. Wealth accounts'),
  para('Wealth accounts are listed under **Accounts › Wealth accounts** and on each client’s **Accounts** tab.'),
  table(['Product', 'Rules', 'Annual allowance'], [
    ['Stocks & Shares ISA', 'UK residents only', '£20,000 per tax year (6 April – 5 April)'],
    ['SIPP', 'No contributions at age 75 or over', '£60,000 per tax year'],
    ['General Investment Account', 'Any risk profile', '—'],
    ['Discretionary Portfolio', 'Risk profile Balanced or higher; minimum £250,000', '—'],
    ['Cash Account', 'Any risk profile', '—']
  ], [2600, 4000, W - 6600]),
  gap(),
  h2('7.1 Adding an account for a client'),
  steps(['Open the client › **Accounts** tab › **New Wealth Account**.', 'Enter the account number, product, value and opened date.', 'Set **Account status** to Pending while onboarding, Active once opened.', 'Save.']),
  para('Only **Active** accounts count towards assets under management on the dashboard and in Power BI. Pending and Closed accounts are excluded.'));

// 8 Cases
add(h1('8. Service cases and complaints'),
  h2('8.1 Creating a case'),
  steps(['Open **Wealth cases** › **New** (or a client’s Cases & KYC tab › New).', 'Enter a **Title** and choose the **Client**, **Category** and **Priority**.', 'Save. The case gets a reference (CAS-nnnnn) and a **Resolve by** date.']),
  h2('8.2 Resolve-by deadlines'),
  table(['Case', 'Resolve by'], [['High priority', '8 hours after creation'], ['Normal priority', '48 hours after creation'], ['Low priority', '120 hours (5 days) after creation'], ['Complaint (any priority)', '56 days (8 weeks) – FCA DISP final response deadline']], [3500, W - 3500]),
  gap(),
  para('The deadline is recalculated if you change the priority or category before saving.'),
  h2('8.3 Case status'),
  para('Cases move through **New › In Progress › On Hold › Resolved**, or **Cancelled**. To resolve a case:'),
  steps(['Enter **Resolution notes** describing what was done.', 'For a **Complaint**, also choose a **Root cause**.', 'Set **Case status** to Resolved and Save.']),
  note('If you see', '“Resolution notes are required to resolve a case” or “Root cause is required to resolve a complaint”, fill in the missing field and save again.'),
  gap(),
  h2('8.4 Complaints'),
  bullets(['Always use Category **Complaint** so the 8-week deadline applies.', 'Record the root cause – it is needed for regulatory reporting and to fix the underlying problem.']),
  h2('8.5 Overdue cases (escalation)'),
  para('Every hour the automation **HWM – Case SLA escalation** looks for open cases past their resolve-by date. It ticks **SLA escalated** and raises the priority to **High**. Team leads can add the SLA escalated column to the Wealth cases view and see the total on the Wealth Overview dashboard.'));

// 9 Interactions
add(h1('9. Client interactions'),
  steps(['Open the client › **Interactions** tab › **New Client Interaction**.', 'Choose the **Interaction type** (Phone call, Meeting, Email, Annual review), enter a **Subject** and the **Date**.', 'Save. The interaction appears on the client and in **Service › Interactions**.']));

// 10 Interface monitor
add(h1('10. Interface monitor'),
  para('**Integration › Interface monitor** lists every message exchanged with other systems. Each client’s messages also appear on their Interactions tab.'),
  table(['Message type', 'Direction', 'System', 'Created when'], [
    ['PARTY_ACCOUNT_UPSERT', 'OUT', 'CustodyHub', 'An active client’s address, country or status changes'],
    ['SCREENING_RESULT', 'IN', 'VerifyID KYC', 'A KYC screening is created or its result changes'],
    ['DAILY_VALUATION', 'IN', 'CustodyHub', 'Daily valuation file is loaded'],
    ['DOCUMENT_ARCHIVE', 'OUT', 'DocuVault', 'A client document is archived'],
    ['FEE_POSTING', 'OUT', 'Finance GL', 'Fees are posted to the ledger']
  ], [2600, 1100, 1700, W - 5400]),
  gap(),
  table(['Status', 'Meaning', 'What to do'], [
    ['Success', 'Delivered and accepted', 'Nothing'],
    ['Retrying', 'Temporary problem; the system is retrying', 'Check again later'],
    ['Failed', 'Rejected – see Error detail (e.g. HTTP 422 – postcode missing)', 'Correct the client data and save again; raise a case with support if it keeps failing']
  ], [1600, 4000, W - 5600]),
  gap(),
  para('Open a message to see its **Payload** – the exact data sent, e.g. the client’s name in capitals, date of birth as YYYYMMDD and country code GB.'));

// 11 Automations
add(h1('11. Automations (Power Automate)'),
  para('Three cloud flows run in the background. You do not start them; they react to changes or run on a schedule.'),
  table(['Flow', 'Runs when', 'What it does'], [
    ['HWM – KYC screening outcome', 'A KYC screening is added or its result changes', 'Sets Outcome and client KYC status; raises EDD or sanctions cases; logs SCREENING_RESULT'],
    ['HWM – Client sync to CustodyHub', 'A client’s address, country or status changes', 'For active clients only: builds the custody message, checks postcode and NI number are present, logs it as Success or Failed'],
    ['HWM – Case SLA escalation', 'Every hour', 'Open cases past their resolve-by date: SLA escalated = Yes, priority = High']
  ], [2700, 2700, W - 5400]),
  gap(),
  note('For administrators', 'Run history for each flow is in Power Automate (make.powerautomate.com › NorthstarDev › Solutions › Halden Wealth CRM › Cloud flows). A failed run shows the step and the error.'));

// 12 Reporting
add(h1('12. Reporting'),
  h2('12.1 Wealth Overview dashboard (in the app)'),
  para('Open **Overview › Wealth Overview**. Charts update live from the CRM. Click a chart’s list icon to see the records behind it.'),
  table(['Chart', 'Shows'], [
    ['AUM by product', 'Sum of active account values by product'], ['Clients by risk profile', 'Active clients in each risk profile'],
    ['Onboarding pipeline', 'Clients still onboarding, by stage'], ['Open cases by category', 'New, In Progress and On Hold cases'],
    ['Open cases by SLA escalation', 'Escalated vs not escalated open cases'], ['Interface messages by status', 'Success, Retrying, Failed']
  ], [3200, W - 3200]),
  gap(),
  h2('12.2 Power BI report – Halden Wealth Overview'),
  para('The Power BI report gives the same figures with drill-down and filtering. It is in Power BI › **My workspace** › **Halden Wealth Overview**.'),
  table(['Measure', 'Definition'], [
    ['Total AUM', 'Sum of value for wealth accounts with status Active'],
    ['Active Clients / Clients In Onboarding', 'Number of clients with Client status Active / Onboarding'],
    ['Open Cases', 'Cases with status New, In Progress or On Hold'],
    ['SLA Escalated Cases', 'Open cases with SLA escalated = Yes'],
    ['Interface Failures', 'Integration messages not in status Success'],
    ['Average AUM per Client', 'Total AUM ÷ Active Clients'],
    ['ISA Allowance Used %', 'ISA subscriptions this tax year ÷ (£20,000 × active ISAs)']
  ], [3300, W - 3300]),
  gap(),
  note('Important', 'The Power BI report is a snapshot (import mode). It shows data as at its last refresh. Refresh the semantic model “Halden Wealth CRM”, or set a scheduled refresh in its settings, to bring in new CRM changes.'));

// 13 Troubleshooting
add(h1('13. Troubleshooting and FAQ'),
  table(['Problem', 'Likely cause', 'What to do'], [
    ['“You don’t have access” when opening the app', 'Wrong account or no security role', 'Sign in with your work account in a private window; ask your administrator for a role'],
    ['Save is blocked with a red message', 'A business rule failed (section 4.3)', 'Correct the field named in the message'],
    ['Cannot move past KYC & AML', 'KYC status is not Cleared', 'See section 5.2 and 6.3'],
    ['KYC status did not change after saving a screening', 'Automation still running', 'Wait a minute and refresh. If still unchanged, check flow run history'],
    ['No CustodyHub message after an address change', 'Client is not Active, or the flow is off', 'Only active clients are sent. Ask an administrator to check the flow'],
    ['Custody message shows Failed', 'Postcode or NI number missing', 'Complete the client’s details and save again'],
    ['Old values still on screen after a change', 'Browser cache', 'Select Refresh, or press Ctrl+Shift+R'],
    ['Power BI figures differ from the app', 'Report not refreshed since the change', 'Refresh the semantic model in Power BI'],
    ['A message at the top says some components require sign-in', 'Optional Microsoft services in the browser', 'Select Sign in or close the message; the CRM works either way']
  ], [3000, 2700, W - 5700]));

// 14 Glossary
add(h1('14. Glossary'),
  table(['Term', 'Meaning'], [
    ['AUM', 'Assets under management – total value of active wealth accounts'],
    ['BPF', 'Business process flow – the onboarding stages shown in the process bar'],
    ['CustodyHub', 'The custodian system that holds client assets (fictitious)'],
    ['Dataverse', 'The Microsoft database behind Dynamics 365 and Power Apps'],
    ['EDD', 'Enhanced due diligence – extra checks for higher-risk clients'],
    ['FCA DISP', 'Financial Conduct Authority dispute resolution rules – 8 weeks for a final complaint response'],
    ['IDV', 'Identity verification'],
    ['KYC / AML', 'Know your customer / anti-money laundering checks'],
    ['PEP', 'Politically exposed person'],
    ['SIPP', 'Self-invested personal pension'],
    ['SLA', 'Service level agreement – the resolve-by deadline for a case'],
    ['VerifyID', 'The identity and AML screening provider (fictitious)']
  ], [2200, W - 2200]));

// Appendix
add(h1('Appendix A. Business rules reference'),
  para('For support teams and testers. Test case references are in the Halden Wealth CRM Test Pack (Excel).'),
  table(['Rule', 'Applies to', 'Rule', 'Where enforced'], [
    ['BR-01', 'Client', 'Required personal, contact and address fields', 'Column requirement + form script'],
    ['BR-02', 'Client', 'Client must be 18 or over', 'Client form script'],
    ['BR-03', 'Client', 'NI number HMRC format; stored upper case, no spaces', 'Client form script'],
    ['BR-04', 'Client', 'Email format; UK mobile', 'Client form script'],
    ['BR-05', 'Client', 'UK postcode required and valid; normalised', 'Client form script'],
    ['BR-06', 'Client', 'Risk profile from score bands', 'Client form script (on change)'],
    ['BR-07', 'Client', 'Client ref HPW-nnnnnn', 'Autonumber column'],
    ['BPF-01', 'Client', 'Stage gates in Client Onboarding', 'Business process flow + form script'],
    ['KYC-01', 'KYC screening', 'Outcome matrix (section 6.2)', 'Flow: HWM – KYC screening outcome'],
    ['INT-01', 'Client', 'Custody update for active clients', 'Flow: HWM – Client sync to CustodyHub'],
    ['SLA-01/02', 'Wealth case', 'Resolve-by dates and hourly escalation', 'Case form script + Flow: HWM – Case SLA escalation'],
    ['BR-14', 'Wealth case', 'Resolution notes required to resolve', 'Case form script'],
    ['BR-15', 'Wealth case', 'Root cause required to resolve a complaint', 'Case form script']
  ], [1100, 1700, 3700, W - 6500]));

// ---------- cover + toc
const cover = [
  new Paragraph({ spacing: { before: 2400, after: 120 }, children: [t('HALDEN PRIVATE WEALTH', { bold: true, color: BRASS, size: 22, characterSpacing: 40 })] }),
  new Paragraph({ spacing: { after: 120 }, children: [t('Halden Wealth CRM', { bold: true, size: 64, color: GREEN, font: 'Arial' })] }),
  new Paragraph({ spacing: { after: 600 }, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: BRASS, space: 8 } }, children: [t('User Guide', { size: 40, color: GREY })] }),
  p([t('Microsoft Dynamics 365 Customer Engagement · Power Automate · Power BI', { color: GREY })]),
  p([t('Version 1.0 · Release 2026.12 · 10 December 2026', { color: GREY })]),
  p([t('Environment: NorthstarDev · App: Halden Wealth CRM', { color: GREY })]),
  new Paragraph({ spacing: { before: 2400 }, children: [t('Halden Private Wealth is a fictitious firm. All names and data are sample data.', { italics: true, color: GREY, size: 18 })] }),
  new Paragraph({ children: [new PageBreak()] }),
  new Paragraph({ spacing: { after: 200 }, children: [t('Contents', { bold: true, size: 32, color: GREEN })] }),
].concat(H1S.map(h => new Paragraph({ spacing: { after: 100 }, border: { bottom: { style: BorderStyle.DOTTED, size: 4, color: LINE, space: 4 } }, children: [t(h, { size: 22 })] })));

const doc = new Document({
  creator: 'Halden Wealth CRM project', title: 'Halden Wealth CRM – User Guide', description: 'User guide for the Halden Wealth CRM on Dynamics 365',
  features: { updateFields: true },
  styles: {
    default: { document: { run: { font: 'Arial', size: 22 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: 'Arial', size: 34, bold: true, color: GREEN }, paragraph: { spacing: { before: 480, after: 200 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: 'Arial', size: 26, bold: true, color: GREEN }, paragraph: { spacing: { before: 280, after: 120 }, keepNext: true, outlineLevel: 1 } },
      { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: 'Arial', size: 23, bold: true, color: '1D2320' }, paragraph: { spacing: { before: 200, after: 80 }, keepNext: true, outlineLevel: 2 } }
    ]
  },
  numbering: { config: numberingConfigs },
  sections: [{
    properties: { page: { margin: { top: 1440, bottom: 1440, left: 1134, right: 1134 } }, titlePage: true },
    headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [t('Halden Wealth CRM – User Guide', { size: 16, color: GREY })] })] }) },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [t('Page ', { size: 16, color: GREY }), new TextRun({ children: [PageNumber.CURRENT], size: 16, color: GREY })] })] }) },
    children: cover.concat(body)
  }]
});
Packer.toBuffer(doc).then(b => { fs.writeFileSync(__dirname + '/Halden-Wealth-CRM-User-Guide.docx', b); console.log('written', b.length); });
