#!/usr/bin/env node
/**
 * generate-deck.mjs
 * Generates PDF and PPTX versions of the Aperture pitch deck.
 *
 * Usage:  node scripts/generate-deck.mjs
 * Output: ./Aperture_Pitch_Deck.pdf
 *         ./Aperture_Pitch_Deck.pptx
 */

import { fileURLToPath } from "url";
import { dirname, resolve, join } from "path";
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = resolve(__dirname, "..");

// ═══════════════════════════════════════════════
//  PART 1 — GENERATE PPTX
// ═══════════════════════════════════════════════

async function generatePPTX() {
  const PptxGenJS = (await import("pptxgenjs")).default;
  const pptx = new PptxGenJS();

  // ── Theme constants ──
  const BLUE    = "3B82F6";
  const NAVY    = "0F172A";
  const MUTED   = "64748B";
  const FAINT   = "94A3B8";
  const BG      = "F8FAFC";
  const SURFACE = "FFFFFF";
  const BORDER  = "E2E8F0";
  const PRIMARY_SOFT = "EFF6FF";
  const SUCCESS = "16A34A";
  const SUCCESS_SOFT = "F0FDF4";

  pptx.author = "Aperture";
  pptx.company = "Aperture Recruiting";
  pptx.subject = "Pitch Deck";
  pptx.title = "Aperture — AI-Powered Recruiting Platform";
  pptx.layout = "LAYOUT_WIDE"; // 13.33 x 7.5 in

  // Helper: add Aperture logo/brand to a slide
  function addBrand(slide) {
    // Blue square
    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 0.5, y: 0.35, w: 0.42, h: 0.42,
      fill: { color: BLUE },
      rectRadius: 0.06,
    });
    // "A" letter inside
    slide.addText("A", {
      x: 0.5, y: 0.35, w: 0.42, h: 0.42,
      fontSize: 16, fontFace: "Arial",
      color: "FFFFFF", bold: true,
      align: "center", valign: "middle",
    });
    // Brand name
    slide.addText("Aperture", {
      x: 1.02, y: 0.35, w: 1.5, h: 0.42,
      fontSize: 16, fontFace: "Arial",
      color: NAVY, bold: true,
    });
  }

  // Helper: eyebrow label
  function addEyebrow(slide, text, y = 1.15) {
    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 0.5, y, w: text.length * 0.11 + 0.4, h: 0.32,
      fill: { color: PRIMARY_SOFT },
      rectRadius: 0.16,
    });
    slide.addText(text, {
      x: 0.5, y, w: text.length * 0.11 + 0.4, h: 0.32,
      fontSize: 9, fontFace: "Arial",
      color: BLUE, bold: true,
      align: "center", valign: "middle",
      letterSpacing: 1.5,
    });
  }

  // Helper: add a card with icon, title, and description
  function addCard(slide, { x, y, w, h, icon, title, desc }) {
    // Card background
    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x, y, w, h,
      fill: { color: SURFACE },
      line: { color: BORDER, width: 1 },
      rectRadius: 0.1,
      shadow: { type: "outer", blur: 6, offset: 2, color: "000000", opacity: 0.04 },
    });
    // Icon circle
    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: x + 0.15, y: y + (h / 2 - 0.21), w: 0.42, h: 0.42,
      fill: { color: PRIMARY_SOFT },
      rectRadius: 0.08,
    });
    slide.addText(icon, {
      x: x + 0.15, y: y + (h / 2 - 0.21), w: 0.42, h: 0.42,
      fontSize: 18, align: "center", valign: "middle",
    });
    // Title
    slide.addText(title, {
      x: x + 0.7, y: y + 0.1, w: w - 0.9, h: 0.3,
      fontSize: 12, fontFace: "Arial",
      color: NAVY, bold: true,
    });
    // Description
    slide.addText(desc, {
      x: x + 0.7, y: y + 0.38, w: w - 0.9, h: h - 0.5,
      fontSize: 10, fontFace: "Arial",
      color: MUTED, lineSpacingMultiple: 1.3,
      wrap: true,
    });
  }

  // Image paths
  const imgProblem   = join(ROOT, "public/images/deck/problem.png");
  const imgSolution  = join(ROOT, "public/images/deck/solution.png");
  const imgTech      = join(ROOT, "public/images/deck/techstack.png");
  const imgAudience  = join(ROOT, "public/images/deck/audience.png");

  // ────────────────────────────────────────────
  // SLIDE 1: The Problem
  // ────────────────────────────────────────────
  const s1 = pptx.addSlide();
  s1.background = { fill: BG };
  addBrand(s1);
  addEyebrow(s1, "THE PAIN POINT");

  s1.addText("The Recruiting\nBottleneck", {
    x: 0.5, y: 1.6, w: 5.5, h: 1.2,
    fontSize: 36, fontFace: "Arial",
    color: NAVY, bold: true,
    lineSpacingMultiple: 1.05,
  });
  s1.addText("Manual resume screening and scheduling waste 70% of recruiter time and lose top-tier talent to latency.", {
    x: 0.5, y: 2.85, w: 5.5, h: 0.7,
    fontSize: 14, fontFace: "Arial",
    color: MUTED, lineSpacingMultiple: 1.5,
    wrap: true,
  });

  addCard(s1, {
    x: 0.5, y: 3.7, w: 5.8, h: 0.9,
    icon: "📄", title: "Volume Overload",
    desc: "Recruiters spend hours scanning hundreds of resumes — over 75% of applications are never reviewed.",
  });
  addCard(s1, {
    x: 0.5, y: 4.75, w: 5.8, h: 0.9,
    icon: "📅", title: "Scheduling Friction",
    desc: "Coordinating initial calls takes days of back-and-forth, leading to candidate drop-off.",
  });
  addCard(s1, {
    x: 0.5, y: 5.8, w: 5.8, h: 0.9,
    icon: "⚖️", title: "Inconsistent Quality",
    desc: "Fatigue and human bias lead to subjective, poorly structured interview evaluations.",
  });

  // Image
  if (fs.existsSync(imgProblem)) {
    s1.addImage({
      path: imgProblem,
      x: 7.0, y: 1.5, w: 5.5, h: 5.2,
      rounding: true,
      shadow: { type: "outer", blur: 12, offset: 4, color: "000000", opacity: 0.08 },
    });
  }

  // ────────────────────────────────────────────
  // SLIDE 2: Solution & User Journey
  // ────────────────────────────────────────────
  const s2 = pptx.addSlide();
  s2.background = { fill: BG };
  addBrand(s2);
  addEyebrow(s2, "THE SOLUTION");

  s2.addText("Autonomous Voice\nScreening", {
    x: 0.5, y: 1.6, w: 5.5, h: 1.2,
    fontSize: 36, fontFace: "Arial",
    color: NAVY, bold: true,
    lineSpacingMultiple: 1.05,
  });
  s2.addText("Automated screening turns applications into recruiter-ready shortlists.", {
    x: 0.5, y: 2.85, w: 5.5, h: 0.55,
    fontSize: 14, fontFace: "Arial",
    color: MUTED, lineSpacingMultiple: 1.5,
    wrap: true,
  });

  // Vertical timeline
  const steps = [
    { num: "1", title: "Candidate Applies", desc: "Resume upload with automated profile extraction." },
    { num: "2", title: "ATS Match Scoring", desc: "AI parses and scores resume against role rubric." },
    { num: "3", title: "AI Voice Interview", desc: "5–10 min live voice session with AI interviewer." },
    { num: "4", title: "Recruiter Shortlist", desc: "Structured report with scores and transcript." },
  ];

  // Vertical connecting line
  s2.addShape(pptx.shapes.RECTANGLE, {
    x: 0.72, y: 3.75, w: 0.04, h: 3.1,
    fill: { color: BLUE },
  });

  steps.forEach((step, i) => {
    const baseY = 3.55 + i * 0.85;
    // Number circle
    s2.addShape(pptx.shapes.OVAL, {
      x: 0.52, y: baseY, w: 0.44, h: 0.44,
      fill: { color: BLUE },
      shadow: { type: "outer", blur: 6, offset: 2, color: BLUE, opacity: 0.3 },
    });
    s2.addText(step.num, {
      x: 0.52, y: baseY, w: 0.44, h: 0.44,
      fontSize: 14, fontFace: "Arial",
      color: "FFFFFF", bold: true,
      align: "center", valign: "middle",
    });
    // Step title
    s2.addText(step.title, {
      x: 1.15, y: baseY - 0.02, w: 4.5, h: 0.28,
      fontSize: 13, fontFace: "Arial",
      color: NAVY, bold: true,
    });
    // Step description
    s2.addText(step.desc, {
      x: 1.15, y: baseY + 0.24, w: 4.5, h: 0.26,
      fontSize: 10, fontFace: "Arial",
      color: MUTED,
    });
  });

  if (fs.existsSync(imgSolution)) {
    s2.addImage({
      path: imgSolution,
      x: 7.0, y: 1.5, w: 5.5, h: 5.2,
      rounding: true,
      shadow: { type: "outer", blur: 12, offset: 4, color: "000000", opacity: 0.08 },
    });
  }

  // ────────────────────────────────────────────
  // SLIDE 3: Tech Stack
  // ────────────────────────────────────────────
  const s3 = pptx.addSlide();
  s3.background = { fill: BG };
  addBrand(s3);
  addEyebrow(s3, "TECHNOLOGY");

  s3.addText("Engineered for\nRealtime Scale", {
    x: 0.5, y: 1.6, w: 7, h: 1.2,
    fontSize: 36, fontFace: "Arial",
    color: NAVY, bold: true,
    lineSpacingMultiple: 1.05,
  });
  s3.addText("Built on modern, low-latency infrastructure optimized for conversational AI.", {
    x: 0.5, y: 2.85, w: 7, h: 0.5,
    fontSize: 14, fontFace: "Arial",
    color: MUTED, lineSpacingMultiple: 1.5,
  });

  // Tech image (smaller, top-right)
  if (fs.existsSync(imgTech)) {
    s3.addImage({
      path: imgTech,
      x: 9.0, y: 0.8, w: 3.8, h: 2.8,
      rounding: true,
      shadow: { type: "outer", blur: 8, offset: 3, color: "000000", opacity: 0.06 },
    });
  }

  // 3x2 tech card grid
  const techCards = [
    { icon: "⚡", name: "Next.js & Bun", desc: "Ultra-fast rendering & serverless endpoints" },
    { icon: "🗄️", name: "Convex Cloud", desc: "Realtime database & durable LLM workflows" },
    { icon: "🎙️", name: "LiveKit Cloud", desc: "WebRTC voice rooms & agent streaming" },
    { icon: "🗣️", name: "ElevenLabs", desc: "Sub-500ms speech-to-text & text-to-speech" },
    { icon: "🧠", name: "Gemini & OpenAI", desc: "Multi-model LLM reasoning & evaluation" },
    { icon: "🔐", name: "Clerk Auth", desc: "Secure org-level authentication" },
  ];

  const gridStartX = 0.5;
  const gridStartY = 3.65;
  const cardW = 3.95;
  const cardH = 1.15;
  const gapX = 0.2;
  const gapY = 0.2;

  techCards.forEach((tc, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const cx = gridStartX + col * (cardW + gapX);
    const cy = gridStartY + row * (cardH + gapY);

    // Card bg
    s3.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: cx, y: cy, w: cardW, h: cardH,
      fill: { color: SURFACE },
      line: { color: BORDER, width: 1 },
      rectRadius: 0.1,
      shadow: { type: "outer", blur: 4, offset: 2, color: "000000", opacity: 0.03 },
    });
    // Icon
    s3.addText(tc.icon, {
      x: cx + 0.15, y: cy + 0.15, w: 0.45, h: 0.45,
      fontSize: 22, align: "center", valign: "middle",
    });
    // Name
    s3.addText(tc.name, {
      x: cx + 0.7, y: cy + 0.12, w: cardW - 0.9, h: 0.32,
      fontSize: 13, fontFace: "Arial",
      color: NAVY, bold: true,
    });
    // Desc
    s3.addText(tc.desc, {
      x: cx + 0.7, y: cy + 0.48, w: cardW - 0.9, h: 0.55,
      fontSize: 10, fontFace: "Arial",
      color: MUTED, lineSpacingMultiple: 1.3,
      wrap: true,
    });
  });

  // ────────────────────────────────────────────
  // SLIDE 4: Target Audience
  // ────────────────────────────────────────────
  const s4 = pptx.addSlide();
  s4.background = { fill: BG };
  addBrand(s4);
  addEyebrow(s4, "WHO WE SERVE");

  s4.addText("Empowering\nRecruiting Teams", {
    x: 0.5, y: 1.6, w: 5.5, h: 1.2,
    fontSize: 36, fontFace: "Arial",
    color: NAVY, bold: true,
    lineSpacingMultiple: 1.05,
  });
  s4.addText("Reclaiming recruiter time while achieving 100% application coverage.", {
    x: 0.5, y: 2.85, w: 5.5, h: 0.55,
    fontSize: 14, fontFace: "Arial",
    color: MUTED, lineSpacingMultiple: 1.5,
  });

  addCard(s4, {
    x: 0.5, y: 3.6, w: 5.8, h: 0.9,
    icon: "🚀", title: "High-Growth Startups",
    desc: "Scale hiring rapidly without dedicated HR infrastructure.",
  });
  addCard(s4, {
    x: 0.5, y: 4.65, w: 5.8, h: 0.9,
    icon: "📞", title: "High-Volume Operations",
    desc: "Customer support, sales & retail roles where velocity is critical.",
  });
  addCard(s4, {
    x: 0.5, y: 5.7, w: 5.8, h: 0.9,
    icon: "🔬", title: "Engineering & Specialized Teams",
    desc: "Rigorous technical rubrics for precise, unbiased skill screening.",
  });

  // Stat bar at bottom
  const stats = [
    { value: "90%", label: "Faster Screen-to-Schedule" },
    { value: "100%", label: "Application Coverage" },
    { value: "Zero", label: "Scheduling Overhead" },
  ];

  stats.forEach((st, i) => {
    const sx = 0.5 + i * 2.0;
    const sy = 6.75;
    s4.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: sx, y: sy, w: 1.8, h: 0.6,
      fill: { color: PRIMARY_SOFT },
      line: { color: BLUE, width: 0.5, dashType: "solid" },
      rectRadius: 0.08,
    });
    s4.addText(st.value, {
      x: sx, y: sy, w: 1.8, h: 0.32,
      fontSize: 16, fontFace: "Arial",
      color: BLUE, bold: true,
      align: "center", valign: "bottom",
    });
    s4.addText(st.label, {
      x: sx, y: sy + 0.32, w: 1.8, h: 0.24,
      fontSize: 8, fontFace: "Arial",
      color: MUTED, align: "center", valign: "top",
    });
  });

  if (fs.existsSync(imgAudience)) {
    s4.addImage({
      path: imgAudience,
      x: 7.0, y: 1.5, w: 5.5, h: 5.2,
      rounding: true,
      shadow: { type: "outer", blur: 12, offset: 4, color: "000000", opacity: 0.08 },
    });
  }

  // ── Write PPTX ──
  const pptxPath = join(ROOT, "Aperture_Pitch_Deck.pptx");
  await pptx.writeFile({ fileName: pptxPath });
  console.log(`✅ PPTX saved → ${pptxPath}`);
}


