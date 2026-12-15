// MediSave UI/UX Improvement Report — docx generator
// Skill compliance: cover recipe R1 (design-system.md), calcTitleLayout + calcCoverSpacing,
// 3-section numbering (cover / TOC / body Arabic from 1), TableOfContents + refresh hint + PageBreak,
// percentage-width tables with tableHeader/cantSplit/margins, 1.3x line spacing, no fake TOC.

const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  PageBreak, Header, Footer, PageNumber, NumberFormat, SectionType,
  AlignmentType, HeadingLevel, WidthType, BorderStyle, ShadingType,
  TableLayoutType, LevelFormat, TableOfContents,
} = require("docx");
const fs = require("fs");
const path = require("path");

const C = require("./report-content.js");
const R = require("./report-roadmap.js");

// ── Palette (medical / clinical teal, matches the audited product brand) ─────
const P = {
  primary: "12333F",   // deep teal-navy — headings
  body: "1A2B33",      // near-black body
  secondary: "5B6B7D", // captions
  accent: "0D8A94",    // MediSave teal — lines, table headers
  surface: "EEF6F7",   // table header fill
};
const COVER = {
  bg: "0E3540", titleColor: "FFFFFF", subtitleColor: "C9E4E8",
  metaColor: "BFDDE2", accent: "3EC1CF", footerColor: "8FB9C1",
};

const FONT = { ascii: "Times New Roman", eastAsia: "SimSun" };
const HFONT = { ascii: "Times New Roman", eastAsia: "SimHei" };

const allNoBorders = {
  top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE },
  left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE },
  insideHorizontal: { style: BorderStyle.NONE }, insideVertical: { style: BorderStyle.NONE },
};
const noBorders = {
  top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE },
  left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE },
};

// ── Cover helpers (verbatim per design-system.md) ────────────────────────────
function splitTitleLines(title, charsPerLine) {
  if (title.length <= charsPerLine) return [title];
  const breakAfter = new Set([...",.;:!?", ..."-_/", " ", "\t"]);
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
  // English chars are ~half CJK width; use pt*11 per char for Latin-dominant titles
  const charWidth = (pt) => pt * 11;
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
    fixedHeight = 800, pageHeight = 16838, marginTop = 0, marginBottom = 0,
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

// ── Recipe R1: Pure Paragraph Cover (Left-Aligned) ───────────────────────────
function buildCoverR1(config) {
  const CP = config.palette;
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
  const accentLeft = { style: BorderStyle.SINGLE, size: 8, color: CP.accent, space: 12 };
  const children = [];

  children.push(new Paragraph({ spacing: { before: spacing.topSpacing } }));

  if (config.englishLabel) {
    children.push(new Paragraph({
      indent: { left: padL, right: padR }, spacing: { after: 500 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: CP.accent, space: 8 } },
      children: [new TextRun({
        text: config.englishLabel.split("").join("  "),
        size: 18, color: CP.accent, font: { ascii: "Arial", eastAsia: "SimHei" },
      })],
    }));
  }

  for (let i = 0; i < titleLines.length; i++) {
    children.push(new Paragraph({
      indent: { left: padL },
      spacing: { after: i < titleLines.length - 1 ? 100 : 300, line: Math.ceil(titlePt * 23), lineRule: "atLeast" },
      children: [new TextRun({
        text: titleLines[i], size: titleSize, bold: true,
        color: CP.titleColor, font: { ascii: "Arial", eastAsia: "SimHei" },
      })],
    }));
  }

  if (config.subtitle) {
    children.push(new Paragraph({
      indent: { left: padL, right: padR }, spacing: { after: 800 },
      children: [new TextRun({ text: config.subtitle, size: 24, color: CP.subtitleColor, font: { ascii: "Arial", eastAsia: "Microsoft YaHei" } })],
    }));
  }

  for (const line of (config.metaLines || [])) {
    children.push(new Paragraph({
      indent: { left: padL + 200, right: padR }, spacing: { after: 80 },
      border: { left: accentLeft },
      children: [new TextRun({ text: line, size: 22, color: CP.metaColor, font: { ascii: "Arial", eastAsia: "Microsoft YaHei" } })],
    }));
  }

  children.push(new Paragraph({ spacing: { before: spacing.bottomSpacing } }));

  children.push(new Paragraph({
    indent: { left: padL, right: padR },
    border: { top: { style: BorderStyle.SINGLE, size: 2, color: CP.accent, space: 8 } },
    spacing: { before: 200 },
    children: [
      new TextRun({ text: config.footerLeft || "", size: 16, color: CP.footerColor, font: { ascii: "Arial" } }),
      new TextRun({ text: "                                        " }),
      new TextRun({ text: config.footerRight || "", size: 16, color: CP.footerColor, font: { ascii: "Arial" } }),
    ],
  }));

  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: "exact" },
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: CP.bg },
        borders: noBorders,
        children,
      })],
    })],
  })];
}

