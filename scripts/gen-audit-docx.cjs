// MediSave Technical Architecture Audit — DOCX generator (read-only audit deliverable)
// Recipe R1 (Pure Paragraph Left) + MC-1 Medical Blue palette, English formal report (Profile A).
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  Header, Footer, PageNumber, NumberFormat, AlignmentType, HeadingLevel,
  WidthType, BorderStyle, ShadingType, SectionType, TableOfContents,
  PageBreak, TableLayoutType, LevelFormat,
} = require("docx");
const fs = require("fs");

// ─── Palette: MC-1 Medical Blue (design-system.md) ───────────────────────────
const P = {
  bg: "F5F8FC", primary: "1A5276", accent: "2E86C1",
  body: "000000", secondary: "606060",
  cover: { titleColor: "1A5276", subtitleColor: "606060", metaColor: "707070", footerColor: "A0A0A0" },
  table: { headerBg: "2E86C1", headerText: "FFFFFF", accentLine: "1A5276", innerLine: "D0DDE8", surface: "EDF3F8" },
};

const NB = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const noBorders = { top: NB, bottom: NB, left: NB, right: NB };
const allNoBorders = { top: NB, bottom: NB, left: NB, right: NB, insideHorizontal: NB, insideVertical: NB };

const FONT = { ascii: "Times New Roman", eastAsia: "SimSun" };
const HFONT = { ascii: "Times New Roman", eastAsia: "SimHei" };

// ─── Cover helpers (design-system.md, Latin-width adjusted: EN char ~ pt*10 twips) ──
function splitTitleLines(title, charsPerLine) {
  if (title.length <= charsPerLine) return [title];
  const breakAfter = new Set([..."\uFF0C\u3002\u3001\uFF1B\uFF1A\uFF01\uFF1F", ..."-_/", ..." \t"]);
  const lines = [];
  let remaining = title;
  while (remaining.length > charsPerLine) {
    let breakAt = -1;
    for (let i = charsPerLine; i >= Math.floor(charsPerLine * 0.6); i--) {
      if (i < remaining.length && breakAfter.has(remaining[i - 1])) { breakAt = i; break; }
    }
    if (breakAt === -1) {
      const limit = Math.min(remaining.length, Math.ceil(charsPerLine * 1.3));
      for (let i = charsPerLine + 1; i < limit; i++) {
        if (breakAfter.has(remaining[i - 1])) { breakAt = i; break; }
      }
    }
    if (breakAt === -1) breakAt = charsPerLine;
    lines.push(remaining.slice(0, breakAt).trim());
    remaining = remaining.slice(breakAt).trim();
  }
  if (remaining) lines.push(remaining);
  if (lines.length > 1 && lines[lines.length - 1].length <= 2) {
    const last = lines.pop();
    lines[lines.length - 1] += last;
  }
  return lines;
}

function calcTitleLayout(title, maxWidthTwips, preferredPt = 40, minPt = 24) {
  const charWidth = (pt) => pt * 10; // Latin text: about half the width of CJK glyphs
  const charsPerLine = (pt) => Math.floor(maxWidthTwips / charWidth(pt));
  let titlePt = preferredPt;
  let lines;
  while (titlePt >= minPt) {
    const cpl = charsPerLine(titlePt);
    if (cpl < 2) { titlePt -= 2; continue; }
    lines = splitTitleLines(title, cpl);
    if (lines.length <= 3) break;
    titlePt -= 2;
  }
  if (!lines || lines.length > 3) {
    lines = splitTitleLines(title, charsPerLine(minPt));
    titlePt = minPt;
  }
  return { titlePt, titleLines: lines };
}

function calcCoverSpacing(params) {
  const {
    titleLineCount = 1, titlePt = 36, hasSubtitle = false,
    hasEnglishLabel = false, metaLineCount = 0,
    fixedHeight = 800, pageHeight = 16838,
    marginTop = 0, marginBottom = 0,
  } = params;
  const SAFETY = 1200;
  const usableHeight = pageHeight - marginTop - marginBottom - SAFETY;
  const titleHeight = titleLineCount * (titlePt * 23 + 200);
  const subtitleHeight = hasSubtitle ? (12 * 23 + 600) : 0;
  const englishLabelHeight = hasEnglishLabel ? (9 * 23 + 600) : 0;
  const metaHeight = metaLineCount * (10 * 23 + 100);
  const implicitParaHeight = 3 * 300;
  const contentHeight = titleHeight + subtitleHeight + englishLabelHeight + metaHeight + fixedHeight + implicitParaHeight;
  const remainingSpace = usableHeight - contentHeight;
  const safeRemaining = Math.max(remainingSpace, 400);
  const FOOTER_MIN = 800;
  const rawTop = Math.floor(safeRemaining * 0.45);
  const rawBottom = Math.floor(safeRemaining * 0.45);
  const bottomSpacing = Math.max(rawBottom, FOOTER_MIN);
  const topSpacing = Math.max(rawTop - Math.max(0, FOOTER_MIN - rawBottom), 400);
  const midSpacing = Math.max(safeRemaining - topSpacing - bottomSpacing, 0);
  return { topSpacing, midSpacing, bottomSpacing };
}

