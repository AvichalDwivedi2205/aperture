#!/usr/bin/env node

import fs from "fs";
import { dirname, join, resolve } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = resolve(__dirname, "..");

const OUT_PPTX = join(ROOT, "Aperture_Presentation_Avichal_Dwivedi.pptx");
const OUT_PDF = join(ROOT, "Aperture_Presentation_Avichal_Dwivedi.pdf");

const ASSETS = {
  dashboard: join(ROOT, "presentation_assets/aperture-v2/dashboard-real.png"),
  pipeline: join(ROOT, "presentation_assets/aperture-v2/pipeline-real.png"),
  createRole: join(ROOT, "presentation_assets/aperture-v2/create-role-real.png"),
  interview: join(ROOT, "presentation_assets/aperture-v2/interview-real.png"),
};

const C = {
  bg: "F8FAFC",
  surface: "FFFFFF",
  surfaceAlt: "F1F5F9",
  border: "E2E8F0",
  text: "0F172A",
  text2: "475569",
  text3: "94A3B8",
  blue: "3B82F6",
  blue2: "60A5FA",
  blueSoft: "EFF6FF",
  blueSoft2: "DBEAFE",
  green: "16A34A",
  greenSoft: "F0FDF4",
  amber: "D97706",
  amberSoft: "FFF7ED",
  red: "DC2626",
  redSoft: "FEF2F2",
};

const presenterName = "Avichal Dwivedi";

const problemPoints = [
  "Manual resume screening burns recruiter time before best candidates ever get seen.",
  "Interview coordination creates drag, inconsistency, and slow decision loops.",
  "Hiring teams need one system to create roles, monitor pipeline, and run AI interviews.",
];

const journeySteps = [
  {
    num: "01",
    title: "Create role",
    desc: "Hiring team defines job title, location, compensation, urgency, and setup rules.",
    img: ASSETS.createRole,
    accent: C.blue,
  },
  {
    num: "02",
    title: "Monitor dashboard",
    desc: "Recruiters get live applicant counts, pass rates, and role health in one home view.",
    img: ASSETS.dashboard,
    accent: C.green,
  },
  {
    num: "03",
    title: "Work pipeline",
    desc: "Candidates move through ATS, shortlist, interview, review, and forward stages.",
    img: ASSETS.pipeline,
    accent: C.amber,
  },
  {
    num: "04",
    title: "Run AI interview",
    desc: "Applicants answer structured voice questions without manual scheduling overhead.",
    img: ASSETS.interview,
    accent: C.blue2,
  },
];

const stackCards = [
  {
    title: "Frontend",
    body: "Next.js, React, TypeScript",
    sub: "Recruiter dashboard, pipeline views, role setup flows",
  },
  {
    title: "Backend + data",
    body: "Convex Cloud",
    sub: "Realtime state, database, durable workflow orchestration",
  },
  {
    title: "Voice infra",
    body: "LiveKit",
    sub: "Interview rooms, audio transport, agent session control",
  },
  {
    title: "AI layer",
    body: "OpenAI + Gemini",
    sub: "Scoring, reasoning, evaluation, interview intelligence",
  },
  {
    title: "Platform ops",
    body: "Clerk, Resend, Bun",
    sub: "Auth, email delivery, local runtime and tooling",
  },
  {
    title: "Automation",
    body: "Playwright + Codex",
    sub: "UI capture, QA loops, export automation, packaging",
  },
];

const codexSteps = [
  "Read product codebase and Aperture visual system.",
  "Captured real UI screens to use as exact product proof.",
  "Authored fresh deck generator and export flow end-to-end.",
  "Produced final PPTX and PDF directly inside Codex.",
];

const audiences = [
  {
    title: "Startup founders",
    body: "Teams hiring fast without full recruiting infrastructure.",
  },
  {
    title: "Recruiters + talent ops",
    body: "Operators who need speed, consistency, and full candidate coverage.",
  },
  {
    title: "Hiring managers",
    body: "Leads who want ranked signal instead of raw applicant volume.",
  },
  {
    title: "High-volume + technical hiring teams",
    body: "Sales, support, ops, product, and engineering pipelines with heavy throughput.",
  },
];

function mustExist(path) {
  if (!fs.existsSync(path)) {
    throw new Error(`Missing asset: ${path}`);
  }
}

Object.values(ASSETS).forEach(mustExist);

function dataUri(file) {
  const buf = fs.readFileSync(file);
  return `data:image/png;base64,${buf.toString("base64")}`;
}

