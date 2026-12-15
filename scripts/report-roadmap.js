// Roadmap table + quick wins + conclusion content

const roadmapIntro = [
  "The table below consolidates all 39 findings into an execution view. Severity uses the scale defined in Section 2. Effort is banded as S (half a day or less), M (one to two developer-days) and L (three or more days or architecturally dependent). The launch-blocker column marks the thirteen findings that should be closed before public traffic: they either block independent use by disabled or keyboard users, break a product rule the brief committed to, or would damage trust or growth at first exposure. Findings marked Yes for SEO items 13 and 14 are conditional blockers: they become blocking when the platform supports real pathname routing, and until then items 15 and 16 deliver the achievable portion of the SEO gain.",
];

const roadmapRows = [
  ["1", "Focus indicators at 50 percent opacity or removed", "Critical", "S", "Yes", "A11y"],
  ["2", "No skip-to-content link", "Medium", "S", "No", "A11y"],
  ["3", "Checkout field errors not announced to screen readers", "High", "S", "Yes", "A11y"],
  ["4", "Search result counts not announced", "Medium", "S", "No", "A11y"],
  ["5", "Cards mix link role with nested buttons", "High", "M", "Yes", "A11y"],
  ["6", "prefers-reduced-motion not supported", "High", "S", "Yes", "A11y"],
  ["7", "Forty controls below 44 px touch minimum", "High", "S", "Yes", "Touch"],
  ["8", "Slider thumb below touch minimum", "Medium", "S", "No", "Touch"],
  ["9", "Footer and popover targets too small", "Medium", "S", "No", "Touch"],
  ["10", "hover:scale transforms on controls", "Low", "S", "No", "Touch"],
  ["11", "Sticky bar magic offset, overlap mid-scroll", "Medium", "S", "No", "Touch"],
  ["12", "Offers carousel hides scroll affordance", "Medium", "M", "No", "Touch"],
  ["13", "Hash routes unindexable (needs real paths)", "High", "L", "Yes*", "SEO"],
  ["14", "Metadata client-side only (with 13)", "Medium", "M", "Yes*", "SEO"],
  ["15", "No sitemap.xml or social share metadata", "Medium", "S", "No", "SEO"],
  ["16", "48 internal links are buttons without href", "High", "M", "Yes", "SEO"],
  ["17", "Mobile tab bar dual-active state; logo as home icon", "High", "S", "Yes", "Nav"],
  ["18", "No search pagination; API caps silently", "High", "M", "Yes", "Nav"],
  ["19", "Mislabelled or hidden sort options; no mobile city reset", "Medium", "S", "No", "Nav"],
  ["20", "Footer phone falls back to email", "Low", "S", "No", "Nav"],
  ["21", "Platform fee and tax absent before payment", "High", "M", "Yes", "Checkout"],
  ["22", "Coupon discount invisible in confirm total", "High", "M", "Yes", "Checkout"],
  ["23", "Submit-only validation; no focus management", "Medium", "S", "No", "Checkout"],
  ["24", "Policy links nested inside checkbox label", "Medium", "S", "No", "Checkout"],
  ["25", "Payment-route radio semantics incomplete", "Medium", "S", "No", "Checkout"],
  ["26", "Sandbox wording in user-facing failure copy", "Low", "S", "No", "Checkout"],
  ["27", "Information-bearing text below 12 px", "Medium", "S", "No", "Visual"],
  ["28", "Status colours hardcoded, not tokenised", "Medium", "M", "No", "Visual"],
  ["29", "Star colour inconsistent (green vs amber)", "Low", "S", "No", "Visual"],
  ["30", "Wordmark split hardcoded at character 4", "High", "S", "Yes", "Visual"],
  ["31", "No persisted design-system MASTER.md", "Medium", "S", "No", "Visual"],
  ["32", "Emoji in empty-state copy", "Low", "S", "No", "Visual"],
  ["33", "Error retry button uses solid red", "Low", "S", "No", "Visual"],
  ["34", "Unbranded dark-mode token block unused", "Low", "S", "No", "Visual"],
  ["35", "Typography pairing undocumented vs skill baseline", "Low", "S", "No", "Visual"],
  ["36", "Chart series share one hue; raw hex; 11 px ticks", "Medium", "S", "No", "Charts"],
  ["37", "No text or table fallback for overview chart", "Medium", "S", "No", "Charts"],
  ["38", "Partner KPI labels truncate without recovery", "Medium", "S", "No", "Charts"],
  ["39", "Split bar amber outside brand ramp", "Low", "S", "No", "Charts"],
];