// ─── Recipe R1: Pure Paragraph Cover (Left-Aligned) ──────────────────────────
function buildCoverR1(config) {
  const PAL = config.palette;
  const padL = 1200, padR = 800;
  const availableWidth = 11906 - padL - padR - 300;
  const { titlePt, titleLines } = calcTitleLayout(config.title, availableWidth, 40, 24);
  const titleSize = titlePt * 2;
  const spacing = calcCoverSpacing({
    titleLineCount: titleLines.length, titlePt,
    hasSubtitle: !!config.subtitle, hasEnglishLabel: !!config.englishLabel,
    metaLineCount: (config.metaLines || []).length,
    fixedHeight: 400,
  });
  const accentLeft = { style: BorderStyle.SINGLE, size: 8, color: PAL.accent, space: 12 };
  const children = [];
  children.push(new Paragraph({ spacing: { before: spacing.topSpacing } }));
  if (config.englishLabel) {
    children.push(new Paragraph({
      indent: { left: padL, right: padR }, spacing: { after: 500 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: PAL.accent, space: 8 } },
      children: [new TextRun({
        text: config.englishLabel.split("").join("  "),
        size: 18, color: PAL.accent, font: { ascii: "Calibri", eastAsia: "SimHei" }, characterSpacing: 40,
      })],
    }));
  }
  for (let i = 0; i < titleLines.length; i++) {
    children.push(new Paragraph({
      indent: { left: padL },
      spacing: { after: i < titleLines.length - 1 ? 100 : 300, line: Math.ceil(titlePt * 23), lineRule: "atLeast" },
      children: [new TextRun({
        text: titleLines[i], size: titleSize, bold: true,
        color: PAL.titleColor, font: { eastAsia: "SimHei", ascii: "Arial" },
      })],
    }));
  }
  if (config.subtitle) {
    children.push(new Paragraph({
      indent: { left: padL }, spacing: { after: 800 },
      children: [new TextRun({
        text: config.subtitle, size: 24, color: PAL.subtitleColor,
        font: { eastAsia: "Microsoft YaHei", ascii: "Arial" },
      })],
    }));
  }
  for (const line of (config.metaLines || [])) {
    children.push(new Paragraph({
      indent: { left: padL + 200 }, spacing: { after: 80 },
      border: { left: accentLeft },
      children: [new TextRun({
        text: line, size: 24, color: PAL.metaColor,
        font: { eastAsia: "Microsoft YaHei", ascii: "Arial" },
      })],
    }));
  }
  children.push(new Paragraph({ spacing: { before: spacing.bottomSpacing } }));
  children.push(new Paragraph({
    indent: { left: padL, right: padR },
    border: { top: { style: BorderStyle.SINGLE, size: 2, color: PAL.accent, space: 8 } },
    spacing: { before: 200 },
    children: [
      new TextRun({ text: config.footerLeft || "", size: 16, color: PAL.footerColor, font: { ascii: "Arial" } }),
      new TextRun({ text: "                                        " }),
      new TextRun({ text: config.footerRight || "", size: 16, color: PAL.footerColor, font: { ascii: "Arial" } }),
    ],
  }));
  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: "exact" },
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: PAL.bg }, borders: noBorders,
        children,
      })],
    })],
  })];
}