// ── Body builders ────────────────────────────────────────────────────────────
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
    spacing: { before: 260, after: 120, line: 312 },
    children: [new TextRun({ text, bold: true, size: 27, color: P.primary, font: HFONT })],
  });
}
function h3(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_3,
    spacing: { before: 220, after: 100, line: 312 },
    children: [new TextRun({ text, bold: true, size: 24, color: P.primary, font: HFONT })],
  });
}
function body(text, opts = {}) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { after: 140, line: 312 },
    children: [new TextRun({ text, size: 24, color: P.body, font: FONT, ...opts })],
  });
}
function labeledParas(pairs) {
  // pairs: [[label, text], ...] — bold lead-in label + body text
  return pairs.map(([label, text]) => new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { after: 120, line: 312 },
    children: [
      new TextRun({ text: label + " ", bold: true, size: 24, color: P.primary, font: FONT }),
      new TextRun({ text, size: 24, color: P.body, font: FONT }),
    ],
  }));
}

function strengthsBlocks(items) {
  return items.map((it) => new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { after: 140, line: 312 },
    children: [
      new TextRun({ text: it.title + " ", bold: true, size: 24, color: P.primary, font: FONT }),
      new TextRun({ text: it.body, size: 24, color: P.body, font: FONT }),
    ],
  }));
}

function roadmapTable(rows) {
  const headerCells = ["ID", "Finding", "Severity", "Effort", "Blocker", "Area"];
  const widths = [6, 49, 12, 10, 11, 12];
  const cellMargins = { top: 50, bottom: 50, left: 100, right: 100 };
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: P.accent },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: P.accent },
      left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: "C9D6DB" },
      insideVertical: { style: BorderStyle.NONE },
    },
    rows: [
      new TableRow({
        tableHeader: true, cantSplit: true,
        children: headerCells.map((t, i) => new TableCell({
          children: [new Paragraph({
            alignment: i === 1 ? AlignmentType.LEFT : AlignmentType.CENTER,
            spacing: { line: 276 },
            children: [new TextRun({ text: t, bold: true, size: 20, color: P.primary, font: FONT })],
          })],
          shading: { type: ShadingType.CLEAR, fill: P.surface },
          margins: cellMargins,
          width: { size: widths[i], type: WidthType.PERCENTAGE },
        })),
      }),
      ...rows.map((r, idx) => new TableRow({
        cantSplit: true,
        children: r.map((val, i) => new TableCell({
          children: [new Paragraph({
            alignment: i === 1 ? AlignmentType.LEFT : AlignmentType.CENTER,
            spacing: { line: 276 },
            children: [new TextRun({
              text: val,
              size: 20,
              bold: i === 0,
              color: val === "Critical" || val === "High" ? "8A2E2E" : (i === 0 ? P.primary : P.body),
              font: FONT,
            })],
          })],
          margins: cellMargins,
          width: { size: widths[i], type: WidthType.PERCENTAGE },
          shading: idx % 2 === 1 ? { type: ShadingType.CLEAR, fill: "F7FAFB" } : undefined,
        })),
      })),
    ],
  });
}

// ── Assemble body children ───────────────────────────────────────────────────
const bodyChildren = [];

// 1. Executive Summary
bodyChildren.push(h1("1. Executive Summary"));
C.execSummary.forEach((t) => bodyChildren.push(body(t)));

// 2. Scope & method
bodyChildren.push(h1("2. Review Scope, Method and Skill Baseline"));
C.method.paras.forEach((t) => bodyChildren.push(body(t)));

// 3. Strengths
bodyChildren.push(h1("3. What the Build Already Gets Right"));
C.strengths.intro.forEach((t) => bodyChildren.push(body(t)));
strengthsBlocks(C.strengths.items).forEach((p) => bodyChildren.push(p));

