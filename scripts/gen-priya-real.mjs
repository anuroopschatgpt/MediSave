// MediSave — one-off regen for avatar-priya.png (Priya Sharma demo-customer greeting)
// Old mapping showed avatar-female3.png (older woman in lab coat) for Priya.
// New: a DIFFERENT person — young, beautiful Indian woman, natural documentary photo.
// Same SDK + VLM REAL self-check pattern as scripts/gen-images-real.mjs (19-d).
import ZAI from 'z-ai-web-dev-sdk';
import fs from 'fs';
import path from 'path';

const OUT = '/home/z/my-project/public/images';
const FILE = 'avatar-priya.png';
const LOG = '/home/z/my-project/scripts/gen-priya-real.log';

const RAW =
  'unretouched candid photograph taken on a Canon EOS R5 with an 85mm f1.8 lens, natural available light, REAL skin with visible pores fine lines and slight blemishes, individual flyaway hair strands, natural asymmetric face, no makeup airbrush, no beauty filter, subtle sensor grain, slightly imperfect framing like a documentary photo, hyperrealistic, indistinguishable from a real photograph';

const HARD = 'no visible hands, nothing held toward the camera';

const PROMPT =
  `Headshot portrait of a beautiful young Indian woman in her early 20s, warm glowing brown skin, long dark wavy hair falling over one shoulder, bright radiant genuine smile with natural teeth, expressive dark eyes, small gold stud earrings, wearing an elegant teal kurti with a subtle gold border, plain bright soft-grey background, soft flattering morning window light from the left, generous headroom above her hair, ${RAW}, ${HARD}`;

const DOC_PREFIX = 'documentary street photography, completely natural, ';

const VLM_Q =
  'Score this photo: (1) does it look like a REAL unretouched photograph rather than AI/CGI? (2) any plastic/waxy skin, doll eyes, or painted hair? (3) does the person look like a beautiful young woman in her early 20s? Answer REAL-or-AI plus defect list.\n' +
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

let ok = false;
for (let round = 1; round <= 2 && !ok; round++) {
  const prompt = round === 1 ? PROMPT : DOC_PREFIX + PROMPT;
  log(`round ${round}: generating ${FILE}`);
  const buf = await genOnce(zai, prompt, '1024x1024', FILE);
  fs.writeFileSync(path.join(OUT, FILE), buf);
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

log(`done ok=${ok}`);
