import tempfile, unittest
from pathlib import Path
from indexnow import public_path, candidates, digest, sitemap_urls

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
            state={urls["a.html"]:digest(b"unchanged")}
            self.assertEqual([u for u,_,_ in candidates(root,urls,{"index.html","a.html","not-listed.html"},state)], [urls["index.html"]])
            self.assertEqual(list(candidates(root,urls,{"index.html"},{urls["index.html"]:digest(b"changed")})), [])
    def test_sitemap(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            (root/"uk").mkdir()
            (root/"sitemap.xml").write_text('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://www.corplawtracker.com/</loc></url></urlset>')
            (root/"uk/sitemap.xml").write_text('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://www.corplawtracker.com/uk/a.html</loc></url><url><loc>https://evil.example/a.html</loc></url></urlset>')
            self.assertEqual(set(sitemap_urls(root)), {"index.html","uk/a.html"})
if __name__ == "__main__":
    unittest.main()