const tableCaption = "Table 1: Consolidated remediation roadmap (39 findings; Yes* = blocking once real pathname routes ship)";

const quickWinsIntro = [
  "Ten findings combine high impact with a single-sitting effort, and together they remove most of the audit's critical mass. They are listed here in recommended execution order, cheapest dependencies first.",
];

const quickWins = [
  "Finding 1: raise focus ring opacity to full on the button base and global outline, and give the header search wrapper a focus-within ring.",
  "Finding 6: add MotionConfig with reducedMotion=user at the app root plus a global reduced-motion media query.",
  "Finding 17: fix the MobileTabBar active conditions and swap the Home tab to the House icon.",
  "Finding 30: move the wordmark split into BRAND config so the rebrand promise holds.",
  "Finding 7: bump the forty min-h-9 chips and triggers to min-h-11.",
  "Finding 20 and 26: correct the footer phone fallback and gate the sandbox wording behind gateway mode.",
  "Finding 3: introduce a shared FieldError component with role=alert and aria-describedby, and wire it into checkout and auth.",
  "Finding 2: add the skip-to-content anchor in layout.tsx.",
  "Finding 15: generate sitemap.xml from agencies and cities and add openGraph metadata with the brand card.",
  "Finding 33 and 36: restyle the error retry action to the outline variant and recolor the admin chart series from the chart token ramp with axis captions.",
];

const sequencing = [
  "Sprint one should close all thirteen launch blockers that are achievable today (items marked Yes, excluding the two conditional SEO items), which is roughly nine to eleven developer-days including test passes: the accessibility set (1, 3, 5, 6, 7), the checkout trust set (21, 22), navigation correctness (16, 17, 18), and the brand fix (30). Findings 5 and 16 are naturally the same refactor: converting cards and footer links to real anchors solves the ARIA nesting and the crawlability problem at once.",
  "Sprint two should carry the polish set: the remaining Medium items (2, 4, 8, 9, 11, 12, 19, 23, 24, 25, 27, 28, 31, 36, 37, 38) and the Low items as hygiene during adjacent work. The two conditional SEO items (13, 14) should be scheduled as the first milestone after pathname routing becomes available, since findings 15 and 16 will already have banked the partial gains. After each new page or significant component from here on, the skill's pre-delivery checklist (focus, contrast, touch, states, reduced motion) should be run deliberately, and the persisted MASTER.md from Finding 31 should be the first thing a future contributor reads.",
];

const conclusion = [
  "Judged against the ui-ux-pro-max baseline, MediSave is a strong build that focused its effort exactly where the skill says it should: complete state coverage, token-driven visual consistency, compliance copy, touch discipline on primary actions, and a marketplace structure that matches the recommended pattern. The QA record shows the golden paths work end to end for all three roles, and nothing in this audit contradicts that functional verdict.",
  "The 39 findings, however, show the difference between a build that demos well and one that holds up under real audiences. The accessibility gaps (focus visibility, announced errors, reduced motion) affect users the skill's Priority 1 and 2 categories exist to protect, and they are all cheap to fix. The checkout trust gaps (fee and tax visibility, coupon totals) sit on the revenue path. The SEO findings are structural but scheduled, not fatal: the codebase's centralised route registry and JSON-LD components make the future migration to real paths mechanical rather than a rewrite.",
  "With sprint one closing the thirteen launch blockers, MediSave would pass the skill's pre-delivery checklist in full, meet the brief's accessibility and trust commitments, and enter public traffic with a clean, defensible UX baseline. The recommended habit going forward is the skill's own loop: persist the design system, read it before building each new page, and run the pre-delivery checklist before merging, so the debt catalogued here does not quietly re-accumulate.",
];

module.exports = { roadmapIntro, roadmapRows, tableCaption, quickWinsIntro, quickWins, sequencing, conclusion };
