// MediSave — realism regeneration round (task 19-d)
// Goal: kill the remaining AI tells (waxy/plastic skin, glassy doll eyes, hand/finger
// anomalies, painted hair, rigid stethoscope tubing) with a documentary-photo style
// suffix (RAW) + HARD rules (no visible hands, no crossed arms, minimal props),
// then SELF-CHECK each output with the z-ai vision model and regenerate once with a
// "documentary street photography, completely natural" prefix if judged AI-looking.
// Max 2 rounds per image. Everything logged to scripts/gen-images-real.log.
//
// ZAI usage identical to scripts/gen-images-fix2.mjs; VLM usage identical to
// /home/z/vlm2/run-vlm.mjs (chat.completions.createVision with image base64 data URL).
//
// Usage:
//   node scripts/gen-images-real.mjs                 → all 5 images
//   node scripts/gen-images-real.mjs splash-woman.png [more…]
//                                                    → resume only those files
import ZAI from 'z-ai-web-dev-sdk';
import fs from 'fs';
import path from 'path';

const OUT = '/home/z/my-project/public/images';
const LOG = '/home/z/my-project/scripts/gen-images-real.log';

// REVISED realism formula (style suffix for people)
const RAW =
  'unretouched candid photograph taken on a Canon EOS R5 with an 85mm f1.8 lens, natural available light, REAL skin with visible pores fine lines and slight blemishes, individual flyaway hair strands, natural asymmetric face, no makeup airbrush, no beauty filter, subtle sensor grain, slightly imperfect framing like a documentary photo, hyperrealistic, indistinguishable from a real photograph';

// HARD RULES appended to every prompt: hands out of frame or tiny, no crossed arms,
// props minimal (family shot qualifies as "tiny in frame" — seen from behind at distance)
const HARD =
  'no visible hands close-up, hands hidden or only tiny far in the frame, no crossed arms, minimal props, nothing held up toward the camera';

// Round-2 rescue prefix (per spec)
const DOC_PREFIX = 'documentary street photography, completely natural, ';

const JOBS = [
  {
    f: 'splash-woman.png', s: '768x1344',
    p: 'Young Indian woman with warm brown skin and long dark wavy hair seen from a three-quarter back angle, face turned up in profile toward warm golden sunset light, eyes closed, blissful natural smile, white cotton t-shirt, green Bangalore park with golden bokeh behind, wind in her hair',
  },
  {
    f: 'onboard-provider.png', s: '864x1152',
    p: 'Candid unposed snapshot of a handsome Indian male doctor in his mid 30s, warm brown skin with visible pores and faint acne marks on the cheeks, slightly oily forehead sheen, messy short black hair with stray strands, uneven stubble patches, crooked warm half-smile with slightly crooked teeth, white medical coat with a few wrinkles and one pocket slightly loose over a teal shirt, stethoscope hanging asymmetrically, standing in a narrow clinic corridor with harsh tube-light overhead mixed with weak window daylight, flat unflattering lighting like a quick photo an assistant took between patients, slightly tilted framing',
  },
  {
    f: 'onboard-patient.png', s: '864x1152',
    p: 'Beautiful Indian woman in her late 20s with warm brown skin, long dark wavy hair falling over her shoulders, graceful natural smile with natural teeth, small gold earrings, wearing an elegant printed kurti with a soft dupatta draped over one forearm, both arms relaxed downward with hands completely out of frame, waist-up portrait, standing in a bright clinic waiting lounge with soft mint-green walls and blurred notice board behind her, empty hands, uncluttered composition',
  },
  {
    f: 'doc-aanya.png', s: '1344x768',
    p: 'Friendly Indian female doctor in her early 30s with warm brown skin, dark hair neatly tied back, natural warm smile, wearing a white medical coat over a teal blouse with a stethoscope, standing in a bright modern diabetes clinic reception with soft green plants blurred behind her, positioned slightly right of centre with generous empty headroom above her hair, wide landscape composition',
  },
  {
    f: 'footer-family.png', s: '1344x768',
    // NOTE (19-d): the original wording "holding their parents hands at their sides"
    // put hands close enough for the VLM to judge finger anatomy — rounds 1+2 both
    // failed with "fused/missing fingers" (see log). HARD RULE "hands must NOT be
    // visible" overrides: hands hidden from view, faces turned away, seen only from behind.
    p: 'Indian family of four walking away from camera along a sunlit park path, seen only from behind at a distance so hands and faces are completely hidden from view, father in light shirt, mother in a long kurta, two young children walking between them, all hands hidden from view at their sides, long warm evening shadows on the grass, generous sky above their heads',
  },
  {
    f: 'avatar-female2.png', s: '1024x1024',
    p: 'Tight headshot of an Indian woman in her mid 30s with warm brown skin, shoulder-length dark hair with flyaway strands, subtle genuine smile, small nose stud, mustard yellow blouse, plain light-grey background, natural window light from the left with soft shadow on the right side of her face, generous headroom above her hair',
  },
];

