# NexusGraph AI — Technical Decisions

1. **Modular Monolith Backend (FastAPI + Python 3.12)**
   - *Hinglish explanation*: Microservices se complexity badhti hai aur 16 GB RAM laptop par extra overhead aata hai. Ek single FastAPI modular monolith me clean folders (`retrieval/`, `extraction/`, `database/`) rakhe hain taaki single process me embedding + reranking models sirf ek baar load hon.

2. **CPU-Optimized Models (`all-MiniLM-L6-v2` + `ms-marco-MiniLM-L-6-v2`)**
   - *Why*: Dedicated GPU nahi hai. `all-MiniLM-L6-v2` sirf 384 dimensions deta hai (fast + low RAM). `ms-marco-MiniLM-L-6-v2` cross-encoder reranking ke liye lightweight aur accurate hai. Lazy loading se startup fast rehta hai.

3. **LLM Provider Abstraction (Gemini Primary, Groq/Ollama Ready)**
   - *Why*: `backend/app/providers/base.py` ek common interface define karta hai. Gemini default provider hai (`GEMINI_MODEL` env var se configurable). Groq ya Ollama add karne ke liye retrieval pipeline change karne ki zarurat nahi hai.

4. **Neo4j Community Edition (Docker) with Vector + Full-Text + Graph**
   - *Why*: Ek hi database me vector index, full-text entity index, aur graph relationships store hote hain — alag vector DB (Chroma/Pinecone) maintain karne ki zarurat nahi.
   - *Vector Search Compatibility*: Modern Cypher `SEARCH` clause is supported via `neo4j:2026` pinned image in `docker-compose.yml`. If an older Neo4j target is connected, `Neo4jClient` detects version/syntax errors and reports incompatibility clearly rather than silently failing.

5. **SQLite Extraction Cache**
   - *Why*: Free-tier LLM API quota bachane ke liye. Cache key = `sha256(content_hash + model_id + prompt_version)`. Agar script beech me ruk jaye, checkpoint resume se successful chunks dobara call nahi honge.

6. **Conservative Entity Resolution**
   - *Why*: Do alag logon ka naam same ho sakta hai (e.g., two different "John Smith"). Isliye sirf string similarity par merge nahi karte — entity type match, normalized alias lookup, fuzzy score, aur embedding similarity sab check hota hai.

7. **Next.js App Router + Cytoscape.js + Recharts**
   - *Why*: Light, clean research UI. Cytoscape.js bounded interactive subgraphs ke liye lightweight hai. Recharts evaluation metrics (EM, F1, latency) dikhane ke liye clean hai.
