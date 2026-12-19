(() => {
  "use strict";
  const query = new URLSearchParams(location.search);
  const active = location.pathname === "/admin.html" && query.get("app") === "office";
  const home = "/admin.html?app=office";
  const canOpen = access => access?.super_admin === true;
  window.MZAOfficeLaunch = Object.freeze({active,home,canOpen});
  if(!active)return;
  document.documentElement?.setAttribute("data-office-dock","");
  document.title="MZ AI Office";
  document.querySelector('link[rel="manifest"]')?.setAttribute("href","/office.webmanifest");
  document.querySelector('link[rel="icon"]')?.setAttribute("href","/assets/icons/office.svg");
  document.querySelector('link[rel="icon"]')?.setAttribute("type","image/svg+xml");
  document.querySelector('link[rel="icon"]')?.removeAttribute("sizes");
  document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute("content","MZ AI Office");
})();
