"use client";

import { useId, useState } from "react";

interface FilePickerProps {
  /** Accessible name of the file field, e.g. "Logo image". */
  label: string;
  accept: string;
  onFile: (file: File | undefined) => void;
  buttonLabel?: string;
  className?: string;
}

/**
 * A file field whose button and status text are part of the page, so they follow the
 * interface language (a native file input shows the browser's language instead).
 */
export default function FilePicker({ label, accept, onFile, buttonLabel = "Choose file", className }: FilePickerProps) {
  const id = useId();
  const [name, setName] = useState<string | null>(null);
  return (
    <div className={`flex min-w-0 flex-wrap items-center gap-2 ${className ?? ""}`}>
      <input
        id={id}
        type="file"
        accept={accept}
        aria-label={label}
        className="peer sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          setName(file?.name ?? null);
          onFile(file);
          e.target.value = "";
        }}
      />
      <label
        htmlFor={id}
        className="cursor-pointer rounded-full bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand-dark transition hover:bg-brand/15 peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40"
      >
        {buttonLabel}
      </label>
      {name ? (
        <span className="min-w-0 truncate text-xs text-ink" data-no-i18n="true">
          {name}
        </span>
      ) : (
        <span className="text-xs text-muted">No file chosen</span>
      )}
    </div>
  );
}
