"use client";

import { useState } from "react";
import { ChunkingStrategy } from "@/lib/types";

interface GuideRow {
  goal: string;
  recommendationLabel: string;
  strategy: ChunkingStrategy;
  howItWorks: string;
}

const GUIDE_ROWS: GuideRow[] = [
  {
    goal: "Fast prototyping",
    recommendationLabel: "Fixed-size with overlap",
    strategy: "fixed",
    howItWorks:
      "Slices raw characters into equal windows with a small overlap. Cheapest to compute and easiest to reason about — no document structure awareness needed, good enough to get a demo running.",
  },
  {
    goal: "Conversational assistant",
    recommendationLabel: "Sentence-based or Hybrid",
    strategy: "sentence",
    howItWorks:
      "Sentence-based keeps whole thoughts together so answers aren't cut off mid-sentence. Hybrid adds document-structure awareness on top when the source has real formatting.",
  },
  {
    goal: "Technical documentation",
    recommendationLabel: "Hierarchical + section-based",
    strategy: "hierarchical",
    howItWorks:
      "Section-based splitting gives parent chunks that map to real doc sections (headers, then paragraphs). Hierarchical indexes small child chunks inside each section for precise search, while still grounding answers in the full section — this tool's Hierarchical strategy already section-splits its parents.",
  },
  {
    goal: "Research or legal corpus",
    recommendationLabel: "Hierarchical + semantic",
    strategy: "hierarchical",
    howItWorks:
      "Semantic grouping breaks chunks on topic shifts instead of raw size, keeping retrieval precise in dense, jargon-heavy text. Hierarchical still grounds answers in the full parent section. Try Semantic and Hierarchical separately here to compare — this tool applies one strategy at a time.",
  },
  {
    goal: "Large-scale RAG system",
    recommendationLabel: "Hierarchical + dynamic + hybrid",
    strategy: "dynamic",
    howItWorks:
      "In production these combine: Hybrid keeps ingestion structure-aware and size-bounded, Hierarchical gives small-to-big retrieval, and Dynamic re-splits the region closest to each question for extra resolution exactly where it's needed. Try each one here individually to see its effect.",
  },
];

interface StrategyGuideProps {
  onSelectStrategy: (strategy: ChunkingStrategy) => void;
  activeStrategy: ChunkingStrategy;
}

export function StrategyGuide({ onSelectStrategy, activeStrategy }: StrategyGuideProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="text-xs font-medium text-accent hover:text-accent-hover"
      >
        {open ? "Hide strategy guide" : "Which strategy should I use?"} {open ? "▲" : "▾"}
      </button>
      {open && (
        <div className="mt-2 overflow-x-auto rounded-2xl border border-border">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-chunk-card">
                <th className="p-2.5 font-semibold text-foreground">Goal</th>
                <th className="p-2.5 font-semibold text-foreground">Recommendation</th>
                <th className="p-2.5 font-semibold text-foreground">How it works</th>
              </tr>
            </thead>
            <tbody>
              {GUIDE_ROWS.map((row) => (
                <tr key={row.goal} className="border-b border-border bg-white last:border-0">
                  <td className="w-32 p-2.5 align-top text-text-muted">{row.goal}</td>
                  <td className="w-48 p-2.5 align-top">
                    <button
                      type="button"
                      onClick={() => onSelectStrategy(row.strategy)}
                      className={`text-left font-medium underline decoration-dotted underline-offset-2 hover:text-accent-hover ${
                        activeStrategy === row.strategy ? "text-accent" : "text-foreground"
                      }`}
                    >
                      {row.recommendationLabel}
                    </button>
                  </td>
                  <td className="p-2.5 align-top leading-relaxed text-text-muted">{row.howItWorks}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
