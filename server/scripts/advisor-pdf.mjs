#!/usr/bin/env node
/**
 * Generate the advisor briefing PDF without external services or fonts.
 * Run from the repository root: npm --prefix server run advisor-pdf
 */
import PDFDocument from 'pdfkit';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const output = path.resolve(__dirname, '../../docs/FreelanceFin_Advisor_Brief.pdf');
fs.mkdirSync(path.dirname(output), { recursive: true });

const doc = new PDFDocument({
  size: 'A4',
  margins: { top: 48, bottom: 54, left: 48, right: 48 },
  bufferPages: true,
  info: {
    Title: 'FreelanceFin - Advisor Briefing',
    Author: 'FreelanceFin FYP Team',
    Subject: 'Product evidence, validation plan, and business hypotheses',
  },
});

const stream = fs.createWriteStream(output);
const finished = new Promise((resolve, reject) => {
  stream.on('finish', resolve);
  stream.on('error', reject);
  doc.on('error', reject);
});
doc.pipe(stream);

const NAVY = '#0F172A';
const INK = '#1E293B';
const MUTED = '#64748B';
const ACCENT = '#4F46E5';
const TEAL = '#0F766E';
const AMBER = '#B45309';
const LINE = '#E2E8F0';
const LEFT = 48;
const TOP = 48;
const WIDTH = doc.page.width - LEFT * 2;
const BOTTOM = doc.page.height - 58;

function ensure(height) {
  if (doc.y + height > BOTTOM) doc.addPage();
}

function paragraph(value, options = {}) {
  const {
    size = 10,
    color = INK,
    font = 'Helvetica',
    gap = 8,
    width = WIDTH,
    x = LEFT,
    lineGap = 2,
  } = options;
  doc.font(font).fontSize(size);
  const height = doc.heightOfString(value, { width, lineGap });
  ensure(height + gap);
  doc.fillColor(color).text(value, x, doc.y, { width, lineGap });
  doc.y += gap;
  doc.x = x;
}

function heading(value, options = {}) {
  const { size = 15, color = NAVY, gap = 10 } = options;
  ensure(size + gap + 12);
  paragraph(value, { size, color, font: 'Helvetica-Bold', gap });
}

function bullet(value, options = {}) {
  const { color = INK, size = 9.5, gap = 6 } = options;
  doc.font('Helvetica').fontSize(size);
  const height = doc.heightOfString(value, { width: WIDTH - 16, lineGap: 2 });
  ensure(height + gap + 4);
  const y = doc.y;
  doc.circle(LEFT + 3, y + 4, 2).fill(ACCENT);
  doc.fillColor(color).text(value, LEFT + 14, y, { width: WIDTH - 14, lineGap: 2 });
  doc.y += gap;
  doc.x = LEFT;
}

function callout(title, body, options = {}) {
  const {
    background = '#EEF2FF',
    titleColor = '#3730A3',
    bodyColor = INK,
    gap = 14,
  } = options;
  doc.font('Helvetica-Bold').fontSize(10);
  const titleHeight = doc.heightOfString(title, { width: WIDTH - 28, lineGap: 1 });
  doc.font('Helvetica').fontSize(9.5);
  const bodyHeight = doc.heightOfString(body, { width: WIDTH - 28, lineGap: 2 });
  const height = titleHeight + bodyHeight + 30;
  ensure(height + gap);
  const y = doc.y;
  doc.roundedRect(LEFT, y, WIDTH, height, 8).fill(background);
  doc.fillColor(titleColor).font('Helvetica-Bold').fontSize(10)
    .text(title, LEFT + 14, y + 12, { width: WIDTH - 28, lineGap: 1 });
  doc.fillColor(bodyColor).font('Helvetica').fontSize(9.5)
    .text(body, LEFT + 14, y + 14 + titleHeight, { width: WIDTH - 28, lineGap: 2 });
  doc.y = y + height + gap;
  doc.x = LEFT;
}

