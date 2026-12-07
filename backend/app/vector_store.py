"""ChromaDB vector store using sentence-transformers/all-MiniLM-L6-v2 (ONNX)."""

import chromadb
from chromadb.utils import embedding_functions

# Runs sentence-transformers/all-MiniLM-L6-v2 via lightweight ONNX Runtime (Render 512MB safe)
embedding_fn = embedding_functions.DefaultEmbeddingFunction()

client = chromadb.PersistentClient(path="./chroma_db")
collection = client.get_or_create_collection(
    name="curricula_collection",
    embedding_function=embedding_fn,
)


def index_curriculum(curriculum_id: str, title: str, summary_text: str):
    """Embeds and stores a generated curriculum in ChromaDB."""
    try:
        collection.upsert(
            ids=[str(curriculum_id)],
            documents=[summary_text],
            metadatas=[{"title": str(title)}],
        )
    except Exception as exc:
        print(f"[ChromaDB] Indexing skipped: {exc}")


def search_curricula_semantic(query_text: str, n_results: int = 5):
    """Semantic search across saved curricula using vector similarity."""
    if collection.count() == 0:
        return []
    results = collection.query(
        query_texts=[query_text],
        n_results=min(n_results, collection.count()),
    )
    matches = []
    ids = results.get("ids", [[]])[0]
    metadatas = results.get("metadatas", [[]])[0]
    distances = results.get("distances", [[]])[0]
    for cid, meta, dist in zip(ids, metadatas, distances):
        matches.append({
            "id": cid,
            "title": meta.get("title", ""),
            "similarity_score": round(1 - dist, 3),
        })
    return matches


def delete_from_vector_db(curriculum_id: str):
    """Removes a curriculum embedding from ChromaDB when deleted from SQLite."""
    try:
        collection.delete(ids=[str(curriculum_id)])
    except Exception as exc:
        print(f"[ChromaDB] Delete skipped: {exc}")