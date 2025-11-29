import { NextRequest, NextResponse } from "next/server";

export async function GET(_req: NextRequest) {
  const js = `
  (function() {
    // Find target container
    var scriptTag = document.currentScript;
    var orgSlug = scriptTag.getAttribute("data-org");
    var containerId = scriptTag.getAttribute("data-container-id") || "securafaith-give-widget";

    // If there's no container div, create one
    var container = document.getElementById(containerId);
    if (!container) {
      container = document.createElement("div");
      container.id = containerId;
      document.body.appendChild(container);
    }

    if (!orgSlug) {
      container.innerHTML = "<p style='font-family:sans-serif;color:#b91c1c;'>Missing data-org on &lt;script&gt;. Please set data-org='your-church-slug'.</p>";
      return;
    }

    // Build iframe URL (same host, /?org=slug)
    var baseUrl = window.location.origin;
    var iframeUrl = baseUrl + "/?org=" + encodeURIComponent(orgSlug);

    // Create iframe
    var iframe = document.createElement("iframe");
    iframe.src = iframeUrl;
    iframe.style.width = "100%";
    iframe.style.maxWidth = "500px";
    iframe.style.height = "700px";
    iframe.style.border = "none";
    iframe.style.borderRadius = "16px";
    iframe.style.boxShadow = "0 10px 30px rgba(15, 23, 42, 0.5)";
    iframe.loading = "lazy";

    // Clear container and inject iframe
    container.innerHTML = "";
    container.appendChild(iframe);
  })();
  `;

  return new NextResponse(js, {
    status: 200,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
