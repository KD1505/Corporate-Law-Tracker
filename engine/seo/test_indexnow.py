import tempfile, unittest
from pathlib import Path
from indexnow import public_path, candidates, content_fingerprint, sitemap_urls

class IndexNowTests(unittest.TestCase):
    def test_scope(self):
        self.assertEqual(public_path("https://www.corplawtracker.com/"), "index.html")
        self.assertEqual(public_path("https://www.corplawtracker.com/uk/deals/a.html"), "uk/deals/a.html")
        for url in ("https://evil.example/a.html", "http://www.corplawtracker.com/a.html", "https://www.corplawtracker.com/../a.html", "https://www.corplawtracker.com/%2e%2e/a.html", "https://www.corplawtracker.com/a.html?q=x", "https://www.corplawtracker.com/a.html#x"):
            self.assertIsNone(public_path(url))
    def test_candidates(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            (root/"index.html").write_bytes(b"changed")
            (root/"a.html").write_bytes(b"unchanged")
            urls={"index.html":"https://www.corplawtracker.com/","a.html":"https://www.corplawtracker.com/a.html"}
            state={urls["a.html"]:content_fingerprint(b"unchanged")}
            self.assertEqual([u for u,_,_ in candidates(root,urls,{"index.html":content_fingerprint(b"old"),"a.html":None,"not-listed.html":None},state)], [urls["index.html"]])
            self.assertEqual(list(candidates(root,urls,{"index.html":None},{urls["index.html"]:content_fingerprint(b"changed")})), [])
            self.assertEqual(list(candidates(root,urls,{"index.html":content_fingerprint(b"changed")},{})), [])
    def test_only_reader_visible_changes_count(self):
        page=lambda head="",body="Fact",related="A": f"<html><head><title>T</title>{head}</head><body><nav>x{related}</nav><main><p>{body}</p><h2>Related deals</h2><ul class=links><li>{related}</li></ul></main></body></html>".encode()
        base=content_fingerprint(page())
        self.assertEqual(base, content_fingerprint(page(head="<script src=a.js></script>")))
        self.assertEqual(base, content_fingerprint(page(related="B")))
        self.assertNotEqual(base, content_fingerprint(page(body="Corrected fact")))
    def test_sitemap(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            (root/"uk").mkdir()
            (root/"sitemap.xml").write_text('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://www.corplawtracker.com/</loc></url></urlset>')
            (root/"uk/sitemap.xml").write_text('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://www.corplawtracker.com/uk/a.html</loc></url><url><loc>https://evil.example/a.html</loc></url></urlset>')
            self.assertEqual(set(sitemap_urls(root)), {"index.html","uk/a.html"})
if __name__ == "__main__":
    unittest.main()