// ─── Body builders ───────────────────────────────────────────────────────────
function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 360, after: 160, line: 312 },
    children: [new TextRun({ text, bold: true, size: 32, color: P.primary, font: HFONT })],
  });
}
function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 120, line: 312 },
    children: [new TextRun({ text, bold: true, size: 28, color: P.primary, font: HFONT })],
  });
}
function body(text) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 312, after: 120 },
    children: [new TextRun({ text, size: 24, color: P.body, font: FONT })],
  });
}
function bodyRich(parts) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 312, after: 120 },
    children: parts.map((p) => new TextRun({ text: p.t, bold: !!p.b, size: 24, color: P.body, font: FONT })),
  });
}
function bullet(text) {
  return new Paragraph({
    alignment: AlignmentType.LEFT,
    bullet: { level: 0 },
    spacing: { line: 312, after: 60 },
    children: [new TextRun({ text, size: 24, color: P.body, font: FONT })],
  });
}
function numbered(ref, text) {
  return new Paragraph({
    alignment: AlignmentType.LEFT,
    numbering: { reference: ref, level: 0 },
    spacing: { line: 312, after: 60 },
    children: [new TextRun({ text, size: 24, color: P.body, font: FONT })],
  });
}
let tableNo = 0;
function caption(text) {
  tableNo += 1;
  return new Paragraph({
    keepNext: true,
    alignment: AlignmentType.LEFT,
    spacing: { before: 160, after: 80, line: 312 },
    children: [new TextRun({ text: "Table " + tableNo + ": " + text, bold: true, size: 21, color: P.secondary, font: FONT })],
  });
}
function cellPara(text, opts = {}) {
  return new Paragraph({
    alignment: opts.center ? AlignmentType.CENTER : AlignmentType.LEFT,
    spacing: { line: 276 },
    children: [new TextRun({
      text, size: 21, bold: !!opts.bold,
      color: opts.color || P.body, font: FONT,
    })],
  });
}
function tbl(headers, rows, widths, opts = {}) {
  const m = { top: 60, bottom: 60, left: 120, right: 120 };
  const headerRow = new TableRow({
    tableHeader: true, cantSplit: true,
    children: headers.map((h, i) => new TableCell({
      children: [cellPara(h, { bold: true, color: P.table.headerText })],
      shading: { type: ShadingType.CLEAR, fill: P.table.headerBg },
      margins: m,
      width: { size: widths[i], type: WidthType.PERCENTAGE },
    })),
  });
  const dataRows = rows.map((r, ri) => new TableRow({
    cantSplit: true,
    children: r.map((c, ci) => new TableCell({
      children: [cellPara(c, { center: opts.centerCols ? opts.centerCols.includes(ci) : false })],
      shading: ri % 2 === 1 ? { type: ShadingType.CLEAR, fill: P.table.surface } : undefined,
      margins: m,
      width: { size: widths[ci], type: WidthType.PERCENTAGE },
    })),
  }));
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: P.table.accentLine },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: P.table.accentLine },
      left: NB, right: NB,
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: P.table.innerLine },
      insideVertical: NB,
    },
    rows: [headerRow, ...dataRows],
  });
}
// Flow diagram (USER -> FRONTEND -> BACKEND/API -> DATABASE -> STORAGE)
function flowTable() {
  const m = { top: 80, bottom: 80, left: 120, right: 120 };
  const layer = (name, desc) => new TableRow({
    cantSplit: true,
    children: [new TableCell({
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER, spacing: { line: 300 },
          children: [new TextRun({ text: name, bold: true, size: 24, color: P.table.headerText, font: FONT })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER, spacing: { line: 276 },
          children: [new TextRun({ text: desc, size: 20, color: P.table.headerText, font: FONT })],
        }),
      ],
      shading: { type: ShadingType.CLEAR, fill: P.primary },
      margins: m,
      width: { size: 100, type: WidthType.PERCENTAGE },
    })],
  });
  const arrow = () => new TableRow({
    cantSplit: true,
    children: [new TableCell({
      children: [new Paragraph({
        alignment: AlignmentType.CENTER, spacing: { line: 240 },
        children: [new TextRun({ text: "\u2193", size: 28, bold: true, color: P.accent, font: FONT })],
      })],
      margins: { top: 20, bottom: 20, left: 120, right: 120 },
      width: { size: 100, type: WidthType.PERCENTAGE },
    })],
  });
  return new Table({
    width: { size: 62, type: WidthType.PERCENTAGE },
    alignment: AlignmentType.CENTER,
    borders: allNoBorders,
    rows: [
      layer("USER", "Web browser on phone or laptop"),
      arrow(),
      layer("FRONTEND", "Next.js 16 + React 19 single-page app (TypeScript, Tailwind CSS, shadcn/ui)"),
      arrow(),
      layer("BACKEND / API", "Next.js API Route Handlers (TypeScript on Node.js) - about 50 endpoints under /api"),
      arrow(),
      layer("DATABASE", "SQLite - single file db/custom.db, accessed through Prisma ORM"),
      arrow(),
      layer("STORAGE", "Local disk folders: public/images (app photos) and uploads/ (user-uploaded photos)"),
    ],
  });
}

// ─── Body content ────────────────────────────────────────────────────────────
const execSummary = [
  h1("Executive Summary"),
  body("This audit answers ten questions you asked about the MediSave application: what it is built with, where it runs, how data is stored and protected, what it depends on, and how ready it is for real-world use. The entire codebase, configuration, database and file storage were inspected directly. Nothing was modified, installed, migrated or deleted during the audit, and no secret values are reproduced in this report."),
  body("MediSave is a single, self-contained application written in TypeScript. One program does three jobs: it shows the screens you see (a Next.js 16 and React 19 single-page app), it does the work behind the screens (about 50 API endpoints running on Node.js inside the same program), and it remembers everything (a SQLite database stored as one 471 KB file). Photos live in two ordinary folders on the same machine. The application currently runs inside the Z.ai development sandbox and is reachable through the platform preview URL; it is not deployed on any external cloud, and it holds no custom domain."),
  body("Three findings matter most. First, there are no external dependencies and no API keys anywhere: payments run in a built-in sandbox simulation, and email, SMS and WhatsApp messages are recorded as simulated rather than actually sent. Second, the engineering fundamentals are sound: passwords are properly hashed, sessions use secure cookies with server-side checks, and every private endpoint verifies the caller's role and ownership, which was confirmed endpoint by endpoint. Third, the gaps are typical of a prototype: there is no rate limiting on login, no automatic backups, the security flag for encrypted cookies is switched off, and the database lives and dies with this sandbox."),
  body("Overall rating: B on the four-level scale you requested. MediSave is comfortably safe as a prototype and reasonably safe for private testing with a few precautions. It is not yet suitable for real users and is not suitable for sensitive customer data until hosting, payments, messaging, backups and rate limiting are made production-grade. Chapter 11 lists the exact steps, in priority order, to close each gap."),
];

const ch1 = [
  h1("1. The Big Picture: How MediSave Works"),
  body("The simplest way to understand MediSave is to picture one program that plays three roles. When you open the site, the first role (the frontend) draws the screens in your browser. When you tap a button, the second role (the backend) performs the action, such as creating a booking or checking a password. The third role (the database) is the memory, storing every user, clinic, deal, booking and payment. All three roles are written in the same language (TypeScript) and live in the same project folder, which makes the application easy to copy and move."),
  body("Sitting in front of the program is a small piece of networking software called Caddy. It acts as the door-keeper: visitors arrive at the platform's preview address, Caddy receives them and passes every request to the application running internally on port 3000. Table 1 names the actual technology at every layer of the stack."),
  caption("Architecture of MediSave - actual technology at each layer"),
  flowTable(),
  new Paragraph({ spacing: { after: 120 }, children: [] }),
  body("Everything in this diagram runs on one machine inside the Z.ai sandbox. There is no separate frontend server, no separate backend cluster and no external database provider. That single-machine design is perfectly normal at this stage and is a large part of why the application is easy to understand, back up and relocate."),
];