function rgba(hex, alpha) {
  const clean = hex.replace("#", "");
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

async function generatePptx() {
  const PptxGenJS = (await import("pptxgenjs")).default;
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = presenterName;
  pptx.company = "Aperture";
  pptx.subject = "Aperture founder presentation";
  pptx.title = "Aperture Presentation";
  pptx.lang = "en-US";
  pptx.theme = {
    headFontFace: "Aptos Display",
    bodyFontFace: "Aptos",
    lang: "en-US",
  };

  const addBg = (slide) => {
    slide.background = { color: C.bg };
    slide.addShape(pptx.shapes.RECTANGLE, {
      x: 0, y: 0, w: 13.33, h: 7.5,
      line: { color: C.bg, transparency: 100 },
      fill: { color: C.bg },
    });
    for (let x = 0; x < 13.5; x += 0.72) {
      slide.addShape(pptx.shapes.LINE, {
        x1: x, y1: 0, x2: x, y2: 7.5,
        line: { color: "E9EEF5", transparency: 55, width: 0.35 },
      });
    }
    for (let y = 0; y < 7.7; y += 0.72) {
      slide.addShape(pptx.shapes.LINE, {
        x1: 0, y1: y, x2: 13.33, y2: y,
        line: { color: "EEF3F8", transparency: 68, width: 0.35 },
      });
    }
    slide.addShape(pptx.shapes.OVAL, {
      x: 7.5, y: 0.3, w: 4.5, h: 4.5,
      line: { color: C.blueSoft, transparency: 100 },
      fill: { color: C.blueSoft2, transparency: 58 },
    });
    slide.addShape(pptx.shapes.OVAL, {
      x: 8.05, y: 0.85, w: 3.4, h: 3.4,
      line: { color: C.blueSoft, transparency: 100 },
      fill: { color: C.blueSoft, transparency: 35 },
    });
  };

  const addBrand = (slide) => {
    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 0.45, y: 0.32, w: 0.38, h: 0.38,
      rectRadius: 0.08,
      line: { color: C.blue, transparency: 100 },
      fill: { color: C.blue },
    });
    slide.addText("A", {
      x: 0.45, y: 0.32, w: 0.38, h: 0.38,
      align: "center", valign: "mid",
      fontFace: "Aptos", fontSize: 14, bold: true, color: "FFFFFF",
    });
    slide.addText("Aperture", {
      x: 0.9, y: 0.32, w: 2.0, h: 0.32,
      fontFace: "Aptos", fontSize: 16, bold: true, color: C.text,
    });
  };

  const addEyebrow = (slide, text, x, y) => {
    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x, y, w: Math.max(1.2, text.length * 0.07), h: 0.3,
      rectRadius: 0.15,
      line: { color: C.blue, transparency: 85 },
      fill: { color: C.blueSoft },
    });
    slide.addText(text, {
      x, y, w: Math.max(1.2, text.length * 0.07), h: 0.3,
      fontFace: "Aptos", fontSize: 8.5, bold: true, color: C.blue,
      align: "center", valign: "mid",
      breakLine: false,
      charSpace: 1.3,
    });
  };

  const addImageFrame = (slide, opts) => {
    const { path, x, y, w, h, title, step, accent } = opts;
    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x, y, w, h,
      rectRadius: 0.14,
      line: { color: C.border, width: 1.2 },
      fill: { color: "FFFFFF" },
      shadow: { type: "outer", blur: 8, offset: 3, angle: 45, color: "000000", opacity: 0.08 },
    });
    slide.addImage({
      path,
      x: x + 0.07,
      y: y + 0.07,
      w: w - 0.14,
      h: h - 0.42,
    });
    slide.addShape(pptx.shapes.RECTANGLE, {
      x: x + 0.12, y: y + h - 0.33, w: w - 0.24, h: 0.21,
      line: { color: C.surface, transparency: 100 },
      fill: { color: "FFFFFF", transparency: 5 },
    });
    slide.addShape(pptx.shapes.OVAL, {
      x: x + 0.18, y: y + h - 0.33, w: 0.24, h: 0.24,
      line: { color: accent, transparency: 100 },
      fill: { color: accent },
    });
    slide.addText(step, {
      x: x + 0.18, y: y + h - 0.33, w: 0.24, h: 0.24,
      fontFace: "Aptos", fontSize: 8, bold: true, color: "FFFFFF",
      align: "center", valign: "mid",
    });
    slide.addText(title, {
      x: x + 0.48, y: y + h - 0.34, w: w - 0.6, h: 0.24,
      fontFace: "Aptos", fontSize: 10.5, bold: true, color: C.text,
      valign: "mid",
    });
  };

  // Slide 1
  {
    const slide = pptx.addSlide();
    addBg(slide);
    addBrand(slide);
    addEyebrow(slide, "PROBLEM + PROJECT", 0.65, 1.05);

    slide.addText("Aperture", {
      x: 0.65, y: 1.5, w: 3.6, h: 0.6,
      fontFace: "Aptos Display", fontSize: 30, bold: true, color: C.text,
    });
    slide.addText("AI recruiting, without\nmanual drag.", {
      x: 0.65, y: 2.0, w: 5.8, h: 1.2,
      fontFace: "Aptos Display", fontSize: 28, bold: true, color: C.text,
      breakLine: true,
    });
    slide.addText(
      "Hiring teams drown in screening, scheduling, and scattered decision-making. Aperture centralizes role setup, pipeline visibility, and AI interviews into one clean workflow.",
      {
        x: 0.65, y: 3.25, w: 5.55, h: 0.95,
        fontFace: "Aptos", fontSize: 13.2, color: C.text2, breakLine: true,
        margin: 0,
      }
    );

    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 0.65, y: 0.32 + 6.08, w: 3.2, h: 0.62,
      rectRadius: 0.14,
      line: { color: C.border, width: 1 },
      fill: { color: "FFFFFF" },
    });
    slide.addText(`Presented by ${presenterName}`, {
      x: 0.9, y: 6.45, w: 2.6, h: 0.18,
      fontFace: "Aptos", fontSize: 11.5, bold: true, color: C.text,
    });
    slide.addText("Founder presentation · 4 slide overview", {
      x: 0.9, y: 6.67, w: 2.6, h: 0.16,
      fontFace: "Aptos", fontSize: 9.5, color: C.text3,
    });

    let py = 4.35;
    problemPoints.forEach((point, idx) => {
      slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
        x: 0.68, y: py, w: 5.45, h: 0.5,
        rectRadius: 0.12,
        line: { color: idx === 2 ? C.green : C.border, width: 1 },
        fill: { color: idx === 2 ? C.greenSoft : "FFFFFF" },
      });
      slide.addShape(pptx.shapes.OVAL, {
        x: 0.87, y: py + 0.12, w: 0.18, h: 0.18,
        line: { color: idx === 2 ? C.green : C.blue, transparency: 100 },
        fill: { color: idx === 2 ? C.green : C.blue },
      });
      slide.addText(point, {
        x: 1.12, y: py + 0.08, w: 4.7, h: 0.26,
        fontFace: "Aptos", fontSize: 10.3, color: C.text2,
      });
      py += 0.6;
    });

    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 6.65, y: 1.1, w: 6.15, h: 5.9,
      rectRadius: 0.2,
      line: { color: C.border, width: 1.2 },
      fill: { color: "FFFFFF" },
      shadow: { type: "outer", blur: 12, offset: 4, angle: 45, color: "000000", opacity: 0.1 },
    });
    slide.addImage({
      path: ASSETS.dashboard,
      x: 6.78, y: 1.22, w: 5.89, h: 5.64,
    });
    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 7.0, y: 0.78, w: 2.45, h: 0.42,
      rectRadius: 0.18,
      line: { color: C.blue, transparency: 100 },
      fill: { color: C.blue },
    });
    slide.addText("Real recruiter dashboard", {
      x: 7.0, y: 0.78, w: 2.45, h: 0.42,
      fontFace: "Aptos", fontSize: 10, bold: true, color: "FFFFFF",
      align: "center", valign: "mid",
    });
  }

  // Slide 2
  {
    const slide = pptx.addSlide();
    addBg(slide);
    addBrand(slide);
    addEyebrow(slide, "EXACT PRODUCT JOURNEY", 0.65, 0.98);
    slide.addText("How users move through Aperture", {
      x: 0.65, y: 1.35, w: 6.2, h: 0.5,
      fontFace: "Aptos Display", fontSize: 26, bold: true, color: C.text,
    });
    slide.addText(
      "These are real product screens. Workflow: create role, watch live dashboard, work candidate pipeline, then run structured AI interviews.",
      {
        x: 0.65, y: 1.83, w: 7.1, h: 0.55,
        fontFace: "Aptos", fontSize: 12.5, color: C.text2, breakLine: true,
      }
    );

    addImageFrame(slide, {
      path: ASSETS.createRole,
      x: 0.7, y: 2.45, w: 5.9, h: 2.05,
      title: "Create role",
      step: "1",
      accent: C.blue,
    });
    addImageFrame(slide, {
      path: ASSETS.dashboard,
      x: 6.78, y: 2.45, w: 5.85, h: 2.05,
      title: "Dashboard overview",
      step: "2",
      accent: C.green,
    });
    addImageFrame(slide, {
      path: ASSETS.pipeline,
      x: 0.7, y: 4.78, w: 7.1, h: 2.0,
      title: "Pipeline operations",
      step: "3",
      accent: C.amber,
    });
    addImageFrame(slide, {
      path: ASSETS.interview,
      x: 8.0, y: 4.78, w: 4.63, h: 2.0,
      title: "AI interview room",
      step: "4",
      accent: C.blue2,
    });

  }

  // Slide 3
  {
    const slide = pptx.addSlide();
    addBg(slide);
    addBrand(slide);
    addEyebrow(slide, "TOOLS + BUILD STORY", 0.65, 0.98);
    slide.addText("Tech stack and how Codex built it", {
      x: 0.65, y: 1.35, w: 7.0, h: 0.5,
      fontFace: "Aptos Display", fontSize: 26, bold: true, color: C.text,
    });
    slide.addText(
      "Aperture combines realtime web app infrastructure, AI scoring, voice interviews, and automation. Codex handled deck assembly and delivery end-to-end.",
      {
        x: 0.65, y: 1.83, w: 7.2, h: 0.55,
        fontFace: "Aptos", fontSize: 12.5, color: C.text2,
      }
    );

    const gridX = 0.65;
    const gridY = 2.55;
    const cardW = 2.25;
    const cardH = 1.28;
    const gapX = 0.18;
    const gapY = 0.18;

    stackCards.forEach((card, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const x = gridX + col * (cardW + gapX);
      const y = gridY + row * (cardH + gapY);
      slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
        x, y, w: cardW, h: cardH,
        rectRadius: 0.12,
        line: { color: C.border, width: 1 },
        fill: { color: "FFFFFF" },
        shadow: { type: "outer", blur: 5, offset: 2, angle: 45, color: "000000", opacity: 0.05 },
      });
      slide.addText(card.title, {
        x: x + 0.16, y: y + 0.13, w: 1.9, h: 0.18,
        fontFace: "Aptos", fontSize: 9.5, bold: true, color: C.blue,
      });
      slide.addText(card.body, {
        x: x + 0.16, y: y + 0.37, w: 1.95, h: 0.22,
        fontFace: "Aptos", fontSize: 13, bold: true, color: C.text,
      });
      slide.addText(card.sub, {
        x: x + 0.16, y: y + 0.68, w: 1.95, h: 0.4,
        fontFace: "Aptos", fontSize: 9.1, color: C.text2, breakLine: true,
      });
    });

    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 7.75, y: 2.55, w: 4.9, h: 4.15,
      rectRadius: 0.16,
      line: { color: C.border, width: 1.1 },
      fill: { color: "FFFFFF" },
      shadow: { type: "outer", blur: 8, offset: 3, angle: 45, color: "000000", opacity: 0.07 },
    });
    slide.addText("Codex contribution", {
      x: 8.02, y: 2.78, w: 2.6, h: 0.25,
      fontFace: "Aptos", fontSize: 11, bold: true, color: C.blue,
    });
    slide.addText("End-to-end build support inside repo", {
      x: 8.02, y: 3.05, w: 3.6, h: 0.2,
      fontFace: "Aptos", fontSize: 14, bold: true, color: C.text,
    });

    let y = 3.45;
    codexSteps.forEach((step, idx) => {
      slide.addShape(pptx.shapes.OVAL, {
        x: 8.02, y: y + 0.03, w: 0.24, h: 0.24,
        line: { color: idx === 3 ? C.green : C.blue, transparency: 100 },
        fill: { color: idx === 3 ? C.green : C.blue },
      });
      slide.addText(String(idx + 1), {
        x: 8.02, y: y + 0.03, w: 0.24, h: 0.24,
        fontFace: "Aptos", fontSize: 8, bold: true, color: "FFFFFF",
        align: "center", valign: "mid",
      });
      slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
        x: 8.4, y, w: 3.9, h: 0.56,
        rectRadius: 0.12,
        line: { color: C.border, width: 1 },
        fill: { color: idx === 3 ? C.greenSoft : C.surfaceAlt },
      });
      slide.addText(step, {
        x: 8.58, y: y + 0.11, w: 3.5, h: 0.28,
        fontFace: "Aptos", fontSize: 10.1, color: C.text2, breakLine: true,
      });
      if (idx < codexSteps.length - 1) {
        slide.addShape(pptx.shapes.LINE, {
          x1: 8.14, y1: y + 0.3, x2: 8.14, y2: y + 0.74,
          line: { color: C.blueSoft2, width: 1.5, beginArrowType: "none", endArrowType: "none" },
        });
      }
      y += 0.78;
    });
  }

  // Slide 4
  {
    const slide = pptx.addSlide();
    addBg(slide);
    addBrand(slide);
    addEyebrow(slide, "TARGET AUDIENCE", 0.65, 0.98);
    slide.addText("Who will use Aperture", {
      x: 0.65, y: 1.35, w: 5.8, h: 0.5,
      fontFace: "Aptos Display", fontSize: 26, bold: true, color: C.text,
    });
    slide.addText(
      "Aperture fits teams that need better hiring throughput, better screening signal, and less manual coordination.",
      {
        x: 0.65, y: 1.83, w: 6.0, h: 0.5,
        fontFace: "Aptos", fontSize: 12.5, color: C.text2,
      }
    );

    const cardPositions = [
      [0.7, 2.6],
      [3.8, 2.6],
      [0.7, 4.45],
      [3.8, 4.45],
    ];

    audiences.forEach((aud, idx) => {
      const [x, y] = cardPositions[idx];
      slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
        x, y, w: 2.8, h: 1.45,
        rectRadius: 0.14,
        line: { color: C.border, width: 1 },
        fill: { color: "FFFFFF" },
        shadow: { type: "outer", blur: 5, offset: 2, angle: 45, color: "000000", opacity: 0.05 },
      });
      slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
        x: x + 0.16, y: y + 0.16, w: 0.62, h: 0.24,
        rectRadius: 0.12,
        line: { color: C.blue, transparency: 100 },
        fill: { color: C.blueSoft },
      });
      slide.addText(`0${idx + 1}`, {
        x: x + 0.16, y: y + 0.16, w: 0.62, h: 0.24,
        fontFace: "Aptos", fontSize: 8.5, bold: true, color: C.blue,
        align: "center", valign: "mid",
      });
      slide.addText(aud.title, {
        x: x + 0.16, y: y + 0.52, w: 2.35, h: 0.22,
        fontFace: "Aptos", fontSize: 13.2, bold: true, color: C.text,
      });
      slide.addText(aud.body, {
        x: x + 0.16, y: y + 0.82, w: 2.35, h: 0.42,
        fontFace: "Aptos", fontSize: 9.5, color: C.text2, breakLine: true,
      });
    });

    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 7.15, y: 2.2, w: 5.55, h: 4.45,
      rectRadius: 0.18,
      line: { color: C.border, width: 1.2 },
      fill: { color: "FFFFFF" },
      shadow: { type: "outer", blur: 10, offset: 3, angle: 45, color: "000000", opacity: 0.08 },
    });
    slide.addImage({
      path: ASSETS.pipeline,
      x: 7.28, y: 2.33, w: 5.29, h: 3.5,
    });
    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 7.5, y: 5.97, w: 4.7, h: 0.42,
      rectRadius: 0.14,
      line: { color: C.border, width: 1 },
      fill: { color: C.surfaceAlt },
    });
    slide.addText("Best fit: teams hiring across multiple roles, stages, and interview loads.", {
      x: 7.72, y: 6.1, w: 4.3, h: 0.16,
      fontFace: "Aptos", fontSize: 9.8, color: C.text2,
    });
  }

  await pptx.writeFile({ fileName: OUT_PPTX });
}

