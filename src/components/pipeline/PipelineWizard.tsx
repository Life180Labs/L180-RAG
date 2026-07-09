"use client";

import { useEffect, useMemo, useState } from "react";
import { ProgressSidebar } from "@/components/pipeline/ProgressSidebar";
import { ChunkStep } from "@/components/pipeline/steps/ChunkStep";
import { EmbedStep } from "@/components/pipeline/steps/EmbedStep";
import { StoreStep } from "@/components/pipeline/steps/StoreStep";
import { QueryStep } from "@/components/pipeline/steps/QueryStep";
import { RetrieveStep } from "@/components/pipeline/steps/RetrieveStep";
import { ComposeStep } from "@/components/pipeline/steps/ComposeStep";
import { GenerateStep } from "@/components/pipeline/steps/GenerateStep";
import {
  Chunk,
  ChunkingParams,
  ChunkingStrategy,
  ComposedPrompt,
  DynamicRefinement,
  EmbeddedChunk,
  EvaluationResult,
  RetrievedChunk,
  StepId,
  StepStatus,
} from "@/lib/types";
import {
  DEFAULT_CHILD_CHUNK_SIZE,
  DEFAULT_CHILD_OVERLAP,
  DEFAULT_CHUNK_SIZE,
  DEFAULT_OVERLAP,
  DEFAULT_PARENT_CHUNK_SIZE,
  DEFAULT_SEMANTIC_THRESHOLD,
  DEFAULT_SENTENCE_OVERLAP,
  DEFAULT_TOP_K,
} from "@/lib/constants";

interface StoreSummary {
  storedCount: number;
  dims: number;
}

async function callStep<TRes>(url: string, body: unknown): Promise<TRes> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? "Request failed");
  }
  return data as TRes;
}