function table(headers, rows, columnWidths, options = {}) {
  const { fontSize = 8.2, gap = 14 } = options;
  const scale = WIDTH / columnWidths.reduce((sum, value) => sum + value, 0);
  const widths = columnWidths.map((value) => value * scale);
  const drawHeader = () => {
    const y = doc.y;
    doc.rect(LEFT, y, WIDTH, 28).fill(NAVY);
    let x = LEFT;
    headers.forEach((header, index) => {
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8)
        .text(header, x + 6, y + 8, { width: widths[index] - 12, lineGap: 1 });
      x += widths[index];
    });
    doc.y = y + 28;
    doc.x = LEFT;
  };
  drawHeader();
  rows.forEach((row, rowIndex) => {
    doc.font('Helvetica').fontSize(fontSize);
    const heights = row.map((cell, index) =>
      doc.heightOfString(String(cell), { width: widths[index] - 12, lineGap: 1 }));
    const height = Math.max(30, Math.max(...heights) + 14);
    if (doc.y + height > BOTTOM) {
      doc.addPage();
      drawHeader();
    }
    const y = doc.y;
    if (rowIndex % 2 === 0) doc.rect(LEFT, y, WIDTH, height).fill('#F8FAFC');
    let x = LEFT;
    row.forEach((cell, index) => {
      doc.fillColor(INK).font('Helvetica').fontSize(fontSize)
        .text(String(cell), x + 6, y + 7, { width: widths[index] - 12, lineGap: 1 });
      x += widths[index];
    });
    doc.rect(LEFT, y + height - 1, WIDTH, 1).fill(LINE);
    doc.y = y + height;
    doc.x = LEFT;
  });
  doc.y += gap;
}

function section(number, title, subtitle) {
  doc.addPage();
  doc.rect(0, 0, doc.page.width, 7).fill(ACCENT);
  doc.fillColor(ACCENT).font('Helvetica-Bold').fontSize(10)
    .text(`SECTION ${number}`, LEFT, TOP, { width: WIDTH });
  doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(23)
    .text(title, LEFT, TOP + 22, { width: WIDTH, lineGap: 2 });
  doc.fillColor(MUTED).font('Helvetica').fontSize(10)
    .text(subtitle, LEFT, TOP + 62, { width: WIDTH, lineGap: 2 });
  doc.y = TOP + 94;
  doc.x = LEFT;
}

/* ------------------------------- cover ------------------------------- */
doc.rect(0, 0, doc.page.width, doc.page.height).fill(NAVY);
doc.rect(0, 0, 12, doc.page.height).fill(ACCENT);
doc.fillColor('#A5B4FC').font('Helvetica-Bold').fontSize(10)
  .text('FCIT  |  UNIVERSITY OF THE PUNJAB  |  JHELUM CAMPUS', LEFT, 66, { width: WIDTH });
doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(42)
  .text('FreelanceFin', LEFT, 132, { width: WIDTH });
doc.fillColor('#C7D2FE').font('Helvetica').fontSize(21)
  .text('Advisor briefing', LEFT, 194, { width: WIDTH });
doc.fillColor('#E2E8F0').font('Helvetica').fontSize(14)
  .text('Proving value, not just building software', LEFT, 232, { width: WIDTH, lineGap: 3 });
doc.rect(LEFT, 282, 74, 4).fill(ACCENT);
doc.fillColor('#CBD5E1').font('Helvetica').fontSize(11)
  .text('Final Year Project', LEFT, 320, { width: WIDTH });
doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(12)
  .text('Prepared for Ms. Raheela', LEFT, 350, { width: WIDTH });
doc.fillColor('#CBD5E1').font('Helvetica').fontSize(10)
  .text('Waleed Hassan  |  Muhammad Abdur Rehman  |  Tariq Jameel  |  Haroon Ahmed', LEFT, 378, {
    width: WIDTH, lineGap: 3,
  });
doc.fillColor('#94A3B8').font('Helvetica').fontSize(9.5)
  .text('Prepared 24 December 2026', LEFT, 420, { width: WIDTH });

doc.roundedRect(LEFT, 480, WIDTH, 116, 10).fill('#1E293B');
doc.fillColor('#A5B4FC').font('Helvetica-Bold').fontSize(10)
  .text('THE HONEST POSITION', LEFT + 18, 500, { width: WIDTH - 36 });
doc.fillColor('#F1F5F9').font('Helvetica').fontSize(11)
  .text(
    'A working full-stack prototype is ready. User demand, willingness to pay, and production readiness are still hypotheses to validate - not facts to overclaim.',
    LEFT + 18, 524, { width: WIDTH - 36, lineGap: 3 }
  );
