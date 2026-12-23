"""Standard-library integration test. No downloads; deterministic mock Ollama."""
import sys, json, threading, urllib.request, urllib.error
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import knightfall as k
import semantic_embeddings as se

assert k.select_chat_model("qwen2.5:1.5b-instruct", {"qwen2.5:1.5b"}) == "qwen2.5:1.5b"
assert k.select_chat_model(k.DEFAULT_MODEL, {"qwen3:0.6b"}, True) == "qwen3:0.6b"
assert k.select_chat_model("qwen3:8b", {"qwen3:0.6b"}) == "qwen3:8b"
assert k.select_embedding({"all-minilm:v2"}) == "all-minilm:v2"
import retrieval_local as retrieval
assert retrieval.examples('take your knights and put them next to each other')==[]
assert len(retrieval.examples(retrieval.ROWS[0][0]))==1
calls = []
labels = list(se.PROTOTYPES)
phrase_map = {phrase: label for label, phrases in se.PROTOTYPES.items() for phrase in phrases}
def fake(path, body=None, timeout=8):
    calls.append((path, body))
    if path == "/api/tags":
        return {"models": [{"name":k.DEFAULT_MODEL,"digest":"sha256:c9b0ba0fe9e20000"}, {"name":"all-minilm:v2"}]}
    if path == "/api/embed":
        texts=body["input"]
        vectors=[]
        for t in texts:
            label=phrase_map.get(t, "far")
            v=[0.0]*len(labels);v[labels.index(label)]=1.0;vectors.append(v)
        return {"embeddings":vectors}
    if path == "/api/chat":
        assert body["model"]==k.DEFAULT_MODEL and body.get("think",False)==False
        return {"done_reason":"stop","message":{"content":'{"operations":[],"weights":[]}'}}
    raise AssertionError(path)
k.api=fake
def mock_groq(key,messages,schema,max_tokens):
    assert key=="mock"
    calls.append(("groq",{"messages":messages}))
    return '{"operations":[],"weights":[]}'
k.groq_chat=mock_groq
with k.ThreadingHTTPServer(("127.0.0.1",0),k.Handler) as server:
    server.groq_key="mock"
    server.requested_model=k.DEFAULT_MODEL
    server.model=k.DEFAULT_MODEL
    server.reuse_installed=True
    server.enable_embeddings=True
    server.embedding_model="all-minilm:v2"
    server.embedding_status="Ready"
    server.setup_status="Ready"
    server.setting_up=False
    thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
    url=f"http://127.0.0.1:{server.server_port}"
    def get(route):return urllib.request.urlopen(url+route).read()
    def post(route, data, origin=url):
        req=urllib.request.Request(url+route,data=json.dumps(data).encode(),headers={"Content-Type":"application/json","Origin":origin})
        return json.load(urllib.request.urlopen(req))
    assert b'Groq Edition 8' in get("/") and b'function tokenize' in get("/")
    assert get("/KFGROQ8.html")==get("/")
    try:
        post("/api/chat",{"messages":[]})
        raise AssertionError("stale UI accepted")
    except urllib.error.HTTPError as exc:
        assert exc.code==409
    try:
        k.check_plain_plan({"operations":[["far","oq","ok"],["near","oq","ok"],["far","eq","ek"],["near","eq","ek"],["samerank","ok","oq"],["far","ek","eq"],["near","ek","eq"]]})
        raise AssertionError("contradiction accepted")
    except ValueError as exc:
        assert "Conflicting" in str(exc)
    assert b"function tokenize" in get("/semantic_tokenizer.js")
    health=json.loads(get("/api/health"))
    assert health["modelId"]=="Groq" and health["ready"] and health["embeddingReady"] and health["model"]==k.DEFAULT_MODEL and health["contrastive"] is False
    # Verify actual endpoint, prototype embedding, nearest-concept calculation, caching.
    answer=post("/api/semantic-tokens",{"spans":["out of proximity"]})
    assert answer["tokens"][0]["concepts"][0]["token"]=="far"
    post("/api/semantic-tokens",{"spans":["opposite corner"]})
    assert sum(route=="/api/embed" for route,_ in calls)==3
    assert json.loads(post("/api/chat",{"build":"KFGROQ8","messages":[{"role":"user","content":"test"}],"format":{"type":"object"}})["content"])=={"operations":[],"weights":[]}
    post("/api/chat",{"build":"KFGROQ8","messages":[{"role":"user","content":"Instruction: Keep your queen far away from your king\nChess hints: {}\nReturn the complete plan as JSON."}],"format":{"type":"object"}})
    assert "Chess hints:" in calls[-1][1]["messages"][-1]["content"]
    try:
        post("/api/semantic-tokens",{"spans":["test"]},"https://example.com")
    except urllib.error.HTTPError as exc:
        assert exc.code==403
    else:raise AssertionError("Cross-origin request was accepted")
    # Simulate no running Ollama; frontend should receive a nonfatal health state.
    def offline(*args,**kwargs):raise OSError("Ollama stopped")
    k.api=offline
    server.embedding_model=None
    health=json.loads(get("/api/health"));assert health["ready"] and not health["embeddingReady"]
    server.shutdown()
print("PASS: existing-model aliases, serving the separate tokenizer, embedding API, prototype cache, structured chat, origin checks, nonfatal offline health.")
