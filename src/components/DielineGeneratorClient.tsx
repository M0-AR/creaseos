"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import DielineGenerator from "@/components/DielineGenerator";
import { STRUCTURES, getBoard, getStructure, type Dims } from "@/lib/engine";

function first(value: string | null): string | undefined {
  return value ?? undefined;
}

function parseDims(params: URLSearchParams): Dims | undefined {
  const L = Number(first(params.get("L")));
  const W = Number(first(params.get("W")));
  const H = Number(first(params.get("H")));
  if (![L, W, H].every((v) => Number.isFinite(v) && v > 0)) return undefined;
  return { L, W, H };
}

function Inner() {
  const params = useSearchParams();
  const styleParam = first(params.get("style"));
  const boardParam = first(params.get("board"));
  const structure = (styleParam && getStructure(styleParam)) || STRUCTURES[0];
  const boardId =
    boardParam && structure.materials.includes(boardParam) ? boardParam : structure.materials[0];
  const dims = parseDims(params);

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">
            Tool · Dieline generator
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {structure.name}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted">
            {structure.blurb} Board: {getBoard(boardId).name}.
          </p>
        </div>
        <p className="text-xs text-muted">
          Cut = red solid · Crease = blue dashed · 1 unit = 1 mm
        </p>
      </div>
      <DielineGenerator
        initialStyleId={structure.id}
        initialBoardId={boardId}
        initialDims={dims}
      />
    </main>
  );
}

export default function DielineGeneratorClient() {
  return (
    <Suspense fallback={<p className="mx-auto w-full max-w-7xl px-4 py-10 text-sm text-muted sm:px-6">Loading generator…</p>}>
      <Inner />
    </Suspense>
  );
}