export function PipelineWizard() {
  // step 1
  const [sourceText, setSourceText] = useState("");
  const [strategy, setStrategy] = useState<ChunkingStrategy>("fixed");
  const [params, setParams] = useState<ChunkingParams>({
    chunkSize: DEFAULT_CHUNK_SIZE,
    overlap: DEFAULT_OVERLAP,
    sentenceOverlap: DEFAULT_SENTENCE_OVERLAP,
    semanticThreshold: DEFAULT_SEMANTIC_THRESHOLD,
    parentChunkSize: DEFAULT_PARENT_CHUNK_SIZE,
    childChunkSize: DEFAULT_CHILD_CHUNK_SIZE,
    childOverlap: DEFAULT_CHILD_OVERLAP,
  });
  const [chunks, setChunks] = useState<Chunk[] | null>(null);
  const [parentChunks, setParentChunks] = useState<Chunk[] | null>(null);

  // step 2
  const [embeddedChunks, setEmbeddedChunks] = useState<EmbeddedChunk[] | null>(null);
  const [topTerms, setTopTerms] = useState<Record<string, [string, number][]>>({});

  // step 3
  const [storeSummary, setStoreSummary] = useState<StoreSummary | null>(null);

  // step 4
  const [question, setQuestion] = useState("");
  const [questionAsked, setQuestionAsked] = useState<string | null>(null);
  const [dynamicRefinement, setDynamicRefinement] = useState<DynamicRefinement | null>(null);

  // step 5
  const [topK, setTopK] = useState(DEFAULT_TOP_K);
  const [retrieved, setRetrieved] = useState<RetrievedChunk[] | null>(null);

  // step 6
  const [composedPrompt, setComposedPrompt] = useState<ComposedPrompt | null>(null);

  // step 7
  const [answer, setAnswer] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);

  const [busy, setBusy] = useState<Record<StepId, boolean>>({
    1: false,
    2: false,
    3: false,
    4: false,
    5: false,
    6: false,
    7: false,
  });
  const [errors, setErrors] = useState<Record<StepId, string | null>>({
    1: null,
    2: null,
    3: null,
    4: null,
    5: null,
    6: null,
    7: null,
  });

  function setStepBusy(step: StepId, value: boolean) {
    setBusy((prev) => ({ ...prev, [step]: value }));
  }
  function setStepError(step: StepId, value: string | null) {
    setErrors((prev) => ({ ...prev, [step]: value }));
  }

  const statuses = useMemo<Record<StepId, StepStatus>>(() => {
    const status = (complete: boolean, unlocked: boolean): StepStatus =>
      complete ? "complete" : unlocked ? "active" : "locked";

    const s1 = status(chunks !== null, true);
    const s2 = status(embeddedChunks !== null, chunks !== null);
    const s3 = status(storeSummary !== null, embeddedChunks !== null);
    const s4 = status(questionAsked !== null, storeSummary !== null);
    const s5 = status(retrieved !== null, questionAsked !== null);
    const s6 = status(composedPrompt !== null, retrieved !== null);
    const s7 = status(answer !== null, composedPrompt !== null);

    return { 1: s1, 2: s2, 3: s3, 4: s4, 5: s5, 6: s6, 7: s7 };
  }, [chunks, embeddedChunks, storeSummary, questionAsked, retrieved, composedPrompt, answer]);

  function updateParams(patch: Partial<ChunkingParams>) {
    setParams((prev) => ({ ...prev, ...patch }));
  }

  async function handleChunk() {
    setStepBusy(1, true);
    setStepError(1, null);
    try {
      const data = await callStep<{ chunks: Chunk[]; parentChunks: Chunk[] }>("/api/chunk", {
        text: sourceText,
        strategy,
        ...params,
      });
      setChunks(data.chunks);
      setParentChunks(data.parentChunks);
      // invalidate downstream steps if re-chunking
      setEmbeddedChunks(null);
      setStoreSummary(null);
      setQuestionAsked(null);
      setDynamicRefinement(null);
      setRetrieved(null);
      setComposedPrompt(null);
      setAnswer(null);
      setEvaluation(null);
    } catch (e) {
      setStepError(1, e instanceof Error ? e.message : "Chunking failed");
    } finally {
      setStepBusy(1, false);
    }
  }

  async function handleEmbed() {
    setStepBusy(2, true);
    setStepError(2, null);
    try {
      const data = await callStep<{
        embeddedChunks: EmbeddedChunk[];
        topTerms: Record<string, [string, number][]>;
      }>("/api/embed", {});
      setEmbeddedChunks(data.embeddedChunks);
      setTopTerms(data.topTerms);
    } catch (e) {
      setStepError(2, e instanceof Error ? e.message : "Embedding failed");
    } finally {
      setStepBusy(2, false);
    }
  }

  async function handleStore() {
    setStepBusy(3, true);
    setStepError(3, null);
    try {
      const data = await callStep<StoreSummary & { persistedAt: number }>(
        "/api/store",
        {}
      );
      setStoreSummary({ storedCount: data.storedCount, dims: data.dims });
    } catch (e) {
      setStepError(3, e instanceof Error ? e.message : "Saving to store failed");
    } finally {
      setStepBusy(3, false);
    }
  }

  async function handleAsk() {
    setStepBusy(4, true);
    setStepError(4, null);
    try {
      const data = await callStep<{ question: string; dynamicRefinement: DynamicRefinement | null }>(
        "/api/query",
        { question }
      );
      setQuestionAsked(data.question);
      setDynamicRefinement(data.dynamicRefinement);
      setRetrieved(null);
      setComposedPrompt(null);
      setAnswer(null);
      setEvaluation(null);
    } catch (e) {
      setStepError(4, e instanceof Error ? e.message : "Asking failed");
    } finally {
      setStepBusy(4, false);
    }
  }

  async function handleRetrieve(nextTopK?: number) {
    const k = nextTopK ?? topK;
    setStepBusy(5, true);
    setStepError(5, null);
    try {
      const data = await callStep<{ retrieved: RetrievedChunk[] }>("/api/retrieve", {
        topK: k,
      });
      setRetrieved(data.retrieved);
    } catch (e) {
      setStepError(5, e instanceof Error ? e.message : "Retrieval failed");
    } finally {
      setStepBusy(5, false);
    }
  }

  function handleTopKChange(value: number) {
    setTopK(value);
    if (questionAsked !== null) {
      void handleRetrieve(value);
    }
  }

  async function handleCompose() {
    setStepBusy(6, true);
    setStepError(6, null);
    try {
      const data = await callStep<ComposedPrompt>("/api/compose", {});
      setComposedPrompt(data);
    } catch (e) {
      setStepError(6, e instanceof Error ? e.message : "Composing prompt failed");
    } finally {
      setStepBusy(6, false);
    }
  }

  async function handleGenerate() {
    setStepBusy(7, true);
    setStepError(7, null);
    try {
      const data = await callStep<{ answer: string; evaluation: EvaluationResult | null }>(
        "/api/generate",
        {}
      );
      setAnswer(data.answer);
      setEvaluation(data.evaluation);
    } catch (e) {
      setStepError(7, e instanceof Error ? e.message : "Generation failed");
    } finally {
      setStepBusy(7, false);
    }
  }

  // a real browser load/refresh should start from a clean slate on the server too,
  // since client state always resets on mount and there is no client-side routing here
  useEffect(() => {
    void fetch("/api/reset", { method: "POST" });
  }, []);

  // auto-retrieve once a question has been asked
  useEffect(() => {
    if (questionAsked !== null && retrieved === null && !busy[5] && !errors[5]) {
      void handleRetrieve();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionAsked]);

  // auto-compose once retrieval completes
  useEffect(() => {
    if (retrieved !== null && composedPrompt === null && !busy[6] && !errors[6]) {
      void handleCompose();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retrieved]);

  return (
    <div className="mx-auto flex max-w-6xl gap-8 px-6 py-10">
      <aside className="w-40 shrink-0 pt-2">
        <ProgressSidebar statuses={statuses} />
      </aside>
      <main className="flex-1 space-y-4">
        <ChunkStep
          status={statuses[1]}
          busy={busy[1]}
          error={errors[1]}
          sourceText={sourceText}
          onSourceTextChange={setSourceText}
          strategy={strategy}
          onStrategyChange={setStrategy}
          params={params}
          onParamsChange={updateParams}
          onSubmit={handleChunk}
          chunks={chunks}
          parentChunks={parentChunks}
        />
        <EmbedStep
          status={statuses[2]}
          busy={busy[2]}
          error={errors[2]}
          embeddedChunks={embeddedChunks}
          topTerms={topTerms}
          onSubmit={handleEmbed}
        />
        <StoreStep
          status={statuses[3]}
          busy={busy[3]}
          error={errors[3]}
          summary={storeSummary}
          onSubmit={handleStore}
        />
        <QueryStep
          status={statuses[4]}
          busy={busy[4]}
          error={errors[4]}
          question={question}
          onQuestionChange={setQuestion}
          onSubmit={handleAsk}
          dynamicRefinement={dynamicRefinement}
        />
        <RetrieveStep
          status={statuses[5]}
          busy={busy[5]}
          error={errors[5]}
          topK={topK}
          onTopKChange={handleTopKChange}
          retrieved={retrieved}
        />
        <ComposeStep status={statuses[6]} error={errors[6]} composedPrompt={composedPrompt} />
        <GenerateStep
          status={statuses[7]}
          busy={busy[7]}
          error={errors[7]}
          answer={answer}
          evaluation={evaluation}
          onSubmit={handleGenerate}
        />
      </main>
    </div>
  );
}
