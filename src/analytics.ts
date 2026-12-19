const umamiScriptId = "umami-analytics-script";

export function initialiseAnalytics(): void {
  const enabled = import.meta.env.VITE_ENABLE_ANALYTICS === "true";
  const websiteId = import.meta.env.VITE_UMAMI_WEBSITE_ID?.trim();

  if (!enabled || !websiteId || document.getElementById(umamiScriptId)) return;

  const script = document.createElement("script");
  script.id = umamiScriptId;
  script.defer = true;
  script.src = "https://cloud.umami.is/script.js";
  script.dataset.websiteId = websiteId;
  document.head.appendChild(script);
}
