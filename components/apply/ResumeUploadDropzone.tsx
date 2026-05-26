"use client";

import { useRef, useState, type DragEvent } from "react";
import { Icon } from "@/components/ui";

export function ResumeUploadDropzone({
  resumeFile,
  busy,
  onFileSelected,
}: {
  resumeFile: File | null;
  busy: boolean;
  onFileSelected: (file: File | null) => void;
}) {
  const [isDragging, setIsDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setIsDragging(false);
    onFileSelected(event.dataTransfer.files[0] ?? null);
  }

  return (
    <div className="field full">
      <label>Resume <span style={{ color: "var(--danger)" }}>*</span></label>
      <input
        ref={fileRef}
        type="file"
        accept=".pdf,.doc,.docx,.txt,application/pdf,text/plain"
        onChange={(event) => onFileSelected(event.target.files?.[0] ?? null)}
        style={{ display: "none" }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => fileRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        style={{
          width: "100%",
          minHeight: 118,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          border: `1.5px dashed ${isDragging ? "var(--primary)" : "var(--border)"}`,
          borderRadius: 10,
          background: isDragging ? "rgba(59, 130, 246, 0.08)" : "var(--surface)",
          color: "var(--text)",
          cursor: busy ? "default" : "pointer",
          fontFamily: "inherit",
          padding: 18,
          textAlign: "center",
          opacity: busy ? 0.65 : 1,
        }}
      >
        <Icon name="upload" size={24} />
        <span style={{ fontSize: 13, fontWeight: 600 }}>
          {resumeFile ? resumeFile.name : "Drop resume here or click to upload"}
        </span>
        <span className="muted" style={{ fontSize: 11 }}>
          PDF preferred. Used for screening.
        </span>
      </button>
      {resumeFile && (
        <p className="muted" style={{ fontSize: 11, marginTop: 8 }}>
          {(resumeFile.size / 1024 / 1024).toFixed(2)} MB
        </p>
      )}
    </div>
  );
}