// ═══════════════════════════════════════════════
//  PART 2 — GENERATE PDF (via Playwright)
// ═══════════════════════════════════════════════

async function generatePDF() {
  // Build a single-page, print-optimized HTML with all 4 slides visible
  const imgProblem  = resolveAsDataURI(join(ROOT, "public/images/deck/problem.png"));
  const imgSolution = resolveAsDataURI(join(ROOT, "public/images/deck/solution.png"));
  const imgTech     = resolveAsDataURI(join(ROOT, "public/images/deck/techstack.png"));
  const imgAudience = resolveAsDataURI(join(ROOT, "public/images/deck/audience.png"));

  const html = buildPrintHTML(imgProblem, imgSolution, imgTech, imgAudience);

  // Try to launch a browser
  let chromium, browser;
  try {
    // Try @sparticuz/chromium (already in deps)
    const sparticuz = await import("@sparticuz/chromium");
    chromium = sparticuz.default;
  } catch {
    // fallback
  }

  const pw = await import("playwright-core");

  // Try system Chrome paths
  const systemPaths = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium-browser",
  ];

  let executablePath = null;
  for (const p of systemPaths) {
    if (fs.existsSync(p)) { executablePath = p; break; }
  }

  if (chromium && !executablePath) {
    try {
      executablePath = await chromium.executablePath();
    } catch { /* ignore */ }
  }

  if (!executablePath) {
    console.error("❌ No Chrome/Chromium found. Please install Google Chrome or run: npx playwright install chromium");
    console.log("   Skipping PDF generation. PPTX was generated successfully.");
    return;
  }

  browser = await pw.chromium.launch({
    executablePath,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.waitForTimeout(500); // let fonts render

  const pdfPath = join(ROOT, "Aperture_Pitch_Deck.pdf");
  await page.pdf({
    path: pdfPath,
    width: "13.33in",
    height: "7.5in",
    printBackground: true,
    margin: { top: "0", bottom: "0", left: "0", right: "0" },
  });

  await browser.close();
  console.log(`✅ PDF  saved → ${pdfPath}`);
}

function resolveAsDataURI(filePath) {
  if (!fs.existsSync(filePath)) return "";
  const buf = fs.readFileSync(filePath);
  return `data:image/png;base64,${buf.toString("base64")}`;
}

function buildPrintHTML(img1, img2, img3, img4) {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

  *, *::before, *::after { margin: 0; padding: 0; box-sizing: border-box; }

  :root {
    --bg: #F8FAFC; --surface: #FFFFFF; --border: #E2E8F0;
    --primary: #3B82F6; --primary-soft: #EFF6FF;
    --text: #0F172A; --muted: #64748B; --faint: #94A3B8;
  }

  html, body { background: var(--bg); color: var(--text); }
  body { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }

  .slide {
    width: 13.33in; height: 7.5in;
    background:
      linear-gradient(rgba(0,0,0,.03) 1px, transparent 1px),
      linear-gradient(90deg, rgba(0,0,0,.03) 1px, transparent 1px),
      var(--bg);
    background-size: 64px 64px;
    display: flex; align-items: center;
    padding: 0.8in 0.65in;
    page-break-after: always;
    page-break-inside: avoid;
    position: relative;
    overflow: hidden;
  }
  .slide:last-child { page-break-after: auto; }

  /* Brand */
  .brand { position: absolute; top: 0.35in; left: 0.55in; display: flex; align-items: center; gap: 10px; }
  .brand-icon { width: 32px; height: 32px; background: var(--primary); border-radius: 7px; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: 800; font-size: 15px; }
  .brand-name { font-weight: 700; font-size: 16px; color: var(--text); letter-spacing: -0.01em; }

  /* Content */
  .slide-content { flex: 1; max-width: 48%; padding-right: 0.4in; }
  .slide-visual { flex: 1; display: flex; align-items: center; justify-content: center; position: relative; }
  .slide-visual::before { content: ''; position: absolute; width: 80%; height: 80%; border-radius: 50%; background: radial-gradient(circle, rgba(59,130,246,.1) 0%, transparent 70%); }
  .slide-visual img { max-width: 95%; max-height: 5.2in; border-radius: 14px; box-shadow: 0 16px 48px rgba(15,23,42,.08), 0 4px 12px rgba(15,23,42,.04); position: relative; z-index: 1; object-fit: cover; }

  .eyebrow { display: inline-flex; font-size: 9px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; color: var(--primary); background: var(--primary-soft); padding: 5px 14px; border-radius: 100px; margin-bottom: 14px; }
  .slide-title { font-size: 38px; font-weight: 800; line-height: 1.08; color: var(--text); margin-bottom: 12px; letter-spacing: -0.02em; }
  .slide-subtitle { font-size: 14px; color: var(--muted); line-height: 1.6; margin-bottom: 24px; max-width: 5in; }

  /* Cards */
  .cards { display: flex; flex-direction: column; gap: 10px; }
  .card { display: flex; align-items: flex-start; gap: 12px; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; }
  .card-icon { width: 36px; height: 36px; background: var(--primary-soft); border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 18px; flex-shrink: 0; }
  .card h4 { font-size: 12px; font-weight: 700; color: var(--text); margin-bottom: 3px; }
  .card p { font-size: 10px; color: var(--muted); line-height: 1.5; }

  /* Journey */
  .journey { position: relative; display: flex; flex-direction: column; gap: 0; }
  .journey::before { content: ''; position: absolute; left: 17px; top: 18px; bottom: 18px; width: 2px; background: linear-gradient(to bottom, var(--primary), rgba(59,130,246,.15)); }
  .journey-step { display: flex; align-items: flex-start; gap: 14px; padding: 10px 0; position: relative; }
  .step-num { width: 36px; height: 36px; border-radius: 50%; background: var(--primary); color: #fff; font-size: 14px; font-weight: 700; display: flex; align-items: center; justify-content: center; flex-shrink: 0; z-index: 1; box-shadow: 0 2px 8px rgba(59,130,246,.3); }
  .step-body h4 { font-size: 13px; font-weight: 700; color: var(--text); margin-bottom: 2px; }
  .step-body p { font-size: 10px; color: var(--muted); line-height: 1.5; }

  /* Tech grid */
  .slide-tech { flex-direction: column; align-items: stretch; }
  .tech-header { display: flex; align-items: flex-start; gap: 0.4in; margin-bottom: 0.3in; }
  .tech-header .slide-content { max-width: unset; flex: 1; }
  .tech-header .slide-visual { flex: 0 0 3.2in; max-height: 2.2in; }
  .tech-header .slide-visual img { max-height: 2in; width: 100%; }
  .tech-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
  .tech-card { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 16px; }
  .tech-card .tech-icon { font-size: 22px; margin-bottom: 8px; }
  .tech-card h4 { font-size: 12px; font-weight: 700; color: var(--text); margin-bottom: 3px; }
  .tech-card p { font-size: 10px; color: var(--muted); line-height: 1.45; }

  /* Stats bar */
  .stat-bar { display: flex; gap: 14px; margin-top: 20px; }
  .stat-item { flex: 1; background: var(--primary-soft); border: 1px solid rgba(59,130,246,.12); border-radius: 8px; padding: 10px 14px; text-align: center; }
  .stat-value { font-size: 18px; font-weight: 800; color: var(--primary); }
  .stat-label { font-size: 9px; color: var(--muted); margin-top: 2px; }

  @media print {
    body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    .slide { break-after: page; break-inside: avoid; }
  }
</style>
</head>
<body>

<!-- SLIDE 1 -->
<div class="slide">
  <div class="brand"><div class="brand-icon">A</div><span class="brand-name">Aperture</span></div>
  <div class="slide-content">
    <div class="eyebrow">THE PAIN POINT</div>
    <h1 class="slide-title">The Recruiting<br>Bottleneck</h1>
    <p class="slide-subtitle">Manual resume screening and scheduling waste 70% of recruiter time and lose top-tier talent to latency.</p>
    <div class="cards">
      <div class="card"><div class="card-icon">📄</div><div><h4>Volume Overload</h4><p>Recruiters spend hours scanning hundreds of resumes — over 75% of applications are never reviewed.</p></div></div>
      <div class="card"><div class="card-icon">📅</div><div><h4>Scheduling Friction</h4><p>Coordinating initial calls takes days of back-and-forth, leading to candidate drop-off.</p></div></div>
      <div class="card"><div class="card-icon">⚖️</div><div><h4>Inconsistent Quality</h4><p>Fatigue and human bias lead to subjective, poorly structured interview evaluations.</p></div></div>
    </div>
  </div>
  <div class="slide-visual"><img src="${img1}" alt=""/></div>
</div>

<!-- SLIDE 2 -->
<div class="slide">
  <div class="brand"><div class="brand-icon">A</div><span class="brand-name">Aperture</span></div>
  <div class="slide-content">
    <div class="eyebrow">THE SOLUTION</div>
    <h1 class="slide-title">Autonomous Voice<br>Screening</h1>
    <p class="slide-subtitle">Automated screening turns applications into recruiter-ready shortlists.</p>
    <div class="journey">
      <div class="journey-step"><div class="step-num">1</div><div class="step-body"><h4>Candidate Applies</h4><p>Resume upload with automated profile extraction.</p></div></div>
      <div class="journey-step"><div class="step-num">2</div><div class="step-body"><h4>ATS Match Scoring</h4><p>AI parses and scores resume against role rubric.</p></div></div>
      <div class="journey-step"><div class="step-num">3</div><div class="step-body"><h4>AI Voice Interview</h4><p>5–10 min live voice session with AI interviewer.</p></div></div>
      <div class="journey-step"><div class="step-num">4</div><div class="step-body"><h4>Recruiter Shortlist</h4><p>Structured report with scores and transcript.</p></div></div>
    </div>
  </div>
  <div class="slide-visual"><img src="${img2}" alt=""/></div>
</div>

<!-- SLIDE 3 -->
<div class="slide slide-tech">
  <div class="brand"><div class="brand-icon">A</div><span class="brand-name">Aperture</span></div>
  <div class="tech-header">
    <div class="slide-content">
      <div class="eyebrow">TECHNOLOGY</div>
      <h1 class="slide-title">Engineered for<br>Realtime Scale</h1>
      <p class="slide-subtitle">Built on modern, low-latency infrastructure optimized for conversational AI.</p>
    </div>
    <div class="slide-visual"><img src="${img3}" alt=""/></div>
  </div>
  <div class="tech-grid">
    <div class="tech-card"><div class="tech-icon">⚡</div><h4>Next.js &amp; Bun</h4><p>Ultra-fast rendering &amp; serverless endpoints</p></div>
    <div class="tech-card"><div class="tech-icon">🗄️</div><h4>Convex Cloud</h4><p>Realtime database &amp; durable LLM workflows</p></div>
    <div class="tech-card"><div class="tech-icon">🎙️</div><h4>LiveKit Cloud</h4><p>WebRTC voice rooms &amp; agent streaming</p></div>
    <div class="tech-card"><div class="tech-icon">🗣️</div><h4>ElevenLabs</h4><p>Sub-500ms speech-to-text &amp; text-to-speech</p></div>
    <div class="tech-card"><div class="tech-icon">🧠</div><h4>Gemini &amp; OpenAI</h4><p>Multi-model LLM reasoning &amp; evaluation</p></div>
    <div class="tech-card"><div class="tech-icon">🔐</div><h4>Clerk Auth</h4><p>Secure organization-level authentication</p></div>
  </div>
</div>

<!-- SLIDE 4 -->
<div class="slide">
  <div class="brand"><div class="brand-icon">A</div><span class="brand-name">Aperture</span></div>
  <div class="slide-content">
    <div class="eyebrow">WHO WE SERVE</div>
    <h1 class="slide-title">Empowering<br>Recruiting Teams</h1>
    <p class="slide-subtitle">Reclaiming recruiter time while achieving 100% application coverage.</p>
    <div class="cards">
      <div class="card"><div class="card-icon">🚀</div><div><h4>High-Growth Startups</h4><p>Scale hiring rapidly without dedicated HR infrastructure.</p></div></div>
      <div class="card"><div class="card-icon">📞</div><div><h4>High-Volume Operations</h4><p>Customer support, sales &amp; retail roles where velocity is critical.</p></div></div>
      <div class="card"><div class="card-icon">🔬</div><div><h4>Engineering &amp; Specialized Teams</h4><p>Rigorous technical rubrics for precise, unbiased skill screening.</p></div></div>
    </div>
    <div class="stat-bar">
      <div class="stat-item"><div class="stat-value">90%</div><div class="stat-label">Faster Screen-to-Schedule</div></div>
      <div class="stat-item"><div class="stat-value">100%</div><div class="stat-label">Application Coverage</div></div>
      <div class="stat-item"><div class="stat-value">Zero</div><div class="stat-label">Scheduling Overhead</div></div>
    </div>
  </div>
  <div class="slide-visual"><img src="${img4}" alt=""/></div>
</div>

</body>
</html>`;
}


// ═══════════════════════════════════════════════
//  RUN
// ═══════════════════════════════════════════════

console.log("🔵 Aperture Pitch Deck Generator\n");

try {
  await generatePPTX();
} catch (err) {
  console.error("❌ PPTX generation failed:", err.message);
}

try {
  await generatePDF();
} catch (err) {
  console.error("❌ PDF generation failed:", err.message);
}

console.log("\n🎉 Done!");