doc.fillColor('#94A3B8').font('Helvetica').fontSize(9)
  .text('Repository: https://github.com/har638/ffin', LEFT, 650, { width: WIDTH });
doc.fillColor('#94A3B8').font('Helvetica').fontSize(9)
  .text('Local demo: http://localhost:5200  |  Demo account is for evaluation only.', LEFT, 670, {
    width: WIDTH,
  });

/* ------------------------------ section 1 ------------------------------ */
section('1', 'The project in one minute', 'A working product, with a clear workflow and measurable technical evidence.');
paragraph(
  'Freelancers working through Fiverr, Upwork, and direct clients need to move from an inbound request to a paid invoice without losing track of the project, the money, or the next action. FreelanceFin puts that workflow in one application.',
  { size: 10.5, gap: 12 }
);
heading('The core workflow');
table(
  ['Step', 'What the user does', 'Why it matters'],
  [
    ['1. Share', 'Client opens a public request link; no account is required.', 'Removes friction for the client.'],
    ['2. Accept', 'Freelancer accepts the request.', 'Atomically creates the client and project records.'],
    ['3. Deliver', 'Project moves through Pending, In Progress, Completed.', 'Makes ownership and next actions visible.'],
    ['4. Invoice', 'Completed project produces a PDF invoice and email status.', 'Turns delivery into a payment request.'],
    ['5. Get paid', 'Mark paid records income automatically.', 'Connects invoice status to financial reporting.'],
  ],
  [0.8, 2.5, 1.7],
  { fontSize: 8.4 }
);
heading('Implemented capabilities');
bullet('JWT authentication, profile and payment details, public request submission, accept/reject, client and project management.');
bullet('PDF invoices, email retry/resend hooks, paid-invoice income recording, transaction filters, and dashboard aggregation.');
bullet('AI monthly insights and a data-aware chatbot behind a provider interface, with an offline fallback.');
bullet('Per-user isolation is enforced in services, not only by hiding pages in the interface.');
callout('Try the demo', 'Local URL: http://localhost:5200\nLogin: demo@freelancefin.app / demo12345\nPublic request link: http://localhost:5200/request/ayesha-khan-x7f2a9\nUse sample data only; do not enter real financial information.', {
  background: '#ECFDF5', titleColor: TEAL,
});
paragraph(
  'Local verification on 24 December 2026: the 42-check API suite passed, all 13 page-render checks passed with zero captured console errors, and the Vite production build completed. GitHub Actions also passed the same API/page tests and production build on the project branch.',
  { size: 9, color: MUTED, gap: 0 }
);

/* ------------------------------ section 2 ------------------------------ */
section('2', 'What is proven - and what is not', 'A credible FYP separates implementation evidence from business evidence.');
callout(
  'The challenge to address',
  '“No one needs it; no revenue is possible.” The fair response is not to deny the concern. It is to replace a general opinion with observations from real users.',
  { background: '#FFF7ED', titleColor: AMBER }
);
heading('Evidence status');
table(
  ['Claim', 'Status', 'Honest interpretation'],
  [
    ['The requested workflow exists', 'Implemented', 'Local API and page tests exercise the main paths.'],
    ['Users need this exact product', 'Not yet proven', 'Interview target users before making a demand claim.'],
    ['Users will pay', 'Not yet proven', 'Test a specific price and get explicit commitment.'],
    ['Tax/reporting features are compliant', 'Not established', 'Validate with a qualified professional before relying on them.'],
    ['Production email and AI work everywhere', 'Environment-dependent', 'SMTP and external AI keys must be configured and tested.'],
  ],
  [1.8, 1.1, 3.1],
  { fontSize: 8.1 }
);
heading('The validation plan');
bullet('Interview 10-15 freelancers, including people working on Fiverr/Upwork and direct clients.');
bullet('Ask how they currently invoice, what they do at tax/reporting time, and whether they would pay for a specific workflow.');
bullet('Record exact words, frequency of the problem, current workaround, and any willingness to pay - not just “I like it.”');
bullet('Aim for at least three independent users who explicitly say they would pay a defined price. Treat that as a target, not a guaranteed result.');
callout('Do not overclaim', 'Do not present a market-size estimate, tax accuracy, or revenue forecast as established fact. The strongest advisor evidence is a small, transparent validation record.', {
  background: '#F8FAFC', titleColor: NAVY,
});