// Self-check prompt (spec) + a strict output format line so the verdict is parseable
const VLM_Q =
  'Score this photo: (1) does it look like a REAL unretouched photograph rather than AI/CGI? (2) are hands (if visible) anatomically perfect? (3) any plastic/waxy skin, doll eyes, or painted hair? Answer REAL-or-AI plus defect list.\n' +
  'Begin your reply with exactly "VERDICT: REAL" or "VERDICT: AI", then list defects (write "none" if no defects). Do NOT write code.';

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  fs.appendFileSync(LOG, line + '\n');
  console.log(line);
}

// ---------- generation ----------
async function genOnce(zai, prompt, size, label) {
  for (let a = 1; a <= 3; a++) {
    try {
      const r = await zai.images.generations.create({ prompt, size });
      const b64 = r?.data?.[0]?.base64;
      if (!b64) throw new Error('empty base64');
      return Buffer.from(b64, 'base64');
    } catch (e) {
      log(`  [${label}] gen attempt ${a} error: ${e.message}`);
      if (a === 3) throw e;
      await new Promise((res) => setTimeout(res, 1500 * a));
    }
  }
}

// ---------- VLM self-check ----------
async function vlmCheck(zai, file, label) {
  const b64 = fs.readFileSync(path.join(OUT, file)).toString('base64');
  const dataUrl = `data:image/png;base64,${b64}`;
  for (let a = 1; a <= 3; a++) {
    try {
      const r = await zai.chat.completions.createVision({
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: VLM_Q },
              { type: 'image_url', image_url: { url: dataUrl } },
            ],
          },
        ],
      });
      return r?.choices?.[0]?.message?.content ?? '';
    } catch (e) {
      log(`  [${label}] vlm attempt ${a} error: ${e.message}`);
      if (a === 3) throw e;
      await new Promise((res) => setTimeout(res, 1500 * a));
    }
  }
}

