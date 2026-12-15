// MediSave storyboard image set — regenerated to match upload/Medisave.png exactly.
// Cool white-mint-green palette, Indian subjects, premium health-tech photography.
import ZAI from 'z-ai-web-dev-sdk';
import fs from 'fs';
import path from 'path';

const OUT = '/home/z/my-project/public/images';
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });

const STYLE = 'ultra high quality, 8k uhd, sharp focus, professional commercial photography, photorealistic, soft natural lighting, cool white and mint green color palette, clean premium health-tech brand aesthetic';

const JOBS = [
  // ── Onboarding (screens 1-6) ────────────────────────────────────────────────
  { f: 'splash-woman.png', s: '768x1344', p: 'Serene beautiful young Indian woman with eyes closed and face tilted up peacefully basking in warm golden sunlight, dark hair flowing, hands relaxed over shoulders, tranquil expression, lush green garden bokeh background, dreamy backlit sun flare, spa wellness photography' },
  { f: 'welcome-family.png', s: '1344x768', p: 'Happy Indian family of four standing together against a bright airy white studio background, young father in sage green t-shirt, mother in light cream kurta, small son and small daughter smiling joyfully, healthcare advertisement style, bright even lighting' },
  { f: 'onboard-patient.png', s: '864x1152', p: 'Friendly young female Indian doctor in her late 20s wearing white medical coat with stethoscope, warm gentle smile, standing in bright modern clinic with soft white and mint green wall, half body portrait' },
  { f: 'onboard-provider.png', s: '864x1152', p: 'Confident male Indian doctor in his 30s wearing white medical coat with stethoscope, arms crossed, friendly assured smile, bright modern clinic with soft white and mint green wall, half body portrait' },
  { f: 'avatar-aaranya.png', s: '1024x1024', p: 'Headshot portrait of a cheerful young Indian woman in her early 20s, long dark hair, warm genuine smile, wearing a teal top, soft mint green studio background, clean beauty lighting' },
  { f: 'avatar-rahul.png', s: '1024x1024', p: 'Headshot portrait of a smiling young Indian man in his mid 20s, short dark hair, light beard, wearing a casual blue shirt, soft mint green studio background, clean lighting' },

  // ── Providers (screens 8, 10, 16) ───────────────────────────────────────────
  { f: 'doc-aanya.png', s: '768x1344', p: 'Beautiful female Indian doctor in her early 30s, hair in a low bun, white medical coat over teal scrubs, stethoscope around neck, confident warm smile, modern bright specialist clinic interior with green plants softly blurred behind' },
  { f: 'doc-mehta.png', s: '1024x1024', p: 'Distinguished senior Indian male doctor in his 50s with greying hair and rimless glasses, white medical coat, stethoscope, kind confident smile, bright endocrinology clinic background softly blurred' },
  { f: 'clinic-apollo.png', s: '1024x1024', p: 'Modern upscale medical clinic reception interior, curved white front desk, mint green accent wall with subtle leaf pattern, indoor plants, soft daylight, no people, architectural photography' },
  { f: 'doc-f2.png', s: '1024x1024', p: 'Professional female Indian physician in her 40s wearing white coat and elegant saree, stethoscope, warm smile, bright clinic background softly blurred' },
  { f: 'doc-m2.png', s: '1024x1024', p: 'Young male Indian pediatrician in his 30s with friendly smile, white coat, stethoscope with colorful cover, bright modern clinic background softly blurred' },

  // ── Offers & promos (screens 7, 15) ─────────────────────────────────────────
  { f: 'promo-checkup.png', s: '1344x768', p: 'Smiling young Indian woman in mint green top holding a health report clipboard, surrounded by floating soft 3d medical icons heart pulse stethoscope, clean mint green gradient studio background, healthcare advertisement' },
  { f: 'offer-diagnostic.png', s: '1344x768', p: 'Clean laboratory diagnostics concept, blood test tubes with green caps and modern microscope on white surface, soft mint background, clinical fresh aesthetic, product photography' },
  { f: 'offer-dental.png', s: '1344x768', p: 'Fresh dental care concept, perfect white teeth smile model and modern dental mirror tool on mint green surface with soft shadows, clean clinical aesthetic' },
  { f: 'offer-eye.png', s: '1344x768', p: 'Modern eye care concept, sleek trial lens phoropter eye exam equipment close up on soft white mint background, clean optical clinical aesthetic' },
  { f: 'offer-package.png', s: '1344x768', p: 'Premium health checkup package flat lay, stethoscope shaped as heart, green apples, clipboard with report and water bottle on white mint background, wellness concept photography' },

  // ── Product tiles (screens 13, 14) ──────────────────────────────────────────
  { f: 'prod-checkup.png', s: '1024x1024', p: 'Full body health checkup concept tile, clipboard with medical report and stethoscope on clean white mint background, minimal product photography' },
  { f: 'prod-hba1c.png', s: '1024x1024', p: 'Diabetes HbA1c blood test concept tile, small blood sample tube with green cap and glucose meter on clean white mint background, minimal clinical product photography' },
  { f: 'prod-thyroid.png', s: '1024x1024', p: 'Candid documentary photo inside a small Indian pathology lab: three plastic blood collection tubes with plain blue and yellow caps standing in a simple white rack on a laminate counter, an empty grey wall softly out of focus behind, cool fluorescent tube light with weak morning window light, no paper, no labels, no text anywhere in the scene, no machines, unretouched candid photograph, hyperrealistic, indistinguishable from a real photograph, no people, no hands' },
  { f: 'prod-strips.png', s: '1024x1024', p: 'Accu-Chek style glucose test strips compact box, white and teal packaging with no readable text, diabetes home testing, clean product photography on white mint background' },
  { f: 'prod-multivitamin.png', s: '1024x1024', p: 'White supplement bottle of multivitamin tablets with green cap and fresh citrus fruit slices, no readable label text, clean product photography on white mint background' },
  { f: 'prod-vitamind.png', s: '1024x1024', p: 'Vitamin D3 supplement bottle with sunny yellow cap and soft sunlight, no readable label text, clean product photography on white mint background' },
  { f: 'prod-medicine.png', s: '1024x1024', p: 'Blister strips of white medicine tablets and a amber pharmacy bottle, no readable text, clean product photography on white mint background' },

  // ── Map + closing (screens 16, 22) ──────────────────────────────────────────
  { f: 'map-city.png', s: '1024x1024', p: 'Clean minimal city street map illustration from above, white and very pale blue roads, soft mint green parks, pale blue river, light grey blocks, flat vector cartographic style, no labels no text' },
  { f: 'family-walk.png', s: '864x1152', p: 'Happy Indian family of four walking away hand in hand down a sunlit green park path, father mother son daughter, warm golden hour backlight through trees, healthy lifestyle photography, vertical composition' },
];

async function main() {
  const zai = await ZAI.create();
  let ok = 0, fail = 0;
  for (const job of JOBS) {
    const out = path.join(OUT, job.f);
    let done = false;
    for (let attempt = 1; attempt <= 3 && !done; attempt++) {
      try {
        const r = await zai.images.generations.create({ prompt: `${job.p}, ${STYLE}`, size: job.s });
        const b64 = r?.data?.[0]?.base64;
        if (!b64) throw new Error('empty base64');
        fs.writeFileSync(out, Buffer.from(b64, 'base64'));
        console.log(`✓ ${job.f} (${job.s}, ${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
        done = true; ok++;
      } catch (e) {
        console.warn(`✗ ${job.f} attempt ${attempt}: ${e.message}`);
        if (attempt < 3) await new Promise(res => setTimeout(res, 1500 * attempt));
        else fail++;
      }
    }
  }
  console.log(`DONE ok=${ok} fail=${fail}`);
}

main().catch(e => { console.error('FATAL', e); process.exit(1); });
