{
const T = { geo: "Géopolitique", macro: "Macro et taux", act: "Actions", ma: "M&A" }, L = { u: "Urgent", i: "Important", c: "Courant" };
const $ = (i) => document.getElementById(i);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const typo = (s) => esc(s).replace(/ (?=[;:?!»%€$£])|(?<=«) /g, "\u00a0");
const lien = (u) => (/^https?:\/\//.test(u) ? esc(u) : "#");
const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const garder = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const calm = matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth";
const iphone = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const installee = matchMedia("(display-mode:standalone)").matches || navigator.standalone === true;

let S = { save: [], follow: [], less: [], ...lire("fil-prefs", {}) }; // save garde la news entière : elle survit au ménage du serveur
let vues = new Set(lire("fil-vues", [])), code = lire("fil-code", ""), D = lire("fil-donnees", { news: [], agenda: [], alertes: [], maj: null });
let theme = "", view = "feed", onlySaved = false, revoir = false, tm = 0, attente = null, horsLigne = false, ouvrir = location.hash.slice(1);

const quand = (d) => {
  const x = new Date(d), min = Math.round((Date.now() - x) / 6e4);
  if (min < 60) return "il y a " + Math.max(1, min) + " min";
  return x.toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
};
const parId = (id) => D.news.find((n) => n.id === id) ?? S.save.find((n) => n.id === id);
const toast = (m) => { clearTimeout(tm); $("toast").textContent = m; $("toast").hidden = false; tm = setTimeout(() => ($("toast").hidden = true), 5000); };

const ic = { save: '<path d="M6 3h12v18l-6-5-6 5z"/>', follow: '<path d="M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.9 6.4 20l1.3-6.2L3 9.5l6.3-.7z"/>', less: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>', more: '<path d="M9 5l7 7-7 7"/>' };
const btn = (a, n, lab, on) => `<button data-a="${a}" data-id="${esc(n.id)}" ${a === "more" ? "" : `aria-pressed="${on}"`}><svg viewBox="0 0 24 24" aria-hidden="true">${ic[a]}</svg>${lab}</button>`;
const partie = (titre, corps) => (corps ? `<section><h3>${titre}</h3>${corps}</section>` : "");
const puces = (l) => (l.length ? `<ul>${l.map((x) => `<li>${x}</li>`).join("")}</ul>` : "");
const card = (n) => `<article class="card ${esc(n.niveau)}" id="${esc(n.id)}"><div class="x"><div class="p front ${n.chiffre ? "" : "sans"}"><p class="meta">${L[n.niveau]} · ${T[n.theme]} · ${quand(n.date)}</p>
${n.chiffre ? `<div><p class="big">${typo(n.chiffre)}</p><p class="bl">${typo(n.legende)}</p></div>` : ""}
<div class="txt"><h2>${typo(n.titre)}</h2><p>${typo(n.resume)}</p>${n.pourquoi ? `<p class="why"><b>Pourquoi ça compte</b> (analyse par IA)<br>${typo(n.pourquoi)}</p>` : ""}
${n.a_verifier ? '<p class="src"><b>Un chiffre de cette carte est à vérifier dans la source.</b></p>' : ""}<p class="src">Source : <a href="${lien(n.sources[0]?.url)}" target="_blank" rel="noopener">${esc(n.sources[0]?.nom)}</a>${n.sources.length > 1 ? ` et ${n.sources.length - 1} autre${n.sources.length > 2 ? "s" : ""}` : ""}</p></div>
<div class="acts">${btn("save", n, "Garder", S.save.some((x) => x.id === n.id))}${btn("follow", n, "Suivre", S.follow.includes(n.theme))}${btn("less", n, "Moins", S.less.includes(n.theme))}${btn("more", n, "Détail")}</div></div>
<div class="p"><div class="det" inert><div><button data-a="back" data-id="${esc(n.id)}">Retour à la news</button><h2>${typo(n.titre)}</h2>
${partie("Contexte", puces(n.contexte.map(typo)))}${partie("À surveiller", n.surveiller && `<p>${typo(n.surveiller)}</p>`)}${partie("Les termes", puces(n.termes.map((t) => `<b>${esc(t.mot)}</b>\u00a0: ${typo(t.sens)}`)))}${partie("Sources", puces(n.sources.map((s) => `<a href="${lien(s.url)}" target="_blank" rel="noopener">${esc(s.nom)}</a>`)))}
<p class="src">Résumé rédigé par IA à partir des extraits des sources. À vérifier avant tout usage professionnel.</p></div></div></div></div></article>`;

const rang = (n) => "uic".indexOf(n.niveau) * 10 + (S.less.includes(n.theme) ? 2 : 0) - (S.follow.includes(n.theme) ? 1 : 0);
// « Moins » ne masque que le courant : les news urgentes et importantes passent toujours.
const choisir = () => D.news.filter((n) => (!theme || n.theme === theme) && (revoir || !vues.has(n.id)) && (theme || n.niveau !== "c" || !S.less.includes(n.theme)))
  .sort((a, b) => rang(a) - rang(b) || b.date.localeCompare(a.date)).slice(0, 60);

let oeil = null;
const drawFeed = () => {
  const a = choisir(), f = $("feed");
  f.innerHTML = a.map(card).join("") + `<div class="end"><h2>Tu es à jour</h2><p>${a.length ? "Tu as fait le tour des news non lues." : "Aucune news non lue" + (theme ? " en " + T[theme] : "") + "."} ${D.maj ? "Dernière mise à jour : " + quand(D.maj) + "." : ""}</p><button data-a="revoir">Revoir les news lues</button></div>`;
  f.scrollTop = 0;
  attente = null; $("neuf").hidden = true;
  f.querySelectorAll(".x").forEach((x) => x.addEventListener("scroll", () => { x.querySelector(".det").inert = x.scrollLeft < x.clientWidth / 2; }, { passive: true }));
  oeil?.disconnect();
  oeil = new IntersectionObserver((l) => l.forEach((e) => {
    clearTimeout(e.target.minuteur);
    if (e.isIntersecting) e.target.minuteur = setTimeout(() => { vues.add(e.target.id); garder("fil-vues", [...vues].slice(-800)); }, 1500);
  }), { root: f, threshold: 0.7 });
  f.querySelectorAll(".card").forEach((c) => oeil.observe(c));
};
const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const drawList = () => {
  const q = norm($("q").value.trim());
  const a = (onlySaved ? S.save : D.news).filter((n) => (!theme || n.theme === theme) && norm([n.titre, n.resume, n.pourquoi, T[n.theme], ...n.contexte].join(" ")).includes(q)).sort((x, y) => y.date.localeCompare(x.date));
  $("rows").innerHTML = a.map((n) => `<button class="row" data-go="${esc(n.id)}"><span class="${n.niveau === "u" ? "lv" : ""}">${L[n.niveau]}</span><span> · ${T[n.theme]} · ${quand(n.date)}</span><b>${typo(n.titre)}</b></button>`).join("") || `<p style="padding:20px 0">${onlySaved ? "Aucune news enregistrée ici. Appuie sur « Garder » dans le fil." : "Aucune news ne correspond."}</p>`;
};
const drawAgenda = () => {
  $("evs").innerHTML = D.agenda.map((e) => `<button class="ev" data-go="${esc(e.id)}"><span>${new Date(e.date + "T12:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</span><b>${typo(e.texte)}</b></button>`).join("") || "<p>Les rendez-vous annoncés dans les news apparaîtront ici.</p>";
  const vieux = D.maj && Date.now() - new Date(D.maj) > 30 * 6e4;
  const notif = !("PushManager" in window) ? "" : Notification.permission === "granted" && lire("fil-abonne", false) ? "<p>Notifications activées sur cet appareil.</p>" : Notification.permission === "denied" ? "<p>Notifications refusées. Tu peux les autoriser dans les réglages de l'appareil.</p>" : '<button data-n="1">Activer les notifications</button>';
  $("etat").innerHTML = `${notif}<p>${horsLigne ? "Hors ligne. " : ""}${D.maj ? "Dernière mise à jour : " + quand(D.maj) + "." : "Première collecte en attente."}</p>${vieux ? '<p class="err">La collecte semble arrêtée depuis plus de 30 minutes.</p>' : ""}${D.alertes.map((x) => `<p>${esc(x)}</p>`).join("")}`;
};
const chips = () => { $("chips").innerHTML = [["", "Tout"], ...Object.entries(T)].map(([k, v]) => `<button data-t="${k}" aria-pressed="${k === theme}">${esc(v)}</button>`).join(""); };
const show = (v) => { view = v; for (const k of ["feed", "list", "agenda"]) { $(k).hidden = k !== v; $("n" + k[0].toUpperCase() + k.slice(1)).setAttribute("aria-pressed", k === v); } if (v !== "feed") $("neuf").hidden = true; else if (attente) $("neuf").hidden = false; if (v === "list") drawList(); drawAgenda(); };
const side = (id, r) => { const x = $(id).querySelector(".x"); x.scrollTo({ left: r ? x.clientWidth : 0, behavior: calm }); };
const go = (id) => {
  const n = parId(id);
  if (!n) return false;
  show("feed");
  if (!$(id)) { $("feed").insertAdjacentHTML("afterbegin", card(n)); const x = $(id).querySelector(".x"); x.addEventListener("scroll", () => { x.querySelector(".det").inert = x.scrollLeft < x.clientWidth / 2; }, { passive: true }); }
  $(id).scrollIntoView(); vues.add(id); garder("fil-vues", [...vues].slice(-800));
  $("feed").focus({ preventScroll: true });
  return true;
};
const cur = () => { const f = $("feed"), k = [...f.children]; return k.reduce((b, e) => (Math.abs(e.offsetTop - f.scrollTop) < Math.abs(b.offsetTop - f.scrollTop) ? e : b), k[0]); };

const appeler = async (route, corps) => {
  const r = await fetch(FIL_API + "/" + route, { method: corps ? "POST" : "GET", headers: { "x-fil-code": encodeURIComponent(code), ...(corps ? { "content-type": "application/json" } : {}) }, body: corps ? JSON.stringify(corps) : undefined });
  if (r.status === 401) throw Object.assign(new Error("Code refusé."), { refus: true });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw Object.assign(new Error(j.erreur ?? "Le serveur ne répond pas."), { aCreer: j.aCreer === true }); }
  return r.json();
};
// L'ordre ne bouge jamais pendant la lecture : les nouveautés attendent derrière un bouton.
const actualiser = async (premier) => {
  try {
    const neuf = await appeler("news");
    const avant = new Set(D.news.map((n) => n.id)), nb = neuf.news.filter((n) => !avant.has(n.id) && !vues.has(n.id)).length;
    horsLigne = false; garder("fil-donnees", neuf);
    const auDebut = $("feed").scrollTop < 5 && (cur()?.className ?? "end") === "end";
    D = neuf;
    if (premier || auDebut) drawFeed();
    else if (nb) { attente = nb; $("neuf").textContent = nb + (nb > 1 ? " nouvelles news" : " nouvelle news"); $("neuf").hidden = view !== "feed"; }
    if (view === "list") drawList();
  } catch (e) {
    if (e.refus) { code = ""; garder("fil-code", ""); accueil("Ce code n'est plus accepté."); return; }
    horsLigne = true;
  }
  drawAgenda();
  if (ouvrir && go(ouvrir)) ouvrir = "";
};

// Sans délai maximal, une étape bloquée par le système laisserait l'écran muet.
const delai = (p, quoi) => Promise.race([p, new Promise((_, non) => setTimeout(() => non(new Error(quoi + " ne répond pas. Ferme et rouvre l'app, puis réessaie.")), 15000))]);
const activer = async () => {
  try {
    if ((await Notification.requestPermission()) !== "granted") { toast("Notifications non autorisées."); return drawAgenda(); }
    const reg = await delai(navigator.serviceWorker.ready, "Le service de fond"), cle = D.vapid ?? (await appeler("news")).vapid;
    const oct = Uint8Array.from(atob(cle.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    const abo = await delai(reg.pushManager.getSubscription().then((a) => a ?? reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: oct })), "Le service de notifications de l'appareil");
    await appeler("abonnement", abo.toJSON());
    garder("fil-abonne", true);
    const { envoyees } = await appeler("essai", {});
    toast(envoyees ? "C'est activé. Une notification d'essai arrive." : "Appareil inscrit, mais l'essai n'est pas parti.");
  } catch (e) { toast("Échec : " + e.message); }
  drawAgenda();
};

// Tant que l'accueil est affiché, le reste est neutralisé pour le clavier et VoiceOver.
const fond = (off) => document.querySelectorAll("header,main,nav").forEach((x) => { x.inert = off; });
const accueil = (erreur = "", creer = false) => {
  const a = $("accueil"); a.hidden = false; fond(true);
  if (iphone && !installee) { a.innerHTML = `<h2>Installe Fil actu</h2><p>Sur iPhone, les notifications ne marchent que depuis l'écran d'accueil.</p><ol><li>Ouvre cette page dans Safari.</li><li>Ouvre le menu à gauche de l'adresse, puis « Partager ». Sur un iOS plus ancien, appuie sur le bouton de partage.</li><li>Choisis « Sur l'écran d'accueil », au besoin après « En voir plus ».</li><li>Ouvre l'app depuis sa nouvelle icône.</li></ol>`; return; }
  // Premier passage : on demande au serveur s'il faut choisir un code ou saisir le sien.
  if (!creer && !erreur) appeler("news").catch((x) => { if (x.aCreer && !$("code")?.value) accueil("", true); });
  a.innerHTML = `${creer ? "<h2>Choisis ton code</h2><p>12 caractères minimum, par exemple quatre mots. Note-le : il te servira aussi sur ton autre appareil.</p>" : "<h2>Bienvenue</h2><p>Saisis ton code d'accès. Il restera enregistré sur cet appareil.</p>"}<form><input id="code" ${creer ? 'type="text" autocomplete="new-password" autocapitalize="none" autocorrect="off" spellcheck="false" minlength="12"' : 'type="password" autocomplete="current-password"'} aria-label="Code d'accès" required><p class="err" role="alert">${esc(erreur)}</p><button>${creer ? "Créer mon code" : "Entrer"}</button></form>`;
  a.querySelector("form").onsubmit = async (e) => {
    e.preventDefault(); code = $("code").value.trim();
    try { if (creer) await appeler("code", { code }); D = await appeler("news"); garder("fil-code", code); garder("fil-donnees", D); a.hidden = true; fond(false); drawFeed(); show("feed"); if ("PushManager" in window && Notification.permission === "default") proposer(); }
    catch (x) { code = ""; a.querySelector(".err").textContent = x.message; }
  };
};
const proposer = () => {
  const a = $("accueil"); a.hidden = false; fond(true);
  a.innerHTML = `<h2>Être prévenu ?</h2><p>Une alerte pour chaque news urgente, six par jour au plus, et trois points par jour : 7\u00a0h\u00a030, 12\u00a0h\u00a030 et 18\u00a0h\u00a030.</p><button data-n="1">Activer les notifications</button><button data-n="0" style="background:none;color:var(--ink);text-decoration:underline;padding:0">Plus tard</button>`;
};

$("feed").addEventListener("click", (e) => {
  const b = e.target.closest("[data-a]"); if (!b) return;
  const a = b.dataset.a;
  if (a === "revoir") { revoir = true; drawFeed(); revoir = false; return; }
  const n = parId(b.dataset.id); if (!n) return;
  if (a === "more" || a === "back") return side(n.id, a === "more");
  let on;
  if (a === "save") { on = !S.save.some((x) => x.id === n.id); S.save = on ? [...S.save, n] : S.save.filter((x) => x.id !== n.id); }
  else { on = !S[a].includes(n.theme); S[a] = on ? [...S[a], n.theme] : S[a].filter((x) => x !== n.theme); if (on) { const o = a === "less" ? "follow" : "less"; S[o] = S[o].filter((x) => x !== n.theme); } }
  garder("fil-prefs", S);
  $("feed").querySelectorAll(".acts button[aria-pressed]").forEach((x) => { const m = parId(x.dataset.id), k = x.dataset.a; if (m) x.setAttribute("aria-pressed", k === "save" ? S.save.some((y) => y.id === m.id) : S[k].includes(m.theme)); });
  toast(a === "save" ? (on ? "News enregistrée, à retrouver dans la liste." : "News retirée des enregistrées.") : !on ? `Réglage retiré pour ${T[n.theme]}.` : a === "follow" ? `${T[n.theme]} passera en premier à ta prochaine ouverture.` : `Moins de ${T[n.theme]} à ta prochaine ouverture. Les news majeures restent.`);
});
$("neuf").onclick = drawFeed;
$("chips").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; theme = b.dataset.t; chips(); drawFeed(); view === "list" ? drawList() : show("feed"); });
for (const i of ["rows", "evs"]) $(i).addEventListener("click", (e) => { const b = e.target.closest("[data-go]"); if (b) go(b.dataset.go); });
for (const i of ["accueil", "etat"]) $(i).addEventListener("click", (e) => { const b = e.target.closest("[data-n]"); if (!b) return; if (i === "accueil") { $("accueil").hidden = true; fond(false); } if (b.dataset.n === "1") activer(); });
$("q").addEventListener("input", drawList);
$("sv").onclick = () => { onlySaved = !onlySaved; $("sv").setAttribute("aria-pressed", onlySaved); drawList(); };
$("nFeed").onclick = () => show("feed"); $("nList").onclick = () => show("list"); $("nAgenda").onclick = () => show("agenda");
addEventListener("keydown", (e) => {
  if (view !== "feed" || !$("accueil").hidden || e.metaKey || e.ctrlKey || e.altKey || e.target.closest("input")) return;
  const c = cur(), k = e.key;
  if (k === "ArrowDown" || k === "ArrowUp") { e.preventDefault(); (k === "ArrowDown" ? c.nextElementSibling : c.previousElementSibling)?.scrollIntoView({ behavior: calm }); }
  else if ((k === "ArrowRight" || k === "ArrowLeft") && c.id) { e.preventDefault(); side(c.id, k === "ArrowRight"); }
});
document.addEventListener("visibilitychange", () => { if (!document.hidden && code) actualiser(); });
setInterval(() => { if (!document.hidden && code) actualiser(); }, 3e5);
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
  navigator.serviceWorker.addEventListener("message", (e) => { ouvrir = e.data?.id || ""; actualiser(true); });
}
chips(); drawFeed(); show("feed");
if (code) actualiser(true); else accueil();
}
