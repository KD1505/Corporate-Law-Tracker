"""Submit recently changed canonical public HTML only, after production verification."""
import argparse, hashlib, json, re, subprocess, time
from html import unescape
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
ORIGIN = "https://www.corplawtracker.com"
KEY = "7e403df091b648e0a32f214b766a8c91"
KEY_URL = f"{ORIGIN}/{KEY}.txt"
LIMIT = 50

def digest(data):
    return hashlib.sha256(data).hexdigest()

def content_fingerprint(data):
    """Hash what a reader sees, so template edits and link-list churn are not announced as updates."""
    text = data.decode("utf-8", "replace")
    title = re.search(r"<title>(.*?)</title>", text, re.S | re.I)
    body = re.search(r"<main\b.*?</main>", text, re.S | re.I) or re.search(r"<body\b.*?</body>", text, re.S | re.I)
    main = body.group(0) if body else text
    main = re.sub(r"<(script|style|nav|header|footer)\b.*?</\1>", " ", main, flags=re.S | re.I)
    main = re.sub(r"<h2>Related deals</h2>\s*<ul\b.*?</ul>", " ", main, flags=re.S | re.I)
    plain = unescape(re.sub(r"<[^>]+>", " ", main))
    return digest(" ".join(((title.group(1) if title else "") + " " + plain).split()).encode())

def public_path(url):
    p = urlsplit(url)
    if p.scheme != "https" or p.netloc != "www.corplawtracker.com" or p.query or p.fragment:
        return None
    if p.path == "/":
        return "index.html"
    path = p.path.lstrip("/")
    if not path.endswith(".html") or any(x in ("", ".", "..") for x in path.split("/")) or "%" in path or "\\" in path:
        return None
    return path

def sitemap_urls(root):
    urls = {}
    for name in ("sitemap.xml", "uk/sitemap.xml"):
        tree = ET.parse(root / name)
        for node in tree.getroot().findall("{*}url/{*}loc"):
            url = (node.text or "").strip()
            path = public_path(url)
            if path:
                urls[path] = url
    return urls

def git(*args, **kwargs):
    return subprocess.run(["git", "-C", str(ROOT), *args], check=True, stdout=subprocess.PIPE, **kwargs).stdout

def baseline_fingerprints(paths):
    """Content fingerprints seven days ago for files that differ now; None for a new page."""
    base = git("rev-list", "-1", "--before=7 days ago", "HEAD").decode().strip()
    if not base:
        raise RuntimeError("No seven-day baseline; fetch complete history before submitting")
    changed = sorted(set(git("diff", "--name-only", "-z", base, "HEAD", "--").decode().split("\0")) & set(paths))
    out = git("cat-file", "--batch", input="".join(f"{base}:{p}\n" for p in changed).encode())
    result, pos = {}, 0
    for path in changed:
        end = out.index(b"\n", pos)
        header, pos = out[pos:end], end + 1
        if header.endswith(b" missing"):
            result[path] = None
            continue
        size = int(header.rsplit(b" ", 1)[1])
        result[path] = content_fingerprint(out[pos:pos + size])
        pos += size + 1
    return result

def get_live(url):
    req = Request(url, headers={"User-Agent":"CorpLawTracker-IndexNow/1.0", "Cache-Control":"no-cache"})
    with urlopen(req, timeout=15) as r:
        if r.status != 200 or r.geturl() != url:
            raise RuntimeError("unexpected status or redirect")
        return r.read(8_000_001)

def candidates(root, urls, baseline, state):
    order = lambda p: (p not in ("index.html", "india.html"), not p.startswith("uk/"), p)
    for path in sorted(baseline.keys() & urls.keys(), key=order):
        file = root / path
        if not file.is_file() or file.is_symlink():
            continue
        data = file.read_bytes()
        fingerprint = content_fingerprint(data)
        if fingerprint != baseline[path] and state.get(urls[path]) != fingerprint:
            yield urls[path], fingerprint, data

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--submit", action="store_true")
    p.add_argument("--state", type=Path, required=True)
    args = p.parse_args()
    state = json.loads(args.state.read_text()) if args.state.exists() else {}
    if not isinstance(state, dict):
        raise RuntimeError("Invalid submission state")
    urls = sitemap_urls(ROOT)
    pending = list(candidates(ROOT, urls, baseline_fingerprints(urls), state))
    print(f"Pages with changed content eligible: {len(pending)}")
    if not args.submit:
        for url, _, _ in pending[:LIMIT]:
            print("DRY RUN", url)
        return
    if get_live(KEY_URL).decode().strip() != KEY:
        raise RuntimeError("Production IndexNow key not verified")
    ready = []
    for url, fingerprint, data in pending[:LIMIT]:
        try:
            if len(data) <= 8_000_000 and get_live(url) == data:
                ready.append((url, fingerprint))
            else:
                print("Deferred: production differs", url)
        except Exception as e:
            print("Deferred:", url, type(e).__name__)
        time.sleep(0.15)
    if not ready:
        print("No production-verified changed pages; no submission")
        return
    body = json.dumps({"host":"www.corplawtracker.com","key":KEY,"keyLocation":KEY_URL,"urlList":[u for u,_ in ready]}).encode()
    request = Request("https://api.indexnow.org/indexnow", data=body, headers={"Content-Type":"application/json; charset=utf-8"}, method="POST")
    with urlopen(request, timeout=30) as r:
        if r.status not in (200, 202):
            raise RuntimeError(f"Unexpected IndexNow status {r.status}")
        print(f"IndexNow HTTP {r.status}: {len(ready)} URLs received; indexing not guaranteed")
    state.update(ready)
    args.state.parent.mkdir(parents=True, exist_ok=True)
    args.state.write_text(json.dumps(state, sort_keys=True) + "\n")

if __name__ == "__main__":
    main()
