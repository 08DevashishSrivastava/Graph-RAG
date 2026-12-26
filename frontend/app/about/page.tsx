export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[rgba(233,226,211,0.14)] px-6 md:px-12 py-14">
        <div className="nr-label mb-3">08 · System Manifesto</div>
        <h1 className="nr-serif font-light text-[clamp(3rem,7vw,6.2rem)] leading-[0.9] tracking-[-0.035em] text-[#E9E2D3]">
          The <span className="text-[#E0A04A]">Manifesto.</span>
        </h1>
      </header>

      <section className="px-6 md:px-12 py-16 border-b border-[rgba(233,226,211,0.14)]">
        <p className="nr-serif font-light text-[clamp(2rem,4.8vw,4.4rem)] leading-[1.06] tracking-[-0.025em] text-[#E9E2D3] max-w-5xl">
          Every answer should be <span className="text-[#E0A04A]">remembered</span> by its
          evidence, traced through a <span className="text-[#E0A04A]">warm</span> chain of
          connected entities, and verified in the quiet{" "}
          <span className="text-[#E0A04A]">hour</span> of scientific evaluation.
        </p>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 border-b border-[rgba(233,226,211,0.14)] bg-[#0E0C0A]/75">
        <div className="px-6 md:px-12 py-12 border-b md:border-b-0 md:border-r border-[rgba(233,226,211,0.14)] space-y-4">
          <div className="nr-label">Objective</div>
          <p className="text-sm text-[#A8A196] leading-[1.8]">
            NexusGraph AI is an explainable multi-hop Graph Retrieval-Augmented Generation
            (GraphRAG) research system built on FastAPI, Neo4j, Sentence Transformers, and
            Next.js.
          </p>
        </div>
        <div className="px-6 md:px-12 py-12 space-y-4">
          <div className="nr-label">Methodology</div>
          <p className="text-sm text-[#A8A196] leading-[1.8]">
            Unstructured HotpotQA documents are transformed into a deduplicated knowledge
            graph combining semantic vector retrieval, entity linking, bounded 1–2 hop graph
            traversal, Reciprocal Rank Fusion (RRF), cross-encoder reranking, and grounded
            LLM generation with strict citation validation.
          </p>
        </div>
      </div>
    </div>
  );
}