const ch2 = [
  h1("2. Frontend"),
  h2("2.1 Framework and structure"),
  body("The frontend is built with Next.js 16 (version 16.1.x, App Router) and React 19, written in TypeScript. Styling uses Tailwind CSS 4 together with the shadcn/ui component library (built on Radix UI primitives), and animations use Framer Motion; the admin dashboard charts use Recharts. One detail worth knowing: although Next.js supports many server-rendered pages, MediSave actually works as a single-page application. Every screen - home, search, agency pages, checkout, customer account, partner portal and admin portal - is rendered by one Next.js route (src/app/page.tsx) using a small custom hash router, so addresses look like example.com/#/signin. This is a deliberate design that keeps navigation instant, and it behaves like the app-style interfaces you asked for."),
  h2("2.2 Where it is hosted and at what address"),
  body("The frontend is not hosted on any external provider. It runs inside this Z.ai development sandbox as a Node.js process started with the command bun run dev (which runs next dev on port 3000). The public address is the platform preview URL of the form https://preview-<bot-id>.space-z.ai, which the Z.ai platform provides automatically. Inside the sandbox, Caddy listens on port 81 and forwards all traffic to the application on port 3000, as defined in the Caddyfile at the project root. There is no custom domain, no DNS configuration and no content delivery network."),
  h2("2.3 How deployment is performed"),
  body("In the classic sense, there is currently no deployment step: the sandbox simply keeps the development server running, and the platform exposes it through the preview URL. The project does contain everything needed for a real production deployment: the command npm run build creates an optimised standalone server bundle (configured in next.config.ts with output set to standalone), and npm start runs that bundle with the Bun runtime. Those commands were not executed during this audit. In short: today the application is run, not deployed - and moving it to a proper deployment is a routine task covered in Chapter 10."),
];

const ch3 = [
  h1("3. Backend and API"),
  h2("3.1 What the backend is"),
  body("Yes, there is a genuine backend. It consists of about 50 API endpoint files under src/app/api, written as Next.js Route Handlers in TypeScript and executed by the same Node.js server process that serves the frontend. An API endpoint is simply a private doorway that the screens call to get work done - for example, POST /api/auth/signin checks a password, and POST /api/bookings creates a booking. Because the frontend and backend are one codebase and one process, there is no network separation to manage, and copying the project copies everything."),
  h2("3.2 What the endpoints cover"),
  body("The endpoints map cleanly onto the product. Table 2 groups them by area; the count column shows how many endpoint files each group contains."),
  caption("API endpoint groups and their responsibilities"),
  tbl(
    ["Area", "Endpoints (examples)", "What it does"],
    [
      ["Authentication (4)", "signup, signin, signout, me", "Create accounts, log in and out, report who is signed in"],
      ["Public (6)", "bootstrap, search, agencies, offers, city, leads", "Content for visitors not signed in: homepage data, search, agency and city pages, partner leads"],
      ["Bookings (4)", "create/list, quote, detail, cancel", "The core purchase flow: price quote, reservation, voucher and cancellation"],
      ["Payments (1)", "pay", "Completes online payment; currently a sandbox simulation with a verified adapter point for a real gateway"],
      ["Customer (2)", "profile, family", "Profile settings, profile photo, family members"],
      ["Partner - agency (10)", "overview, offers, bookings, validate, payouts, reports, reviews, profile", "Everything an agency needs: publish offers, confirm or reject bookings, redeem vouchers, track payouts"],
      ["Admin (16)", "overview, agencies, customers, bookings, offers, coupons, payouts, taxonomy, content, settings, audit and more", "Approve agencies and offers, manage coupons and content, run payouts, read the audit log"],
      ["Files (2)", "uploads, uploads/[file]", "Receive device photo uploads and serve them back"],
      ["Utility (5)", "notifications, saved, reviews, abandoned, cron", "In-app notifications, saved items, reviews, abandoned-checkout capture, scheduled automation runner"],
    ],
    [22, 34, 44]
  ),
  body("Two backend behaviours are worth highlighting. Every private endpoint re-checks who is calling before touching data (Chapter 6 explains how). And money values are stored as whole paise (1 rupee = 100 paise) to avoid rounding errors, with the platform commission, fees and payout schedules held in a settings table that admins can change."),
];