/* ------------------------------ section 3 ------------------------------ */
section('3', 'A focused reason to exist', 'Differentiate through a specific user and workflow, not through another generic tracker.');
heading('Initial target hypothesis');
paragraph(
  'Start with Pakistan-based freelancers who serve international platforms and also need local payment details, currency-friendly records, and simple financial visibility. This is a hypothesis to test with interviews; it is not a claim that every freelancer has the same problem.',
  { size: 10.5, gap: 12 }
);
heading('Features that can support the story');
bullet('Public request intake: the client does not need to create an account before sending a brief.');
bullet('Pending-payment visibility: the freelancer can see which invoices remain unpaid.');
bullet('Local payment details and display currency: small details that can make the product feel relevant to a specific market.');
bullet('AI grounded in the user’s own records: useful only when the source data is accurate and the limitations are clear.');
heading('Competitive position to test');
table(
  ['Alternative', 'What it does well', 'Question to ask users'],
  [
    ['Bonsai / FreshBooks', 'Established invoicing and business workflows.', 'Which parts fit your local workflow, and which do not?'],
    ['Spreadsheets / chat + email', 'Cheap and familiar.', 'Where does manual tracking cause errors or delay?'],
    ['FreelanceFin', 'One request-to-payment workflow with local details.', 'Would you use it weekly, and what would you pay?'],
  ],
  [1.4, 2.1, 2.5],
  { fontSize: 8.2 }
);
callout('Positioning sentence', '“FreelanceFin is a request-to-payment workspace for freelancers, designed around a specific local workflow - and we are validating whether that workflow is valuable enough to pay for.”', {
  background: '#EEF2FF', titleColor: ACCENT,
});

/* ------------------------------ section 4 ------------------------------ */
section('4', 'Revenue hypotheses to test', 'These are options to investigate, not guaranteed income or a claim that a business already exists.');
table(
  ['Model', 'Initial hypothesis', 'What to validate'],
  [
    ['Freemium subscription', 'Free basic use; paid plan around PKR 500-700/month.', 'Would users pay that amount for the specific feature set?'],
    ['Annual reporting pack', 'A one-time paid summary/report pack, only if its scope is verified.', 'Is there a recurring reporting need and a qualified way to produce it?'],
    ['Payment take-rate', 'A small fee when payment is collected through the product.', 'Requires payment partners, licensing, and operational work; not an immediate plan.'],
    ['Agency seats', 'Per-seat pricing for small agencies managing freelancers.', 'Do agencies have a budget and a repeatable need?'],
  ],
  [1.35, 2.25, 2.4],
  { fontSize: 8.1 }
);
heading('A simple way to test willingness to pay');
bullet('Show a concrete paid-plan page with one price and the exact features included.');
bullet('Ask users to join a waitlist or make a small, explicit commitment; “I like the idea” is weaker evidence.');
bullet('Track conversion and reasons for refusal. Change the segment or feature before changing the price blindly.');
callout('A useful illustrative calculation - not a forecast', 'If 100 users paid PKR 600 per month, gross revenue would be PKR 60,000 per month before hosting, payment, AI, support, and tax costs. The number of paying users is the unknown to discover.', {
  background: '#FFF7ED', titleColor: AMBER,
});
paragraph(
  'Avoid relying on advertising or selling user data as the primary business model. They do not solve the core problem of proving that users value the product.',
  { size: 9.5, color: MUTED }
);

