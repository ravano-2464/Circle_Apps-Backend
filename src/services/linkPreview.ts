export interface ILinkPreviewData {
  url: string;
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string;
}

const CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;
const previewCache = new Map<
  string,
  { data: ILinkPreviewData; expiresAt: number }
>();

const isPrivateOrLocalHostname = (hostname: string): boolean => {
  const lower = hostname.toLowerCase();
  if (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "::1" ||
    lower === "0.0.0.0" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    return true;
  }

  // Block private IPv4 ranges (10.x, 172.16-31.x, 192.168.x, 169.254.x)
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (
      a === 10 ||
      a === 127 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254)
    ) {
      return true;
    }
  }

  return false;
};

const decodeEntities = (text: string): string =>
  text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();

const extractMetaTag = (html: string, keys: string[]): string | null => {
  for (const key of keys) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const patterns = [
      new RegExp(
        `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
        "i"
      ),
      new RegExp(
        `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
        "i"
      ),
    ];

    for (const regex of patterns) {
      const match = html.match(regex);
      if (match?.[1]) {
        return decodeEntities(match[1]);
      }
    }
  }
  return null;
};

const extractHtmlTitle = (html: string): string | null => {
  const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  return match?.[1] ? decodeEntities(match[1]) : null;
};

export const fetchLinkPreview = async (
  rawUrl: string
): Promise<ILinkPreviewData> => {
  let parsed: URL;
  try {
    parsed = new URL((rawUrl || "").trim());
  } catch {
    throw new Error("Invalid URL");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only HTTP/HTTPS URLs are supported");
  }

  if (isPrivateOrLocalHostname(parsed.hostname)) {
    throw new Error("URL host is not allowed");
  }

  const normalizedUrl = parsed.toString();
  const cached = previewCache.get(normalizedUrl);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const response = await fetch(normalizedUrl, {
    method: "GET",
    redirect: "follow",
    signal: AbortSignal.timeout(4000),
    headers: {
      "User-Agent": "CircleAppBot/1.0 (+https://circle-app.local)",
      Accept: "text/html,application/xhtml+xml",
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch URL (${response.status})`);
  }

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("text/html")) {
    const fallback: ILinkPreviewData = {
      url: normalizedUrl,
      title: parsed.hostname,
      description: null,
      image: null,
      siteName: parsed.hostname,
    };
    return fallback;
  }

  const html = (await response.text()).slice(0, 200_000);

  const title =
    extractMetaTag(html, ["og:title", "twitter:title"]) ||
    extractHtmlTitle(html);
  const description = extractMetaTag(html, [
    "og:description",
    "twitter:description",
    "description",
  ]);
  const rawImage = extractMetaTag(html, ["og:image", "twitter:image"]);
  let image: string | null = null;
  if (rawImage) {
    try {
      image = new URL(rawImage, normalizedUrl).toString();
    } catch {
      image = null;
    }
  }
  const siteName =
    extractMetaTag(html, ["og:site_name"]) || parsed.hostname.replace(/^www\./, "");

  const data: ILinkPreviewData = {
    url: normalizedUrl,
    title,
    description,
    image,
    siteName,
  };

  if (previewCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = previewCache.keys().next().value;
    if (oldestKey) previewCache.delete(oldestKey);
  }
  previewCache.set(normalizedUrl, {
    data,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });

  return data;
};