const ch4 = [
  h1("4. Database"),
  h2("4.1 Technology and connection"),
  body("The application uses SQLite, accessed through Prisma ORM version 6.11. SQLite is a full relational database, but instead of running as a separate service it lives in a single ordinary file - think of it as a very capable spreadsheet workbook that the program reads and writes directly. The exact file is /home/z/my-project/db/custom.db and it is currently 471 KB. The application finds it through one setting called DATABASE_URL in the .env file, which points to that file path; this is the only database configuration that exists. Prisma (defined in prisma/schema.prisma) translates the application's queries into safe, parameterised database operations."),
  h2("4.2 What tables exist and what is stored"),
  body("The schema defines 30 tables. Table 3 shows the ones that carry the product, with the actual row counts measured during this audit."),
  caption("Key tables and live row counts measured during the audit"),
  tbl(
    ["Table", "Rows", "What it holds"],
    [
      ["users", "24", "Accounts: name, email, phone, hashed password, role (1 admin, 15 agency users, 8 customers)"],
      ["sessions", "11", "Active login sessions (random tokens tied to a user, with expiry dates)"],
      ["customer_profiles / family_members", "8 / 2", "Customer city, age, gender, avatar, address; family members for booking for loved ones"],
      ["agencies", "15", "Clinic, lab and pharmacy listings (13 approved, 2 pending): address, hours, contacts, bank details, discount settings"],
      ["services / offers", "45 / 42", "Treatments and deals with original price, discounted price, discount percentage, pay routes"],
      ["bookings / payments / vouchers", "58 / 35 / 57", "Reservations with patient contact details, payment records, redeemable voucher codes"],
      ["reviews", "39", "Customer ratings and comments tied to completed bookings"],
      ["support_tickets / notifications", "3 / 27", "Support requests and in-app notification messages"],
      ["Coupons, payouts, audit log, message log, abandoned checkouts", "3 / 1 / 3 / 24 / 1", "Discount codes, settlement records, action history, simulated message records, checkout recovery"],
      ["Content blocks, FAQs, testimonials, city landings, settings", "4 / 8 / 3 / 3 / 1", "Editable homepage content, FAQs, testimonials, SEO landing pages, platform settings"],
    ],
    [30, 12, 58]
  ),
  h2("4.3 Persistence, export and restore"),
  body("The database is persistent in the practical sense: it is a real file on disk, so data survives restarts and stays until changed. It is temporary in the sense that matters to you: the file lives inside this sandbox, so if the environment is reset or deleted, the database goes with it. There is no managed cloud database behind it and no automatic backup."),
  body("Exporting is simple because the whole database is one file. To back it up you copy db/custom.db to a safe place (any SQLite tool can then open it, and a plain SQL text dump can also be produced with the sqlite3 command if you ever want a human-readable copy). Restoring is the reverse: stop the application, put the saved file back in place, and start it again. For a fresh start instead, the project includes prisma/seed.ts, which recreates the schema's demo content (the seed script itself warns that it deletes existing data first, so it must never be run against data you care about)."),
];

const ch5 = [
  h1("5. Authentication and Access Control"),
  h2("5.1 How accounts are created and verified"),
  body("Accounts are created by the application itself through the sign-up endpoint. A person signs up either as a customer or as an agency partner; an agency starts in draft status and only appears publicly after an admin approves it. There is no way to self-register as an admin - the sign-up code forces the role to customer or agency, and the single admin account was created by the seeding script. Passwords must be at least 8 characters, and email addresses and Indian mobile numbers are format-checked."),
  body("Passwords are never stored as plain text. Before saving, each password is transformed with bcrypt (a deliberately slow, one-way hashing function, configured with 10 rounds), and only that unreadable hash is stored in the users table. At login, the server hashes what you typed and compares it with the stored hash. This is the industry-standard approach and it is implemented correctly here."),
  h2("5.2 How sign-in sessions work"),
  body("Authentication is handled entirely by this application; there is no external login provider and no social login. When you sign in, the server creates a session record containing a random 256-bit token and a 30-day expiry, and sends the token to your browser in a cookie named ms_session marked httpOnly (JavaScript on the page cannot read it, which protects it from theft) and sameSite lax. Every request afterwards presents that cookie; the server looks up the token, checks expiry, and rejects accounts that have been suspended. The one flag not yet switched on is secure, which tells browsers to send the cookie only over encrypted HTTPS - the code comments explicitly say to enable it once the app sits behind a custom HTTPS domain."),
  h2("5.3 Roles and permissions"),
  body("Access control is role-based, with three roles stored on each user. Two layers enforce it: the screens hide what you should not see, and - more importantly - every private API endpoint independently re-checks the caller's role before doing anything. This was verified endpoint by endpoint across all roughly 50 routes: partner endpoints also confirm the caller owns the agency they touch, and the payment endpoint confirms the booking belongs to the person paying. Table 4 summarises what each role can do."),
  caption("Roles and their permissions"),
  tbl(
    ["Role", "Who", "What they can do"],
    [
      ["CUSTOMER", "Patients and buyers", "Browse and search deals, book and pay (online or at the agency), manage profile and family, save favourites, review after visits"],
      ["AGENCY", "Clinic, lab or pharmacy staff (one linked agency each)", "Manage their agency profile and display photo, create and edit offers (subject to admin moderation), confirm bookings, redeem customer vouchers by code or QR, view payouts and reports"],
      ["ADMIN", "MediSave operator (you)", "Approve or reject agencies and offers, manage customers, bookings, coupons, payouts, taxonomy, homepage content, platform settings, automations; read audit and automation logs"],
    ],
    [16, 26, 58]
  ),
  body("One caution carried over from the audit: the seeded demonstration accounts use well-known passwords (Admin@123, Customer@123 and Partner@123, documented in the seed script by design so testers can log in). These are intentional demo credentials, not leaked secrets, but they must be changed before any real person's data enters the system."),
];