async function generatePdf() {
  const html = buildHtml();
  const { chromium } = await import("playwright-core");

  const chromePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  if (!fs.existsSync(chromePath)) {
    throw new Error("Google Chrome not found for PDF generation.");
  }

  const browser = await chromium.launch({
    executablePath: chromePath,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.pdf({
    path: OUT_PDF,
    width: "13.33in",
    height: "7.5in",
    printBackground: true,
    margin: { top: "0", right: "0", bottom: "0", left: "0" },
  });
  await browser.close();
}

function buildHtml() {
  const dashboard = dataUri(ASSETS.dashboard);
  const pipeline = dataUri(ASSETS.pipeline);
  const createRole = dataUri(ASSETS.createRole);
  const interview = dataUri(ASSETS.interview);

  const problemHtml = problemPoints
    .map((point, idx) => {
      const tone = idx === 2 ? "good" : "";
      return `<div class="bullet ${tone}"><span></span><p>${point}</p></div>`;
    })
    .join("");

  const stackHtml = stackCards
    .map(
      (card) => `
      <div class="stack-card">
        <div class="stack-kicker">${card.title}</div>
        <h4>${card.body}</h4>
        <p>${card.sub}</p>
      </div>`
    )
    .join("");

  const codexHtml = codexSteps
    .map(
      (step, idx) => `
      <div class="codex-row ${idx === codexSteps.length - 1 ? "done" : ""}">
        <div class="dot">${idx + 1}</div>
        <div class="codex-copy">${step}</div>
      </div>`
    )
    .join("");

  const audienceHtml = audiences
    .map(
      (aud, idx) => `
      <div class="aud-card">
        <div class="aud-num">0${idx + 1}</div>
        <h4>${aud.title}</h4>
        <p>${aud.body}</p>
      </div>`
    )
    .join("");

  return `<!doctype html>
  <html>
    <head>
      <meta charset="utf-8" />
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

        :root {
          --bg: #${C.bg};
          --surface: #${C.surface};
          --surface-alt: #${C.surfaceAlt};
          --border: #${C.border};
          --text: #${C.text};
          --text2: #${C.text2};
          --text3: #${C.text3};
          --blue: #${C.blue};
          --blue2: #${C.blue2};
          --blue-soft: #${C.blueSoft};
          --blue-soft2: #${C.blueSoft2};
          --green: #${C.green};
          --green-soft: #${C.greenSoft};
          --amber: #${C.amber};
          --amber-soft: #${C.amberSoft};
        }

        * { box-sizing: border-box; margin: 0; padding: 0; }
        html, body { background: var(--bg); font-family: 'Plus Jakarta Sans', system-ui, sans-serif; }
        body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }

        .slide {
          width: 13.33in;
          height: 7.5in;
          position: relative;
          overflow: hidden;
          background:
            linear-gradient(rgba(233,238,245,.55) 1px, transparent 1px),
            linear-gradient(90deg, rgba(233,238,245,.55) 1px, transparent 1px),
            var(--bg);
          background-size: .72in .72in, .72in .72in, auto;
          page-break-after: always;
        }
        .slide:last-child { page-break-after: auto; }
        .slide::before {
          content: '';
          position: absolute;
          right: 1.1in;
          top: .3in;
          width: 3.6in;
          height: 3.6in;
          border-radius: 50%;
          background: ${rgba(C.blueSoft2, 0.42)};
          filter: blur(2px);
        }
        .slide::after {
          content: '';
          position: absolute;
          right: 1.55in;
          top: .75in;
          width: 2.7in;
          height: 2.7in;
          border-radius: 50%;
          background: ${rgba(C.blueSoft, 0.75)};
        }
        .brand {
          position: absolute;
          left: .45in;
          top: .32in;
          display: flex;
          align-items: center;
          gap: 10px;
          z-index: 3;
        }
        .brand-mark {
          width: 30px;
          height: 30px;
          border-radius: 8px;
          background: var(--blue);
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 800;
          font-size: 14px;
        }
        .brand-name {
          font-size: 16px;
          font-weight: 700;
          color: var(--text);
        }
        .eyebrow {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: var(--blue-soft);
          color: var(--blue);
          border-radius: 999px;
          padding: 7px 14px;
          font-size: 8.5px;
          letter-spacing: 1.5px;
          font-weight: 800;
          text-transform: uppercase;
        }
        .frame {
          position: absolute;
          border: 1px solid var(--border);
          background: var(--surface);
          border-radius: 18px;
          box-shadow: 0 18px 40px rgba(15,23,42,.08), 0 3px 10px rgba(15,23,42,.04);
          overflow: hidden;
          z-index: 2;
        }
        .frame img {
          width: 100%;
          height: calc(100% - 34px);
          object-fit: cover;
          display: block;
        }
        .frame-cap {
          height: 34px;
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 0 14px;
          font-size: 10px;
          font-weight: 700;
          color: var(--text);
          background: rgba(255,255,255,.98);
        }
        .frame-cap .cap-num {
          width: 18px;
          height: 18px;
          border-radius: 50%;
          color: white;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 8px;
          font-weight: 800;
        }

        .s1-left { position: absolute; left: .65in; top: 1.05in; width: 5.2in; z-index: 3; }
        .s1-left h1 { font-size: 30px; color: var(--text); font-weight: 800; margin-top: .38in; }
        .s1-left h2 { font-size: 28px; line-height: 1.08; color: var(--text); font-weight: 800; margin-top: .08in; }
        .s1-left .sub { font-size: 13.2px; line-height: 1.6; color: var(--text2); margin-top: .25in; }
        .bullets { display: flex; flex-direction: column; gap: 10px; margin-top: .35in; }
        .bullet {
          display: flex;
          align-items: center;
          gap: 12px;
          background: white;
          border: 1px solid var(--border);
          border-radius: 14px;
          padding: 12px 14px;
        }
        .bullet.good { background: var(--green-soft); }
        .bullet span {
          width: 9px; height: 9px; border-radius: 50%; background: var(--blue); flex: 0 0 auto;
        }
        .bullet.good span { background: var(--green); }
        .bullet p { font-size: 10.3px; line-height: 1.45; color: var(--text2); }
        .presenter {
          margin-top: .36in;
          width: 3.15in;
          background: white;
          border: 1px solid var(--border);
          border-radius: 14px;
          padding: 12px 14px;
        }
        .presenter strong { display: block; font-size: 11.5px; color: var(--text); }
        .presenter span { display: block; font-size: 9.5px; color: var(--text3); margin-top: 4px; }
        .s1-shot { right: .55in; top: 1.1in; width: 6.15in; height: 5.9in; }
        .s1-pill {
          position: absolute;
          right: 3.9in;
          top: .78in;
          background: var(--blue);
          color: white;
          border-radius: 999px;
          padding: 10px 18px;
          font-size: 10px;
          font-weight: 800;
          z-index: 4;
        }

        .s2-head { position: absolute; left: .65in; top: .98in; width: 7.2in; z-index: 3; }
        .s2-head h1, .s3-head h1, .s4-head h1 { font-size: 26px; color: var(--text); font-weight: 800; margin-top: .28in; }
        .s2-head p, .s3-head p, .s4-head p { font-size: 12.5px; line-height: 1.6; color: var(--text2); margin-top: .16in; }
        .s2-a { left: .7in; top: 2.45in; width: 5.9in; height: 2.05in; }
        .s2-b { left: 6.78in; top: 2.45in; width: 5.85in; height: 2.05in; }
        .s2-c { left: .7in; top: 4.78in; width: 7.1in; height: 2in; }
        .s2-d { left: 8in; top: 4.78in; width: 4.63in; height: 2in; }
        .flow {
          position: absolute;
          z-index: 4;
          stroke: var(--blue);
          stroke-width: 3;
          fill: none;
          stroke-linecap: round;
          stroke-linejoin: round;
        }

        .s3-head { position: absolute; left: .65in; top: .98in; width: 7.2in; z-index: 3; }
        .stack-grid {
          position: absolute;
          left: .65in;
          top: 2.55in;
          width: 6.95in;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 12px;
          z-index: 3;
        }
        .stack-card {
          background: white;
          border: 1px solid var(--border);
          border-radius: 14px;
          padding: 14px 14px 12px;
          box-shadow: 0 10px 26px rgba(15,23,42,.05);
        }
        .stack-kicker { font-size: 9.5px; font-weight: 800; color: var(--blue); }
        .stack-card h4 { font-size: 13px; line-height: 1.3; color: var(--text); margin-top: 8px; }
        .stack-card p { font-size: 9.1px; line-height: 1.45; color: var(--text2); margin-top: 10px; }
        .codex {
          position: absolute;
          right: .68in;
          top: 2.55in;
          width: 4.9in;
          height: 4.15in;
          background: white;
          border: 1px solid var(--border);
          border-radius: 16px;
          box-shadow: 0 18px 40px rgba(15,23,42,.07);
          padding: .24in;
          z-index: 3;
        }
        .codex h3 { font-size: 11px; color: var(--blue); font-weight: 800; }
        .codex h4 { font-size: 14px; color: var(--text); font-weight: 800; margin-top: 10px; }
        .codex-list { margin-top: .26in; display: flex; flex-direction: column; gap: 12px; position: relative; }
        .codex-list::before {
          content: '';
          position: absolute;
          left: 9px;
          top: 10px;
          bottom: 12px;
          width: 2px;
          background: var(--blue-soft2);
        }
        .codex-row { display: flex; align-items: center; gap: 12px; position: relative; z-index: 1; }
        .codex-row.done .dot { background: var(--green); }
        .dot {
          width: 18px; height: 18px; border-radius: 50%;
          background: var(--blue); color: white; font-size: 8px; font-weight: 800;
          display: flex; align-items: center; justify-content: center; flex: 0 0 auto;
        }
        .codex-copy {
          flex: 1;
          background: #${C.surfaceAlt};
          border: 1px solid var(--border);
          border-radius: 12px;
          padding: 12px 14px;
          font-size: 10.1px;
          line-height: 1.45;
          color: var(--text2);
        }
        .codex-row.done .codex-copy { background: var(--green-soft); }

        .s4-head { position: absolute; left: .65in; top: .98in; width: 6.1in; z-index: 3; }
        .aud-grid {
          position: absolute;
          left: .7in;
          top: 2.6in;
          width: 5.9in;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 18px;
          z-index: 3;
        }
        .aud-card {
          background: white;
          border: 1px solid var(--border);
          border-radius: 14px;
          padding: 16px 16px 14px;
          box-shadow: 0 10px 26px rgba(15,23,42,.05);
          min-height: 1.45in;
        }
        .aud-num {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 42px;
          height: 20px;
          padding: 0 12px;
          border-radius: 999px;
          background: var(--blue-soft);
          color: var(--blue);
          font-size: 8.5px;
          font-weight: 800;
        }
        .aud-card h4 { font-size: 13.2px; color: var(--text); margin-top: 12px; }
        .aud-card p { font-size: 9.5px; line-height: 1.5; color: var(--text2); margin-top: 12px; }
        .s4-shot { right: .63in; top: 2.2in; width: 5.55in; height: 4.45in; }
        .s4-note {
          position: absolute;
          right: 1.1in;
          bottom: 1.05in;
          width: 4.7in;
          background: #${C.surfaceAlt};
          border: 1px solid var(--border);
          border-radius: 12px;
          padding: 10px 14px;
          font-size: 9.8px;
          color: var(--text2);
          z-index: 4;
        }
      </style>
    </head>
    <body>
      <section class="slide">
        <div class="brand"><div class="brand-mark">A</div><div class="brand-name">Aperture</div></div>
        <div class="s1-left">
          <div class="eyebrow">PROBLEM + PROJECT</div>
          <h1>Aperture</h1>
          <h2>AI recruiting, without<br>manual drag.</h2>
          <p class="sub">Hiring teams drown in screening, scheduling, and scattered decision-making. Aperture centralizes role setup, pipeline visibility, and AI interviews into one clean workflow.</p>
          <div class="bullets">${problemHtml}</div>
          <div class="presenter"><strong>Presented by ${presenterName}</strong><span>Founder presentation · 4 slide overview</span></div>
        </div>
        <div class="s1-pill">Real recruiter dashboard</div>
        <div class="frame s1-shot">
          <img src="${dashboard}" />
        </div>
      </section>

      <section class="slide">
        <div class="brand"><div class="brand-mark">A</div><div class="brand-name">Aperture</div></div>
        <div class="s2-head">
          <div class="eyebrow">EXACT PRODUCT JOURNEY</div>
          <h1>How users move through Aperture</h1>
          <p>These are real product screens. Workflow: create role, watch live dashboard, work candidate pipeline, then run structured AI interviews.</p>
        </div>

        <div class="frame s2-a">
          <img src="${createRole}" />
          <div class="frame-cap"><span class="cap-num" style="background:var(--blue)">1</span>Create role</div>
        </div>
        <div class="frame s2-b">
          <img src="${dashboard}" />
          <div class="frame-cap"><span class="cap-num" style="background:var(--green)">2</span>Dashboard overview</div>
        </div>
        <div class="frame s2-c">
          <img src="${pipeline}" />
          <div class="frame-cap"><span class="cap-num" style="background:var(--amber)">3</span>Pipeline operations</div>
        </div>
        <div class="frame s2-d">
          <img src="${interview}" />
          <div class="frame-cap"><span class="cap-num" style="background:var(--blue2)">4</span>AI interview room</div>
        </div>
      </section>

      <section class="slide">
        <div class="brand"><div class="brand-mark">A</div><div class="brand-name">Aperture</div></div>
        <div class="s3-head">
          <div class="eyebrow">TOOLS + BUILD STORY</div>
          <h1>Tech stack and how Codex built it</h1>
          <p>Aperture combines realtime web app infrastructure, AI scoring, voice interviews, and automation. Codex handled deck assembly and delivery end-to-end.</p>
        </div>
        <div class="stack-grid">${stackHtml}</div>
        <div class="codex">
          <h3>Codex contribution</h3>
          <h4>End-to-end build support inside repo</h4>
          <div class="codex-list">${codexHtml}</div>
        </div>
      </section>

      <section class="slide">
        <div class="brand"><div class="brand-mark">A</div><div class="brand-name">Aperture</div></div>
        <div class="s4-head">
          <div class="eyebrow">TARGET AUDIENCE</div>
          <h1>Who will use Aperture</h1>
          <p>Aperture fits teams that need better hiring throughput, better screening signal, and less manual coordination.</p>
        </div>
        <div class="aud-grid">${audienceHtml}</div>
        <div class="frame s4-shot"><img src="${pipeline}" /></div>
        <div class="s4-note">Best fit: teams hiring across multiple roles, stages, and interview loads.</div>
      </section>
    </body>
  </html>`;
}

async function main() {
  await generatePptx();
  await generatePdf();
  console.log(`PPTX: ${OUT_PPTX}`);
  console.log(`PDF: ${OUT_PDF}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
