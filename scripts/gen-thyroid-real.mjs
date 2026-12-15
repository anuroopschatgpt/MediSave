// MediSave — one-off realism regen for prod-thyroid.png (task endo-male-photo follow-up)
// Old image (anatomical mannequin with giant textured gland) read as AI/creepy.
// New concept: documentary still-life of a Thyroid Profile lab test — sample tubes,
// requisition form, benchtop analyzer. No people, no hands (lowest AI-tell risk).
// Same SDK + VLM REAL self-check pattern as scripts/gen-images-real.mjs (task 19-d).
import ZAI from 'z-ai-web-dev-sdk';
import fs from 'fs';
import path from 'path';
const OUT = '/home/z/my-project/public/images';
const FILE = 'prod-thyroid.png';
const LOG = '/home/z/my-project/scripts/gen-thyroid-real.log';

const RAW =
  'unretouched candid photograph taken on a Canon EOS R5 with a 50mm lens, natural available light, subtle sensor grain, slightly imperfect framing like a documentary photo, hyperrealistic, indistinguishable from a real photograph';

const PROMPT =
  `Candid documentary photo inside a small Indian pathology lab: three plastic blood collection tubes with plain blue and yellow caps standing in a simple white rack on a laminate counter, an empty grey wall softly out of focus behind, cool fluorescent tube light with weak morning window light, no paper, no labels, no text anywhere in the scene, no machines, ${RAW}, no people, no hands`;

const DOC_PREFIX = 'documentary street photography, completely natural, ';

const VLM_Q =
  'Score this photo: (1) does it look like a REAL unretouched photograph rather than AI/CGI? (2) any plastic/waxy textures, painted look, or render-like perfection? (3) any garbled text or warped objects? Answer REAL-or-AI plus defect list.\n' +
  'Begin your reply with exactly "VERDICT: REAL" or "VERDICT: AI", then list defects (write "none" if no defects). Do NOT write code.';

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  fs.appendFileSync(LOG, line + '\n');
  console.log(line);
}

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

async function vlmCheck(zai, label) {
  const b64 = fs.readFileSync(path.join(OUT, FILE)).toString('base64');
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

function verdictOf(text) {
  const m = String(text || '').match(/VERDICT:\s*(REAL|AI)/i);
  return m ? m[1].toUpperCase() : 'UNKNOWN';
}

const zai = await ZAI.create();

// backup the old image once
const dst = path.join(OUT, FILE);
if (fs.existsSync(dst) && !fs.existsSync(dst + '.bak')) {
  fs.copyFileSync(dst, dst + '.bak');
  log(`backed up old ${FILE} -> ${FILE}.bak`);
}

let ok = false;
for (let round = 1; round <= 2 && !ok; round++) {
  const prompt = round === 1 ? PROMPT : DOC_PREFIX + PROMPT;
  log(`round ${round}: generating ${FILE} (${PROMPT.length} chars)`);
  const buf = await genOnce(zai, prompt, '1024x1024', FILE);
  fs.writeFileSync(dst, buf);
  log(`round ${round}: written ${buf.length} bytes, running VLM self-check`);
  const review = await vlmCheck(zai, FILE);
  log(`round ${round}: VLM said: ${String(review).slice(0, 400).replace(/\n+/g, ' | ')}`);
  if (verdictOf(review) === 'REAL') {
    ok = true;
    log(`round ${round}: VERDICT REAL — accepted`);
  } else {
    log(`round ${round}: verdict ${verdictOf(review)} — retrying with documentary prefix`);
  }
}

if (!ok) {
  log('BOTH rounds failed the VLM REAL check — keeping the better round-2 output for human review');
}
log(`done ok=${ok}`);