const ch6 = [
  h1("6. File and Image Storage"),
  body("Files are stored on the local disk in two places, and nowhere else. No cloud storage service (such as Amazon S3) is used, and no images are stored inside the database itself - the database only stores text and the URLs that point to the files."),
  body("The first place is public/images, about 57 MB of application photography: clinic photos, doctor portraits, deal images, banners, the logo and social-share image. These ship as part of the codebase and are served to browsers as-is. The second place is uploads/, about 2.2 MB at audit time: photos that signed-in users upload from their devices (the customer profile photo and the agency display picture feature). The upload endpoint accepts only JPG, PNG or WebP images up to 5 MB, renames each file to a random identifier so nothing can be guessed or overwritten, and a companion endpoint serves them back with path-traversal protection, so a crafted file name cannot reach anything outside the uploads folder."),
  body("Clinic information - addresses, opening hours, phone numbers, bank details for payouts - is not stored as files at all; it is text inside the database tables described in Chapter 4. One table, agency documents, currently records only metadata placeholders for compliance paperwork (type, name, status); no actual certificate files are stored yet. The practical consequence of local-disk storage is covered in Chapter 8: whoever hosts the application must provide a disk that persists, or files will need to move to cloud storage."),
];

const ch7 = [
  h1("7. Secrets and External Services"),
  h2("7.1 Secrets and API keys"),
  body("The .env file contains exactly one entry: DATABASE_URL, which is the location of the database file. It is a path, not a secret, and there is nothing else in the file. The code mentions one future secret name, PAYMENT_GATEWAY_KEY_SECRET, which would be needed to verify a real payment gateway's callbacks; it is set nowhere, the code falls back to a harmless placeholder, and that entire code path stays switched off because the payment mode is SANDBOX. In short: the application currently holds no API keys and no secrets. Consistent with that, nothing sensitive is exposed to browsers - a search of the frontend code found no public environment variables of any kind, and all database access happens server-side."),
  h2("7.2 External services the application depends on"),
  body("At runtime the application depends on no external service whatsoever, which is unusual and worth stating plainly. Table 5 lists every outward touchpoint found, none of which involves an API key or a live integration."),
  caption("Every outward-facing touchpoint and its status"),
  tbl(
    ["Touchpoint", "Status", "Explanation"],
    [
      ["Payment gateway", "Simulated (SANDBOX)", "A built-in sandbox completes payments and issues vouchers; a prepared code path exists for a real provider (Razorpay or similar) with signature verification, awaiting keys"],
      ["Email / SMS / WhatsApp", "Simulated", "Notification texts are composed and recorded in a message log marked SIMULATED; no messaging provider is connected"],
      ["Google Maps links", "Plain hyperlink", "Direction buttons open maps.google.com in the user's own browser; no map API or key is used"],
      ["WhatsApp chat links", "Plain hyperlink", "Click-to-chat links (wa.me) open the user's WhatsApp; no API is called"],
      ["Google Fonts (Geist)", "Self-hosted at build", "Font files are fetched when the app is built and then served by the app itself"],
      ["AI image SDK (z-ai-web-dev-sdk)", "Development only", "Used by offline scripts in scripts/ to generate marketing photos during development; the running application never calls it"],
    ],
    [24, 20, 56]
  ),
  body("The only true external dependency is the Z.ai hosting environment itself: the machine the sandbox provides, the preview URL it exposes, and the Caddy configuration that routes traffic. Everything else would keep working unchanged on any ordinary server."),
];

const ch8 = [
  h1("8. Data Ownership and Portability"),
  h2("8.1 If you stop using Z.ai tomorrow"),
  body("Nothing about the application is trapped inside a proprietary service. MediSave is ordinary code written in a mainstream framework, plus ordinary files: one database file and two folders of images. If you left the platform, you would copy the project folder to any computer or server capable of running Node.js, and the application would behave exactly as it does here. Your user data would be unaffected - it exists only inside db/custom.db, which you would take with your copy."),
  h2("8.2 What you would download and how you would migrate"),
  body("Table 6 is the complete migration checklist; if you have these six items, you can rebuild the application elsewhere."),
  caption("Migration checklist - everything needed to run MediSave elsewhere"),
  tbl(
    ["Item", "Location", "Why it is needed"],
    [
      ["Source code", "Entire project folder (src, prisma, public, config files)", "The application itself, including the database schema definition"],
      ["Database file", "db/custom.db", "All users, agencies, offers, bookings, payments, reviews and settings"],
      ["Environment file", ".env", "The DATABASE_URL setting (a file path you would adjust to the new machine)"],
      ["Uploaded photos", "uploads/", "Customer profile photos and agency display pictures"],
      ["App photography", "public/images", "Clinic, doctor, deal and banner images used across the site"],
      ["Dependency list", "package.json and bun.lock", "Exact recipe of libraries to reinstall on the new host"],
    ],
    [22, 34, 44]
  ),
  body("The move itself follows four steps. First, install dependencies on the new host with a single command. Second, generate the Prisma client and point DATABASE_URL at your database file. Third, build the production bundle and start the standalone server (the build and start commands already exist in package.json). Fourth, put an HTTPS address in front of it - most hosts provide this automatically - and switch the session cookie's secure flag on, which is a one-word change the code already anticipates. Hosting options that fit include a small virtual private server, or managed platforms such as Railway, Render or Fly.io that support persistent disks."),
  h2("8.3 Vendor lock-in assessment"),
  body("Lock-in is minimal. The Z-specific pieces are exactly three: the preview URL (trivially replaced by any domain), the Caddyfile (a ten-line proxy config, replaced by whatever the new host provides), and the AI image SDK used only by development scripts (not by the application). No proprietary APIs, formats or services appear in the application code. The one forward-looking caveat: SQLite stores everything in one file, which is perfect at current scale; if user volume grows large, the standard path is a one-time switch to a managed database such as PostgreSQL - the Prisma schema supports this with a one-line provider change plus a data import, so even that evolution stays within open, portable technology."),
];

