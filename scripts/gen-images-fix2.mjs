// MediSave — fix round 2: regenerate the three "ambiguous features" people photos
// with STRONGER Indian-feature prompts (user requirement: must look Indian,
// hyperrealistic, not AI). Same ZAI usage as gen-images-hd.mjs, same filenames.
//
// Usage:
//   node scripts/gen-images-fix2.mjs              → generate all three
//   node scripts/gen-images-fix2.mjs splash-woman.png [more names…]
//                                                 → regenerate only those files,
//                                                   with repeated "Indian" emphasis
import ZAI from 'z-ai-web-dev-sdk';
import fs from 'fs';
import path from 'path';

const OUT = '/home/z/my-project/public/images';
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });

// Anti-AI-look: real camera language, natural skin, candid, film grain, true colors
const PEOPLE = 'hyperrealistic candid editorial photograph, shot on a professional full-frame DSLR with an 85mm prime lens at f2.0, natural realistic skin texture with visible pores and fine facial hair, natural facial asymmetry, authentic candid moment, soft diffused daylight, subtle film grain, true-to-life muted colors, shallow depth of field, ultra sharp focus on eyes, photorealistic, ultra detailed, 8k quality';

const JOBS = [
  {
    f: 'splash-woman.png', s: '768x1344',
    p: 'Beautiful young Indian woman with warm brown skin, large dark brown eyes, long jet-black wavy hair, delicate Indian facial features, small nose stud, eyes closed and face tilted up joyfully toward warm golden sunset light, arms relaxed outstretched, white t-shirt, lush green Bangalore park behind her with soft golden bokeh, serene candid moment',
  },
  {
    f: 'onboard-provider.png', s: '864x1152',
    p: 'Handsome young Indian man in his early 30s with warm brown skin, thick black hair, neat short beard, distinctly Indian facial features, confident warm smile, wearing a crisp white medical coat over blue scrubs with a stethoscope, arms crossed, soft light-blue studio wall, three-quarter portrait with full head visible',
  },
  {
    f: 'onboard-patient.png', s: '864x1152',
    p: 'Beautiful young Indian woman in her late 20s with warm brown skin, large dark eyes, long dark wavy hair, distinctly Indian facial features, wearing an elegant printed kurti with a brown tote bag strap on her shoulder, holding a smartphone with both hands, smiling warmly at camera, soft mint-green studio wall, three-quarter portrait with full head visible',
  },
];

const args = process.argv.slice(2);
const only = args.length ? args : null;

function emphasized(p) {
  // Re-run mode: repeat "Indian" emphasis so ethnicity is unambiguous.
  return `Indian, unmistakably Indian appearance, ${p}, Indian ethnicity, South Asian Indian features`;
}

async function main() {
  const zai = await ZAI.create();
  let ok = 0, fail = 0;
  const failed = [];
  for (const job of JOBS) {
    if (only && !only.includes(job.f)) continue;
    const out = path.join(OUT, job.f);
    const prompt = `${only ? emphasized(job.p) : job.p}, ${PEOPLE}`;
    let done = false;
    for (let attempt = 1; attempt <= 3 && !done; attempt++) {
      try {
        const r = await zai.images.generations.create({ prompt, size: job.s });
        const b64 = r?.data?.[0]?.base64;
        if (!b64) throw new Error('empty base64');
        fs.writeFileSync(out, Buffer.from(b64, 'base64'));
        console.log(`OK ${job.f} (${job.s}, ${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
        done = true; ok++;
      } catch (e) {
        console.warn(`FAIL ${job.f} attempt ${attempt}: ${e.message}`);
        if (attempt < 3) await new Promise(res => setTimeout(res, 1500 * attempt));
        else { fail++; failed.push(job.f); }
      }
    }
  }
  console.log(`DONE ok=${ok} fail=${fail}${failed.length ? ' -> ' + failed.join(',') : ''}`);
  if (fail > 0) process.exit(1);
}

main().catch(e => { console.error('FATAL', e); process.exit(1); });
