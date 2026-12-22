// The page the bare /go/reach link serves: Reach's link-preview tags plus an immediate
// redirect to the Reach web app's sign-in on MCloud Storefronts.
import { SITE, bySlug } from "@/lib/products";

/** Reach web sign-in. Signed-in people skip the login screen and land on their stores. */
export const REACH_WEB_LOGIN = "https://app.mcloud.co.ke/login";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function reachWebPage(target: string = REACH_WEB_LOGIN): string {
  const reach = bySlug("reach");
  const title = esc(`Sign in to ${reach.name}`);
  const desc = esc(reach.description);
  const url = esc(target);
  const image = `${SITE}/go/reach/og`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${desc}">
<meta name="robots" content="noindex">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Spiritbulb">
<meta property="og:url" content="${SITE}/go/reach">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="en_KE">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${desc}">
<meta name="twitter:image" content="${image}">
<meta http-equiv="refresh" content="0;url=${url}">
<script>location.replace(${JSON.stringify(target).replace(/</g, "\\u003c")})</script>
</head>
<body style="font-family:system-ui,sans-serif;padding:2rem">
<p>Taking you to Reach&hellip; <a href="${url}">Continue</a></p>
</body>
</html>`;
}
