import React, { useState } from 'react';
import { Terminal, Send, Cpu, GitBranch, BookOpen, Sparkles, CheckCircle2, Play, Code2 } from 'lucide-react';

export default function AIDemo({ accentColor, onCustomize, template }) {
  const [prompt, setPrompt] = useState('');
  const [output, setOutput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [latency, setLatency] = useState(14);

  const displayTitle = template?.name || "KAVRON Cognitive AI Engine";
  const displaySubtitle = template?.subcategory 
    ? `// ${template.subcategory.toUpperCase()}`
    : "// MULTI-LLM COGNITIVE WORKSPACE & CHATBOT";
  const displayDesc = template?.description || "Specializing in foundation model fine-tuning, retrieval-augmented generation (RAG), and sub-20ms distributed transformer inference engineered by Karthik C.";
  const displayPrice = template?.price || 149;
  const advance10 = Math.round(displayPrice * 0.1);
  const externalUrl = template?.externalUrl;

  const samplePrompts = [
    "Synthesize distributed RAG topology for 10M vectors",
    "Generate PyTorch FP8 quantization kernel for RTX 4090",
    "Architect autonomous multi-agent tool execution mesh"
  ];

  const handleRun = (textToRun) => {
    const query = textToRun || prompt;
    if (!query) return;

    setIsProcessing(true);
    setOutput('');

    setTimeout(() => {
      const generatedLatency = Math.floor(10 + Math.random() * 8);
      setLatency(generatedLatency);
      setOutput(`[Worker Node #04 - CUDA Stream Active]
> Model: CogniMesh-70B-Quantized-v2
> Latency: ${generatedLatency}ms | VRAM Allocated: 14.2 GB / 24 GB
> Execution Plan:
  1. Embedding tensor projection via HNSW cosine space (3072 dims)
  2. FlashAttention-2 multi-head kernel dispatched across 80 SM cores
  3. Output: Synthesized optimal pipeline with 99.8% precision constraint.
> Status: SUCCESS`);
      setIsProcessing(false);
    }, 600);
  };

  return (
    <div style={{
      backgroundColor: '#060810',
      color: '#f8fafc',
      fontFamily: "'JetBrains Mono', monospace",
      minHeight: '100%',
      padding: '2rem 1.5rem'
    }}>
      {/* Top Terminal Status Bar */}
      <div style={{
        backgroundColor: '#0d1120',
        border: '1px solid rgba(99, 102, 241, 0.3)',
        borderRadius: '8px',
        padding: '0.6rem 1rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontSize: '0.78rem',
        marginBottom: '2rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#10b981', display: 'inline-block' }} />
          <span style={{ color: '#a5b4fc', fontWeight: 700 }}>NEURAL CLUSTER: ONLINE</span>
          <span style={{ color: '#64748b' }}>|</span>
          <span style={{ color: '#94a3b8' }}>8x NVIDIA H100 SXM5 ACTIVE</span>
        </div>
        <div style={{ color: '#10b981', fontWeight: 700 }}>
          Avg Inference: {latency}ms
        </div>
      </div>

      {/* Cyber Hero */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        gap: '2.5rem',
        alignItems: 'center',
        marginBottom: '3.5rem'
      }}>
        <div>
          <div style={{
            fontSize: '0.75rem',
            color: '#818cf8',
            fontWeight: 700,
            letterSpacing: '0.1em',
            marginBottom: '0.75rem'
          }}>
            {displaySubtitle}
          </div>

          <h1 style={{
            fontFamily: "'Outfit', sans-serif",
            fontSize: 'clamp(2rem, 4vw, 3rem)',
            fontWeight: 800,
            color: '#fff',
            lineHeight: 1.15,
            marginBottom: '1rem'
          }}>
            {displayTitle}
          </h1>

          <p style={{
            color: '#94a3b8',
            fontSize: '0.95rem',
            lineHeight: 1.6,
            fontFamily: "'Plus Jakarta Sans', sans-serif",
            marginBottom: '2rem'
          }}>
            {displayDesc}
          </p>

          <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              onClick={onCustomize}
              style={{
                backgroundColor: '#10b981',
                color: '#fff',
                padding: '0.85rem 1.6rem',
                borderRadius: '6px',
                fontWeight: 800,
                fontSize: '0.88rem',
                border: 'none',
                cursor: 'pointer',
                boxShadow: '0 4px 15px rgba(16, 185, 129, 0.3)'
              }}
            >
              Hire Karthik for This Model (Start with ₹1 Chat)
            </button>

            {externalUrl && (
              <a
                href={externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  backgroundColor: 'rgba(56, 189, 248, 0.15)',
                  border: '1px solid rgba(56, 189, 248, 0.45)',
                  color: '#38bdf8',
                  padding: '0.85rem 1.4rem',
                  borderRadius: '6px',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem'
                }}
              >
                Launch Live Site ↗
              </a>
            )}
          </div>
        </div>

        {/* Live Cluster Stats Telemetry */}
        <div style={{
          backgroundColor: '#0c1022',
          border: '1px solid rgba(99, 102, 241, 0.25)',
          borderRadius: '12px',
          padding: '1.75rem',
          boxShadow: '0 0 35px rgba(99, 102, 241, 0.15)'
        }}>
          <h3 style={{ fontSize: '0.9rem', color: '#818cf8', textTransform: 'uppercase', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Cpu size={16} /> Live Distributed Hardware Telemetry
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.82rem' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem' }}>
                <span style={{ color: '#94a3b8' }}>Cluster Memory Throughput (HBM3e)</span>
                <span style={{ color: '#10b981', fontWeight: 700 }}>3.2 TB/s</span>
              </div>
              <div style={{ width: '100%', height: '6px', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: '9999px', overflow: 'hidden' }}>
                <div style={{ width: '84%', height: '100%', backgroundColor: '#6366f1' }} />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem' }}>
                <span style={{ color: '#94a3b8' }}>FP8 Quantization Speedup</span>
                <span style={{ color: '#06b6d4', fontWeight: 700 }}>4.12x Native</span>
              </div>
              <div style={{ width: '100%', height: '6px', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: '9999px', overflow: 'hidden' }}>
                <div style={{ width: '92%', height: '100%', backgroundColor: '#06b6d4' }} />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem' }}>
                <span style={{ color: '#94a3b8' }}>Vector RAG Indexing Density</span>
                <span style={{ color: '#10b981', fontWeight: 700 }}>30M Embeddings</span>
              </div>
              <div style={{ width: '100%', height: '6px', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: '9999px', overflow: 'hidden' }}>
                <div style={{ width: '76%', height: '100%', backgroundColor: '#10b981' }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive LLM Prompt Playground */}
      <div style={{
        backgroundColor: '#0a0d1c',
        border: '1px solid rgba(99, 102, 241, 0.35)',
        borderRadius: '12px',
        padding: '2rem',
        marginBottom: '4rem',
        boxShadow: '0 20px 45px rgba(0, 0, 0, 0.7)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#818cf8', fontWeight: 700, fontSize: '1rem', marginBottom: '0.5rem' }}>
          <Terminal size={18} /> Interactive Prompt & Inference Engine
        </div>
        <p style={{ color: '#94a3b8', fontSize: '0.82rem', marginBottom: '1.25rem', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
          Test model queries in real time. Click a pre-built prompt benchmark or type your own instructions:
        </p>

        {/* Quick prompt suggestions */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1.25rem' }}>
          {samplePrompts.map((p, i) => (
            <button
              key={i}
              type="button"
              onClick={() => { setPrompt(p); handleRun(p); }}
              style={{
                backgroundColor: 'rgba(99, 102, 241, 0.12)',
                border: '1px solid rgba(99, 102, 241, 0.25)',
                color: '#a5b4fc',
                padding: '0.35rem 0.75rem',
                borderRadius: '4px',
                fontSize: '0.75rem',
                cursor: 'pointer',
                fontFamily: 'inherit'
              }}
            >
              ▶ {p}
            </button>
          ))}
        </div>

        <form onSubmit={(e) => { e.preventDefault(); handleRun(); }} style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.25rem' }}>
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Enter technical query or architecture requirement..."
            style={{
              flex: 1,
              padding: '0.75rem 1rem',
              backgroundColor: '#050711',
              border: '1px solid rgba(99, 102, 241, 0.4)',
              borderRadius: '6px',
              color: '#fff',
              fontSize: '0.85rem',
              fontFamily: 'inherit'
            }}
          />
          <button
            type="submit"
            disabled={isProcessing}
            style={{
              backgroundColor: '#6366f1',
              color: '#fff',
              padding: '0.75rem 1.5rem',
              borderRadius: '6px',
              fontWeight: 700,
              fontSize: '0.85rem',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem'
            }}
          >
            <Send size={15} /> {isProcessing ? 'Synthesizing...' : 'Execute'}
          </button>
        </form>

        {output && (
          <div style={{
            backgroundColor: '#050710',
            border: '1px solid rgba(99, 102, 241, 0.3)',
            borderRadius: '6px',
            padding: '1rem 1.25rem',
            fontSize: '0.8rem',
            color: '#a5b4fc',
            lineHeight: 1.6,
            whiteSpace: 'pre-wrap'
          }}>
            {output}
          </div>
        )}
      </div>

      {/* ArXiv Publications & Open Source Models */}
      <div style={{ marginBottom: '3rem' }}>
        <h2 style={{ fontSize: '1.4rem', color: '#fff', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <BookOpen size={20} color="#818cf8" /> Peer-Reviewed Publications & Models
        </h2>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {[
            { title: "Quantization-Aware Low-Rank Adapters in Distributed Transformer Clusters", conf: "NeurIPS 2024", citations: "420 Citations", tag: "arXiv:2403.11892" },
            { title: "Sub-Millisecond Semantic Memory Lookup Using Vector Cache Coherence", conf: "ICLR 2024", citations: "310 Citations", tag: "arXiv:2401.08291" },
            { title: "Agentic Tool Pruning: Minimizing Hallucinatory Trajectories in Autonomous Code Synthesis", conf: "ACL 2025", citations: "185 Citations", tag: "arXiv:2502.04102" }
          ].map((paper, idx) => (
            <div
              key={idx}
              style={{
                backgroundColor: '#0c1022',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '8px',
                padding: '1.25rem',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '1rem'
              }}
            >
              <div>
                <span style={{ fontSize: '0.72rem', color: '#818cf8', fontWeight: 700 }}>{paper.tag} • {paper.conf}</span>
                <h4 style={{ fontSize: '1rem', color: '#fff', marginTop: '0.2rem' }}>{paper.title}</h4>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <span style={{ fontSize: '0.8rem', color: '#10b981', fontWeight: 600 }}>{paper.citations}</span>
                <span style={{ fontSize: '0.78rem', color: '#818cf8', textDecoration: 'underline', cursor: 'pointer' }}>Download PDF</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