/* ------------------------------ section 5 ------------------------------ */
section('5', 'How to talk to Ms. Raheela', 'A short, confident script that acknowledges the objection and shows the next evidence.');
callout('Suggested 60-second script', '“Ms. Raheela, I built FreelanceFin as a working request-to-payment system, and the main flows are tested. Your objection is fair: a working app does not prove demand. I am not claiming revenue yet. My next step is to interview freelancers, test a specific local workflow, and measure whether anyone will pay a defined price. I would like your review of that evidence plan and the product demo.”', {
  background: '#ECFDF5', titleColor: TEAL, gap: 16,
});
heading('If she asks');
table(
  ['Question', 'Answer with evidence, not enthusiasm'],
  [
    ['Why not use an existing tool?', 'Existing tools may overlap. I will ask users which part of their workflow is missing rather than claiming they are inferior.'],
    ['Why will anyone pay?', 'I will test a concrete price with target users and report refusals as well as commitments.'],
    ['What is technically unfinished?', 'Production MongoDB, real SMTP, external AI configuration, and deployment verification are environment-dependent.'],
    ['What would change your mind?', 'Repeated weekly use, explicit payment commitments, and a clear reason the product beats the current workaround.'],
  ],
  [1.65, 4.35],
  { fontSize: 8.3 }
);
heading('Fourteen-day action plan');
table(
  ['Timing', 'Action', 'Output for the advisor'],
  [
    ['Days 1-2', 'Demonstrate the app and resolve any reported error.', 'Working demo and a short issue log.'],
    ['Days 3-5', 'Recruit and conduct 10-15 interviews.', 'Anonymized notes and exact quotes.'],
    ['Days 6-8', 'Group problems and identify the strongest segment.', 'One-sentence problem statement.'],
    ['Days 9-12', 'Add a pricing page, waitlist, and a public demo.', 'A measurable conversion signal.'],
    ['Days 13-14', 'Present evidence and the next experiment.', 'A decision: continue, narrow, or stop.'],
  ],
  [1.0, 2.8, 2.2],
  { fontSize: 8.1 }
);

/* ------------------------------ section 6 ------------------------------ */
section('6', 'The evidence pack for the meeting', 'Bring a small, honest packet that lets the advisor evaluate the idea quickly.');
heading('Bring these items');
bullet('The live/local demo and demo account, with sample data only.');
bullet('The repository and README, including the FR-to-feature mapping and test commands.');
bullet('Interview notes: date, segment, current workaround, exact problem quote, and payment response.');
bullet('A one-page pricing/waitlist test and the number of visitors who took an action.');
bullet('A short risk list: database deployment, email delivery, AI accuracy, privacy, and regulatory review.');
heading('Decision criteria to agree now');
table(
  ['Signal', 'Target to discuss', 'Decision it informs'],
  [
    ['Problem frequency', 'Several independent users describe the same workflow pain.', 'Whether to narrow the initial segment.'],
    ['Weekly usage', 'A small group returns without being prompted.', 'Whether the workflow has retention potential.'],
    ['Payment commitment', 'At least three explicit commitments at a defined price.', 'Whether to continue paid-plan testing.'],
    ['Workaround comparison', 'Users can explain why the new flow is better.', 'Whether differentiation is real.'],
  ],
  [1.35, 2.65, 2.0],
  { fontSize: 8.2 }
);
callout('Bottom line', 'The build is real and testable. The business case is not proven yet. Show the working system, then show evidence from users. That is a stronger response to “no one needs it” than repeating that no one needs it.', {
  background: '#EEF2FF', titleColor: ACCENT,
});
paragraph(
  'Repository: https://github.com/har638/ffin\nDeployment guide: DEPLOYMENT.md in the repository\nLocal test command: npm test',
  { size: 9, color: MUTED, gap: 0 }
);

/* ------------------------------- footers ------------------------------- */
const range = doc.bufferedPageRange();
// Footer text sits below the normal content margin. Disable automatic page
// breaking only while drawing it, otherwise PDFKit creates blank footer pages.
const savedBottomMargin = doc.page.margins.bottom;
doc.page.margins.bottom = 0;
for (let index = range.start; index < range.start + range.count; index += 1) {
  doc.switchToPage(index);
  doc.page.margins.bottom = 0;
  const cover = index === 0;
  doc.save();
  doc.font('Helvetica').fontSize(8).fillColor(cover ? '#94A3B8' : MUTED);
  doc.text('FreelanceFin  |  Advisor briefing', LEFT, doc.page.height - 29, {
    width: WIDTH - 100, lineBreak: false,
  });
  doc.text(`Page ${index + 1} of ${range.count}`, LEFT + WIDTH - 90, doc.page.height - 29, {
    width: 90, align: 'right', lineBreak: false,
  });
  doc.restore();
}
doc.page.margins.bottom = savedBottomMargin;

doc.end();
await finished;
console.log(`Advisor PDF written to ${output}`);
