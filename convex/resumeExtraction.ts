"use node";

import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";

type PdfParse = (buffer: Buffer) => Promise<{ text: string }>;
type PdfParseModule = PdfParse | { default?: PdfParse };

export const extractResumeText = internalAction({
  args: {
    resumeFileId: v.id("resumeFiles")
  },
  handler: async (ctx, args) => {
    const file = await ctx.runQuery(internal.resumeExtractionHelpers.getResumeFile, {
      resumeFileId: args.resumeFileId
    });
    if (!file || !file.storageId) return;

    const blob = await ctx.storage.get(file.storageId);
    if (!blob) return;

    const buffer = Buffer.from(await blob.arrayBuffer());
    let text = "";

    if (file.mimeType === "application/pdf") {
      const pdfParseModule = await import("pdf-parse") as unknown as PdfParseModule;
      const pdfParse = typeof pdfParseModule === "function" ? pdfParseModule : pdfParseModule.default;
      if (!pdfParse) throw new Error("pdf-parse module did not expose a parser");
      const result = await pdfParse(buffer);
      text = result.text;
    } else {
      text = buffer.toString("utf-8");
    }

    await ctx.runMutation(internal.resumeExtractionHelpers.saveExtractedText, {
      resumeFileId: args.resumeFileId,
      extractedText: text
    });
  }
});