const ch9 = [
  h1("9. Security Review"),
  h2("9.1 What is done well"),
  body("The audit found a solid security foundation for an application at this stage. Table 7 lists the strengths, each verified in the code during the review."),
  caption("Security strengths verified during the audit"),
  tbl(
    ["Strength", "What the audit verified"],
    [
      ["Password hashing", "bcrypt with 10 rounds; only hashes stored; plain passwords never saved or logged"],
      ["Session security", "256-bit random tokens in httpOnly, sameSite cookies with 30-day expiry and cleanup of expired sessions"],
      ["Authorisation on every route", "All roughly 50 private endpoints re-check role server-side; partners scoped to their own agency; customers scoped to their own bookings"],
      ["Admin protection", "Admin role cannot be self-registered; all 16 admin endpoint groups require the admin role"],
      ["Upload safety", "Type and 5 MB size validation, random file names, path-traversal-proof serving"],
      ["Injection resistance", "All database access flows through Prisma's parameterised queries, preventing SQL injection"],
      ["No client-side secrets", "No public environment variables in frontend code; no secrets exist to leak"],
      ["Login error hygiene", "Failed logins return one generic message, so attackers cannot probe which emails exist"],
    ],
    [30, 70]
  ),
  h2("9.2 Weaknesses to address"),
  body("None of the following is unusual for a prototype, and none was fixed during the audit (per your instruction). They are listed with their plain-language impact so you can weigh them; Chapter 11 turns them into an ordered plan."),
  caption("Security weaknesses and their impact"),
  tbl(
    ["Weakness", "Why it matters"],
    [
      ["No rate limiting on sign-in", "A script could try many passwords against one account without being slowed or locked out"],
      ["Demo passwords are documented", "Admin@123, Customer@123, Partner@123 are printed in the seed script by design; fine for demos, unsafe with real data"],
      ["Session cookie secure flag off", "The cookie can travel over unencrypted connections; safe inside the sandbox, must be switched on under HTTPS"],
      ["Public automation endpoint (/api/cron)", "Anyone who finds the URL can trigger the scheduled automation runner; it is idempotent so damage is low, but it should require a secret token"],
      ["Unlimited uploads per account", "Any signed-in user can upload 5 MB files indefinitely, which could fill the disk over time"],
      ["No backups, unencrypted file database", "A lost or corrupted db/custom.db means lost data; the file also holds personal data readable by anyone who obtains it"],
      ["Build checks suppressed", "next.config.ts ignores TypeScript build errors, which hides code-quality problems during production builds"],
      ["Development server as the public server", "The sandbox serves the app in development mode rather than a compiled production build, which is slower and more verbose than production"],
    ],
    [34, 66]
  ),
  body("Two weaker-seeming items were checked and found acceptable for this stage: cross-site request protection relies on the sameSite cookie setting, which blocks the common attack forms, and error details are logged only to server-side files rather than shown to users. Direct database access from the frontend was also checked and does not exist - browsers can only reach the API layer."),
];

const ch10 = [
  h1("10. Production Readiness Rating"),
  body("Rated against the four-level scale you defined, MediSave today is B: safe for private testing. It exceeds the prototype bar comfortably, and it falls short of the real-users bar for specific, fixable reasons. Table 9 gives the verdict at each level with the deciding factors."),
  caption("Readiness verdict at each level of the requested scale"),
  tbl(
    ["Level", "Verdict", "Why"],
    [
      ["A. Safe for prototype", "Yes, comfortably", "Self-contained, no secrets to leak, sound auth, safe uploads, no external services that could break"],
      ["B. Safe for private testing", "Yes, with precautions", "Suitable for real people trying it, provided demo passwords are changed and you accept the sandbox data-lifetime risk; back up db/custom.db if the content starts to matter"],
      ["C. Suitable for real users", "Not yet", "Needs real hosting with HTTPS and production build, a managed database with backups, a real payment gateway, real messaging, and login rate limiting"],
      ["D. Suitable for sensitive customer data", "No", "Requires everything in level C plus encryption at rest, formal backup and retention policies, privacy-compliance work, and an independent security test"],
    ],
    [26, 18, 56]
  ),
  body("The five decisive facts behind the B rating: the database and uploaded files live in a sandbox that can be reset, so the current environment cannot guarantee data survival; payments and messages are simulations, so no real money or communications are at risk - but neither is the app doing its real job yet; there is no rate limiting, so public accounts would face password guessing; the secure cookie flag is off, so HTTPS deployment must precede real users; and there are no backups of any kind. Each of these has a direct, inexpensive fix listed in the next chapter."),
];