// ---------- verdict parsing ----------
const NEG = /\b(no|not|none|without|lacks?|absent|free|hardly|cannot|can't|cannot see|isn't|aren't|zero|no visible|unlike)\b/i;
const DEFECT_KW = [
  'wax', 'plastic', 'doll', 'painted', 'airbrush', 'uncanny', 'cgi', 'render', 'artifact',
  'deform', 'warped', 'extra finger', 'six finger', 'too many finger', 'malformed',
  'mutated', 'garbled', 'unnatural', 'artificial', 'cartoon', 'illustration', 'anomal',
  'glitch', 'synthetic', 'smudged', 'stiff', 'fake',
];

function parseVerdict(text) {
  const t = String(text || '');
  const m = t.match(/VERDICT:\s*(REAL|AI)/i);
  let verdict = m ? m[1].toUpperCase() : null;
  if (!verdict) {
    // fallback: first standalone token wins
    const mr = /\bREAL\b/.exec(t);
    const ma = /\bAI\b/.exec(t);
    if (mr && (!ma || mr.index < ma.index)) verdict = 'REAL';
    else if (ma) verdict = 'AI';
    else verdict = 'UNKNOWN';
  }
  const body = t.replace(/VERDICT:[^\n]*/i, '');
  const sentences = body.split(/[.!?\n]+/).map((s) => s.trim()).filter(Boolean);
  const defects = [];
  const push = (s) => { if (!defects.includes(s)) defects.push(s); };
  for (const s of sentences) {
    const low = s.toLowerCase();
    for (const kw of DEFECT_KW) {
      let idx = low.indexOf(kw);
      let flagged = false;
      while (idx !== -1) {
        const window = low.slice(Math.max(0, idx - 45), idx);
        if (!NEG.test(window)) { flagged = true; break; }
        idx = low.indexOf(kw, idx + kw.length);
      }
      if (flagged) { push(s); break; }
    }
  }
  // hand/finger anatomy failures (Q2)
  const handBad =
    /(hands?|fingers?)[^.!?\n]*\b(not|incorrect|wrong|odd|strange|weird|deform\w*|malform\w*|extra|fused|missing|too many|blurry|garbled|imperfect)\b/i.test(body) ||
    /\b(extra|fused|missing|too many|six|deform\w*|malform\w*)\b[^.!?\n]*\b(fingers?|hands?)\b/i.test(body);
  if (handBad) push('(hand/finger anatomy flagged)');
  return { verdict, defects, raw: t };
}

// ---------- main ----------
async function main() {
  const args = process.argv.slice(2);
  const only = args.length ? args : null;
  const runId = new Date().toISOString();
  log(`===== RUN ${runId} files=${only ? only.join(',') : 'ALL'} =====`);
  const zai = await ZAI.create();
  const summary = [];
  let hardFail = 0;

  for (const job of JOBS) {
    if (only && !only.includes(job.f)) continue;
    const out = path.join(OUT, job.f);
    let round = 0;
    let result = null;
    while (round < 2) {
      round++;
      const prefix = round === 1 ? '' : DOC_PREFIX;
      const prompt = `${prefix}${job.p}, ${HARD}, ${RAW}`;
      log(`--- ${job.f} ROUND ${round} (${job.s})${prefix ? ' [documentary prefix]' : ''}`);
      try {
        const buf = await genOnce(zai, prompt, job.s, `${job.f}#r${round}`);
        fs.writeFileSync(out, buf);
        const kb = (fs.statSync(out).size / 1024).toFixed(0);
        log(`  written ${out} ${kb} KB`);
        const vraw = await vlmCheck(zai, job.f, `${job.f}#r${round}`);
        const v = parseVerdict(vraw);
        log(`  VLM verdict=${v.verdict} defects=${v.defects.length ? v.defects.join(' | ') : 'none'}`);
        log(`  VLM full: ${vraw.replace(/\s+/g, ' ').trim().slice(0, 500)}`);
        result = { f: job.f, rounds: round, verdict: v.verdict, defects: v.defects, kb };
        const pass = v.verdict === 'REAL' && v.defects.length === 0;
        if (pass) { log(`  PASS after ${round} round(s)`); break; }
        if (round === 1) log(`  -> NOT PASS, regenerating once more with documentary prefix`);
        else log(`  -> max rounds (2) reached, keeping round-2 output`);
      } catch (e) {
        log(`  FATAL for ${job.f} round ${round}: ${e.message}`);
        result = { f: job.f, rounds: round, verdict: 'ERROR', defects: [e.message], kb: null };
        hardFail++;
        break;
      }
    }
    summary.push(result);
  }

  log('===== SUMMARY =====');
  for (const s of summary) {
    log(`${s.f} | rounds=${s.rounds} | verdict=${s.verdict} | defects=${s.defects.join(' ; ') || 'none'} | size=${s.kb ? s.kb + ' KB' : 'n/a'}`);
  }
  log(`===== END RUN (hardFail=${hardFail}) =====`);
  if (hardFail > 0) process.exit(1);
}

main().catch((e) => { log(`FATAL ${e.message}`); console.error('FATAL', e); process.exit(1); });
