// A sitemap date is optional; never use the build time as a page modification date.
export function renderSitemap(urls){
  const seen=new Set();
  const escapeXml=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
  const rows=[];
  for(const url of urls){
    if(typeof url!=="string"||!/^https:\/\/www\.corplawtracker\.com\/(?!\/)[^\s#]*$/.test(url))throw new Error("Invalid canonical sitemap URL");
    if(seen.has(url))continue;
    seen.add(url);rows.push("  <url><loc>"+escapeXml(url)+"</loc></url>");
  }
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+rows.join("\n")+"\n</urlset>\n";
}