const ch11 = [
  h1("11. Recommended Next Steps"),
  body("The following plan is drawn strictly from the findings above, ordered by priority. The first five items are the minimum before inviting anyone outside your team; the rest take the application from private testing to genuinely production-ready."),
  caption("Prioritised action plan derived from audit findings"),
  tbl(
    ["Priority", "Action", "Owner and effort", "Gap it closes"],
    [
      ["1. Now", "Change the three demo account passwords (admin, customer, partner) from the seeded defaults", "You, 10 minutes", "Documented demo credentials"],
      ["2. Now", "Back up db/custom.db by copying it off the sandbox whenever data matters", "You, 10 minutes", "No backups; sandbox lifetime risk"],
      ["3. Before wider testing", "Add rate limiting (for example, 5 failed sign-ins per email per 15 minutes) to signin and signup", "Developer, about half a day", "Password guessing"],
      ["4. Before wider testing", "Protect /api/cron with a secret token and schedule it externally each hour", "Developer, 1 hour", "Public automation trigger"],
      ["5. At deployment", "Deploy with the existing production build commands behind HTTPS, switch the cookie secure flag on, and point a real domain at the app", "Developer, half a day", "Encrypted sessions; production-grade serving"],
      ["6. First revenue", "Connect a real payment gateway through the prepared adapter point, with webhook signature verification", "Developer, 2-4 days", "Simulated payments"],
      ["7. First revenue", "Connect a real email/SMS provider to replace the simulated message log", "Developer, 1-2 days", "Simulated notifications"],
      ["8. Growth", "Move uploads to cloud object storage when leaving local disks", "Developer, 1-2 days", "Portability of user files"],
      ["9. Growth", "Migrate SQLite to a managed PostgreSQL database when data or traffic grows", "Developer, 2-3 days", "Scale and managed backups"],
      ["10. Hygiene", "Re-enable TypeScript build checking and resolve outstanding errors", "Developer, 1-2 days", "Suppressed build errors"],
    ],
    [16, 38, 20, 26]
  ),
  body("Two structural points close this audit. The application's architecture - one TypeScript codebase, a mainstream framework, a file-based database and local storage - means every item above is routine work with no redesign required. And nothing needs to be redone: the codebase, its data and its images are fully portable assets that you own outright, wherever you choose to host them next."),
];

// ─── Headers / footers ───────────────────────────────────────────────────────
const docHeader = () => new Header({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: "MediSave Technical Architecture Audit", size: 18, color: "808080", font: FONT })],
  })],
});
// Footer marker colours (7F8081 = Roman section, 808080 = Arabic section) let the
// post-processor patch each PAGE field with the correct format switch.
const romanFooter = () => new Footer({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "7F8081", font: FONT })],
  })],
});
const arabicFooter = () => new Footer({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "808080", font: FONT })],
  })],
});

// ─── Cover config ────────────────────────────────────────────────────────────
const coverChildren = buildCoverR1({
  title: "MediSave Technical Architecture Audit",
  subtitle: "A plain-language review of how the application is built, hosted, secured and owned",
  englishLabel: "TECHNICAL AUDIT",
  metaLines: [
    "Application: MediSave - healthcare savings platform (Bangalore)",
    "Stack inspected: Next.js 16, React 19, TypeScript, Prisma, SQLite",
    "Prepared for: Founder / Product Owner",
    "Audit date: 21 September 2026",
    "Classification: Internal and confidential",
  ],
  footerLeft: "MediSave - Engineering Review",
  footerRight: "September 2026",
  palette: { bg: P.bg, titleColor: P.cover.titleColor, subtitleColor: P.cover.subtitleColor, metaColor: P.cover.metaColor, accent: P.accent, footerColor: P.cover.footerColor },
});

// ─── Front matter (TOC) ──────────────────────────────────────────────────────
const frontMatter = [
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 480, after: 360 },
    children: [new TextRun({ text: "Table of Contents", bold: true, size: 32, font: HFONT, color: P.primary })],
  }),
  new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-3" }),
  new Paragraph({
    spacing: { before: 200 },
    children: [new TextRun({
      text: "Note: This Table of Contents is generated via field codes. To ensure page number accuracy after editing, please right-click the TOC and select \"Update Field.\"",
      italics: true, size: 18, color: "888888", font: FONT,
    })],
  }),
];

// ─── Document ────────────────────────────────────────────────────────────────
const pgSize = { width: 11906, height: 16838 };
const pgMargin = { top: 1440, bottom: 1440, left: 1701, right: 1417 };

const doc = new Document({
  creator: "MediSave Engineering Review",
  title: "MediSave Technical Architecture Audit",
  styles: {
    default: {
      document: {
        run: { font: FONT, size: 24, color: P.body },
        paragraph: { spacing: { line: 312 } },
      },
      heading1: {
        run: { font: HFONT, size: 32, bold: true, color: P.primary },
        paragraph: { spacing: { before: 360, after: 160, line: 312 }, outlineLevel: 0 },
      },
      heading2: {
        run: { font: HFONT, size: 28, bold: true, color: P.primary },
        paragraph: { spacing: { before: 240, after: 120, line: 312 }, outlineLevel: 1 },
      },
      heading3: {
        run: { font: HFONT, size: 24, bold: true, color: P.primary },
        paragraph: { spacing: { before: 200, after: 100, line: 312 }, outlineLevel: 2 },
      },
    },
  },
  sections: [
    { // Section 1: Cover — margin 0, no header/footer, no page numbers
      properties: { page: { size: pgSize, margin: { top: 0, bottom: 0, left: 0, right: 0 } } },
      children: coverChildren,
    },
    { // Section 2: Front matter (TOC) — Roman numerals
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN } },
      },
      headers: { default: docHeader() },
      footers: { default: romanFooter() },
      children: frontMatter,
    },
    { // Section 3: Body — Arabic numerals restarting at 1
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } },
      },
      headers: { default: docHeader() },
      footers: { default: arabicFooter() },
      children: [...execSummary, ...ch1, ...ch2, ...ch3, ...ch4, ...ch5, ...ch6, ...ch7, ...ch8, ...ch9, ...ch10, ...ch11],
    },
  ],
});

const OUT = "/home/z/my-project/download/MediSave_Technical_Architecture_Audit.docx";
Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(OUT, buf);
  console.log("WROTE", OUT, buf.length, "bytes");
});
