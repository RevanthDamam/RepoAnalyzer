import os
from sqlalchemy.orm import Session, joinedload
from ..database.models import File, Symbol, Embedding, Repository
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), ".env"))

PROVIDER = os.getenv("EMBEDDING_PROVIDER", "gemini").lower()
if PROVIDER == "local":
    PROVIDER = "gemini"
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")

_openai_client = None
_gemini_client = None

BATCH_SIZE = 100

def get_openai_client():
    global _openai_client
    if _openai_client is None:
        if not OPENAI_API_KEY:
            raise ValueError("OPENAI_API_KEY is not set.")
        from openai import OpenAI  # type: ignore
        _openai_client = OpenAI(api_key=OPENAI_API_KEY)
    return _openai_client

def get_gemini_client():
    global _gemini_client
    if _gemini_client is None:
        if not GEMINI_API_KEY:
            raise ValueError("GEMINI_API_KEY is not set.")
        import google.generativeai as genai  # type: ignore
        genai.configure(api_key=GEMINI_API_KEY)
        _gemini_client = genai
    return _gemini_client

def _fallback_dim() -> int:
    return 768 if PROVIDER == "gemini" else 1536


def generate_embedding(text: str) -> list:
    """Generates a dense vector embedding representation for the given text."""
    return generate_embeddings_batch([text])[0]


def generate_embeddings_batch(texts: list[str]) -> list[list[float]]:
    """Generates dense vector embeddings for a batch of texts using the configured external API."""
    if not texts:
        return []

    dim = _fallback_dim()
    non_empty_indices = [i for i, t in enumerate(texts) if t and t.strip()]
    if not non_empty_indices:
        return [[0.0] * dim for _ in texts]

    results: list[list[float]] = [[0.0] * dim for _ in texts]
    non_empty_texts = [texts[i] for i in non_empty_indices]

    try:
        if PROVIDER == "openai":
            client = get_openai_client()
            response = client.embeddings.create(
                model="text-embedding-3-small",
                input=non_empty_texts,
            )
            for idx, item in zip(non_empty_indices, response.data):
                results[idx] = item.embedding
        else:  # gemini (default)
            client = get_gemini_client()
            response = client.embed_content(
                model="models/gemini-embedding-001",
                content=non_empty_texts,
                task_type="retrieval_document",
            )
            embeddings = response["embedding"]
            # google-generativeai returns a list of vectors when content is a list
            if embeddings and isinstance(embeddings[0], (int, float)):
                embeddings = [embeddings]
            for idx, vec in zip(non_empty_indices, embeddings):
                results[idx] = vec
    except Exception as e:
        print(f"Batch embedding generation failed ({PROVIDER}): {e}. Falling back to zero-vectors.")

    return results


def index_repository_embeddings(db: Session, repo: Repository, progress_callback=None) -> None:
    """
    Stage 6: Generates batched embeddings for README and symbol structures.
    """
    if progress_callback:
        progress_callback("Clearing old embeddings...", 0.0)

    db.query(Embedding).filter(Embedding.repo_id == repo.id).delete()
    db.commit()

    entities_to_embed = []

    # 1. README
    readme_file = db.query(File).filter(File.repo_id == repo.id, File.filename.ilike("README.md")).first()
    if readme_file:
        entities_to_embed.append({
            "entity_type": "readme",
            "entity_id": readme_file.id,
            "path": readme_file.path,
            "text": f"README: {readme_file.path}"
        })

    # 2. Symbol Definitions (eager-load File to avoid N+1 queries)
    symbols = (
        db.query(Symbol)
        .options(joinedload(Symbol.file))
        .filter(Symbol.repo_id == repo.id)
        .all()
    )
    for sym in symbols:
        file_path = sym.file.path if sym.file else "unknown"
        entities_to_embed.append({
            "entity_type": "symbol",
            "entity_id": sym.id,
            "path": file_path,
            "text": f"Symbol: {sym.name} (Type: {sym.type}) in file: {file_path}\nCode snippet: {sym.raw_code[:200] if sym.raw_code else ''}"
        })

    total_entities = len(entities_to_embed)
    if total_entities == 0:
        return

    for start in range(0, total_entities, BATCH_SIZE):
        batch = entities_to_embed[start:start + BATCH_SIZE]
        end = min(start + len(batch), total_entities)

        if progress_callback:
            progress_callback(
                f"Generating embeddings {end}/{total_entities} (batched)...",
                (end / total_entities) * 100
            )

        vectors = generate_embeddings_batch([ent["text"] for ent in batch])
        db_objects = [
            Embedding(
                repo_id=repo.id,
                entity_type=ent["entity_type"],
                entity_id=ent["entity_id"],
                path=ent["path"],
                vector_data=vector,
                text_content=ent["text"],
            )
            for ent, vector in zip(batch, vectors)
        ]
        db.bulk_save_objects(db_objects)
        db.commit()
