// Jira's /rest/api/3/search/jql returns results a page at a time with a nextPageToken.
// collectPages keeps asking for the next page until there is none or `limit` results are in.
export async function collectPages(fetchPage, { limit = 1000, pageSize = 100 } = {}) {
  const out = [];
  let token;
  do {
    const size = Math.min(pageSize, limit - out.length);
    const page = await fetchPage({ nextPageToken: token, maxResults: size });
    out.push(...(page.issues || []));
    token = page.nextPageToken;
  } while (token && out.length < limit);
  return out.slice(0, limit);
}