// 4-9. Priority sections
C.priorities.forEach((sec) => {
  bodyChildren.push(h1(sec.num + ". " + sec.title));
  sec.intro.forEach((t) => bodyChildren.push(body(t)));
  sec.findings.forEach((f) => {
    bodyChildren.push(h2("Finding " + f.id + " (" + f.sev + "): " + f.title));
    labeledParas([
      ["Observed.", f.evidence],
      ["Skill rule.", f.rule],
      ["Fix.", f.fix],
    ]).forEach((p) => bodyChildren.push(p));
  });
});

// 10. Roadmap
bodyChildren.push(h1("10. Prioritised Roadmap and Quick Wins"));
R.roadmapIntro.forEach((t) => bodyChildren.push(body(t)));
bodyChildren.push(new Paragraph({
  keepNext: true,
  spacing: { before: 120, after: 80, line: 312 },
  children: [new TextRun({ text: R.tableCaption, bold: true, size: 21, color: P.secondary, font: FONT })],
}));
bodyChildren.push(roadmapTable(R.roadmapRows));
bodyChildren.push(new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: "", size: 2 })] }));
bodyChildren.push(h2("10.1 Ten Fastest High-Impact Fixes"));
R.quickWinsIntro.forEach((t) => bodyChildren.push(body(t)));
R.quickWins.forEach((t) => {
  bodyChildren.push(new Paragraph({
    numbering: { reference: "quick-wins", level: 0 },
    spacing: { after: 80, line: 312 },
    children: [new TextRun({ text: t, size: 24, color: P.body, font: FONT })],
  }));
});
bodyChildren.push(h2("10.2 Suggested Sequencing"));
R.sequencing.forEach((t) => bodyChildren.push(body(t)));

// 11. Conclusion
bodyChildren.push(h1("11. Conclusion"));
R.conclusion.forEach((t) => bodyChildren.push(body(t)));

// ── Page furniture ───────────────────────────────────────────────────────────
const pageFooter = () => new Footer({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "808080", font: FONT })],
  })],
});
const pageHeader = () => new Header({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    border: { bottom: { style: BorderStyle.SINGLE, size: 2, color: "C9D6DB", space: 4 } },
    spacing: { after: 60 },
    children: [new TextRun({ text: C.meta.headerText, size: 18, color: "808080", font: FONT })],
  })],
});

// ── Document ────────────────────────────────────────────────────────────────
const doc = new Document({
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
        run: { font: HFONT, size: 27, bold: true, color: P.primary },
        paragraph: { spacing: { before: 260, after: 120, line: 312 }, outlineLevel: 1 },
      },
      heading3: {
        run: { font: HFONT, size: 24, bold: true, color: P.primary },
        paragraph: { spacing: { before: 220, after: 100, line: 312 }, outlineLevel: 2 },
      },
    },
  },
  numbering: {
    config: [{
      reference: "quick-wins",
      levels: [{
        level: 0, format: LevelFormat.DECIMAL, text: "%1.",
        alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 640, hanging: 360 } } },
      }],
    }],
  },
  sections: [
    // Section 1: Cover — margin 0, no page numbers, no header/footer
    {
      properties: {
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 0, bottom: 0, left: 0, right: 0 },
        },
      },
      children: buildCoverR1({
        title: C.meta.title,
        subtitle: C.meta.subtitle,
        englishLabel: C.meta.englishLabel,
        metaLines: C.meta.metaLines,
        footerLeft: C.meta.footerLeft,
        footerRight: C.meta.footerRight,
        palette: COVER,
      }),
    },
    // Section 2: TOC — own section, no footer (report.md: TOC page numbers optional)
    {
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1440, bottom: 1440, left: 1701, right: 1417 },
        },
      },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 480, after: 360 },
          children: [new TextRun({ text: "Table of Contents", bold: true, size: 32, color: P.primary, font: HFONT })],
        }),
        new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-3" }),
        new Paragraph({
          spacing: { before: 200 },
          children: [new TextRun({
            text: "Note: This Table of Contents is generated via field codes. To ensure page number accuracy after editing, please right-click the TOC and select \"Update Field.\"",
            italics: true, size: 18, color: "888888", font: FONT,
          })],
        }),
        new Paragraph({ children: [new PageBreak()] }),
      ],
    },
    // Section 3: Body — Arabic page numbers starting from 1
    {
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1440, bottom: 1440, left: 1701, right: 1417 },
          pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL },
        },
      },
      headers: { default: pageHeader() },
      footers: { default: pageFooter() },
      children: bodyChildren,
    },
  ],
});

const OUT = "/home/z/my-project/download/MediSave_UIUX_Improvement_Report.docx";
Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(OUT, buf);
  console.log("WROTE", OUT, buf.length, "bytes");
});
