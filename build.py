#!/usr/bin/env python3
"""Erzeugt index.html und die SEO-Tool-Seiten unter /tools aus einer Quelle.
Aufruf: python3 build.py   (danach committen – die Seite ist rein statisch)."""
import json, html, pathlib

ROOT = pathlib.Path(__file__).parent
PARTS = ROOT / "seiten"
OUT = ROOT / "public"

LOGO = '''<svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="#0A0A0A" stroke-width="2"><rect x="7" y="5" width="18" height="23" rx="2"/><path d="M11 5v23"/><circle cx="17.6" cy="14" r="2.2"/><circle cx="22.4" cy="14" r="2.2"/><path d="M19.8 14h0.4"/><path d="M17 19q2.5 2 5 0"/><path d="M20 5V2"/><circle cx="20" cy="1.6" r="1.2" fill="#0A0A0A"/></svg>'''
FAVICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%23FFFFFF'/%3E%3Cg fill='none' stroke='%230A0A0A' stroke-width='2'%3E%3Crect x='8' y='6' width='16' height='21' rx='2'/%3E%3Cpath d='M12 6v21'/%3E%3C/g%3E%3Ccircle cx='17' cy='14' r='1.5' fill='%230A0A0A'/%3E%3Ccircle cx='21' cy='14' r='1.5' fill='%230A0A0A'/%3E%3C/svg%3E"

DOMAIN = "https://www.selfpublishbot.de"

def head(title, desc, extra="", path="/"):
    return f'''<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">
<meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(desc)}">
<meta property="og:type" content="website">
<link rel="canonical" href="{DOMAIN}{path}">
<meta property="og:url" content="{DOMAIN}{path}">
<link rel="icon" href="{FAVICON}">
<link rel="preload" href="/assets/fonts/cormorant-garamond-latin-600-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css">
<link rel="stylesheet" href="/assets/magic.css">
<link rel="stylesheet" href="/assets/clean.css">
<meta name="theme-color" content="#ffffff">
{extra}</head>
<body>
<header>
<div class="wrap">
<a class="logo" href="/"><span>SELFPUBLISHBOT</span></a>
<nav aria-label="Hauptnavigation">
<a href="/#buecher">Regal</a>
<a href="/#hoerbuecher">Hörbücher</a>
<a href="/preise.html">Preise</a>
<a href="/app">Meine Bücher</a>
<a class="btn btn-primary" href="/#start">Buch schreiben</a>
<details class="mmenu"><summary aria-label="Menü öffnen"><span></span><span></span><span></span></summary><div class="mmenu-box"><a href="/#start">Buch schreiben</a><a href="/#buecher">Regal</a><a href="/#hoerbuecher">Hörbücher kaufen</a><a href="/#tools">Kostenlose Werkzeuge</a><a href="/preise.html">Preise</a><a href="/app">Meine Bücher</a><a href="/partner">Für Verlage</a></div></details>
</nav>
</div>
</header>
'''

FOOT = '''<footer>
<div class="wrap">
<span>© 2026 Selfpublishbot · Hamburg</span>
<span style="display:flex;gap:20px;flex-wrap:wrap"><a href="/#tools">Tools</a><a href="/preise.html">Preise</a><a href="/connector.html">Connector</a><a href="/ratgeber/">Ratgeber</a><a href="/presse.html">Presse</a><a href="/partner">Für Verlage &amp; Agenturen</a><a href="/bibliotheksordnung.html">Bibliotheksordnung</a><a href="/impressum.html">Impressum</a><a href="/datenschutz.html">Datenschutz</a></span>
</div>
</footer>
'''

ICON = {
 'titel': '<path d="M5 6h14M12 6v13"/>',
 'klappen': '<path d="M5 4h10l4 4v12H5z"/><path d="M9 11h6M9 15h6"/>',
 'cover': '<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M7 18l3-3 3 2 4-4"/>',
 'glied': '<path d="M8 6h11M8 12h11M8 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
 'hoer': '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><rect x="3" y="15" width="4" height="6" rx="1.5"/><rect x="17" y="15" width="4" height="6" rx="1.5"/>',
 'chat': '<path d="M4 5h16v10H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
}
def icon(k):
    return f'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0A0A0A" stroke-width="1.6" aria-hidden="true">{ICON[k]}</svg>'

HERKUNFT = [
 ("eigen", "✓", "Eigene Worte · KI als Hilfsmittel", "Geschrieben in der Autorenwerkstatt: jede Idee und jedes Wort vom Autor, die KI nur für Rechtschreibung, Grammatik und Rückfragen. Jeder Abschnitt wird bewusst freigegeben und dokumentiert – so, wie Verlage es erwarten."),
 ("selbst", "✎", "Selbst erzählt", "Mindestens 70 % des Buchs in deinen eigenen Worten – diktiert oder getippt, von der KI nur geglättet."),
 ("mitki", "✎✦", "Eigene Geschichte · mit KI erzählt", "Nicht jeder hat die Zeit oder das Talent zum Schreiben – aber viele haben großartige Geschichten. Deine Geschichte, deine Inhalte, die KI hilft beim Erzählen. Ab 30 % eigene Worte oder überwiegend eigene Inhalte."),
 ("ki", "✦", "KI-erzählt", "Die KI hat das Buch aus deinen Stichworten, Chats oder Ideen geschrieben."),
]

TOOLS = json.loads((PARTS / "tools.json").read_text(encoding="utf-8"))

def tool_cards():
    out = []
    for t in TOOLS:
        out.append(f'<a class="tool" href="/tools/{t["slug"]}.html"><span class="ic">{icon(t["icon"])}</span><h3>{html.escape(t["name"])}</h3><p>{html.escape(t["card"])}</p><span class="go">→</span></a>')
    return "\n".join(out)

# ---------- Startseite ----------
def build_index():
    page = (PARTS / "index.body.html").read_text(encoding="utf-8")
    page = page.replace("{{TOOLS}}", tool_cards())
    page = page.replace("{{TEMPLATE}}", (PARTS / "leseprobe-rueckkehr.html").read_text(encoding="utf-8"))
    page = page.replace("{{SCRIPT}}", (PARTS / "index.js").read_text(encoding="utf-8"))
    ld = {"@context": "https://schema.org", "@type": "WebApplication", "name": "Selfpublishbot",
          "applicationCategory": "WritingApplication", "inLanguage": "de",
          "description": "Veröffentliche dein eigenes Buch und Hörbuch mit KI – mit kostenlosen Tools für Titel, Klappentext, Cover und Gliederung.",
          "offers": {"@type": "Offer", "price": "0", "priceCurrency": "EUR"}}
    extra = f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>\n'
    doc = head("Selfpublishbot – Veröffentliche dein Buch mit KI",
               "Erzähl dein Buch in einem Satz – der Selfpublishbot macht Titel, Cover, Klappentext und die erste Seite daraus. Kostenlose KI-Tools für Selfpublisher.", extra)
    doc += page + FOOT + '<script src="/assets/covers.js"></script>\n<script src="/assets/magic.js"></script>\n<script src="/assets/app.js"></script>\n<script>\n' + (PARTS / "index.js").read_text(encoding="utf-8") + '\n</script>\n</body>\n</html>\n'
    doc = doc.replace('{{SCRIPT}}', '')
    (OUT / "index.html").write_text(doc, encoding="utf-8")

# ---------- Tool-Seiten ----------
def build_tool(t):
    others = "".join(f'<a href="/tools/{o["slug"]}.html">{html.escape(o["name"])}</a>' for o in TOOLS if o["slug"] != t["slug"])
    faq_html = "".join(f'<details><summary>{html.escape(q)}</summary><p>{html.escape(a)}</p></details>' for q, a in t["faq"])
    steps = "".join(f'<li>{html.escape(s)}</li>' for s in t["how"])
    tips = "".join(f'<li>{html.escape(s)}</li>' for s in t["tips"])
    ld = [{"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in t["faq"]]},
          {"@context": "https://schema.org", "@type": "WebApplication", "name": t["name"] + " – Selfpublishbot",
           "applicationCategory": "WritingApplication", "inLanguage": "de",
           "offers": {"@type": "Offer", "price": "0", "priceCurrency": "EUR"}}]
    extra = "".join(f'<script type="application/ld+json">{json.dumps(x, ensure_ascii=False)}</script>\n' for x in ld)
    doc = head(t["title"], t["desc"], extra, f'/tools/{t["slug"]}.html')
    doc += f'''<main>
<section class="tp">
<p class="crumb"><a href="/">Selfpublishbot</a> › <a href="/#tools">Tools</a> › {html.escape(t["name"])}</p>
<h1 class="serif">{html.escape(t["h1"])}</h1>
<p class="lede">{html.escape(t["lede"])}</p>
<div class="tbox" id="tool" data-mode="{t["mode"]}">
{t["form"]}
<p class="status" id="st" role="status" aria-live="polite"></p>
<div class="out" id="out"></div>
</div>
</section>
<section class="tp seo">
<h2 class="serif">So funktioniert der {html.escape(t["name"])}</h2>
<ol>{steps}</ol>
<h2 class="serif" style="margin-top:34px">{html.escape(t["tipsTitle"])}</h2>
<ul>{tips}</ul>
<div class="card" style="margin-top:34px"><h2 class="serif" style="margin-top:0">Vom Tool zum fertigen Buch</h2><p>{html.escape(t["bridge"])}</p><div class="row" style="justify-content:flex-start"><a class="btn btn-primary" href="/#chat">Mein Buch in einem Satz starten</a></div></div>
<h2 class="serif" style="margin-top:34px">Häufige Fragen</h2>
<div class="faq">{faq_html}</div>
<h2 class="serif" style="margin-top:34px">Weitere kostenlose Tools</h2>
<div class="more">{others}</div>
</section>
</main>
'''
    doc += FOOT + '<script src="/assets/covers.js"></script>\n<script src="/assets/magic.js"></script>\n<script src="/assets/app.js"></script>\n<script src="/assets/tools.js"></script>\n</body>\n</html>\n'
    (OUT / "tools" / f'{t["slug"]}.html').write_text(doc, encoding="utf-8")

# ---------- Bibliotheksordnung ----------
def build_ordnung():
    seals = "".join(f'<div class="it"><span class="seal s{a} big"><span><small>AB</small>{a}</span></span><b>{n}</b><span>{d}</span></div>' for a, n, d in [
        (0, "Für alle", "Keine Ängste, keine Gewalt."), (6, "Ab 6", "Leichte Spannung, kindgerecht aufgelöst."),
        (12, "Ab 12", "Ernste Themen, Verlust, Streit – ohne drastische Details."),
        (16, "Ab 16", "Gewalt, Rausch, Horror, seelische Abgründe, Andeutungen unter Erwachsenen."),
        (18, "Ab 18", "Drastische Gewalt, explizite einvernehmliche Szenen unter Erwachsenen. Nur nach Altersprüfung.")])
    herk = "".join(f'<div class="it"><span class="hsiegel {k}">{z}</span><b>{n}</b><span>{d}</span></div>' for k, z, n, d in HERKUNFT)
    body = f"""<main class="law">
<p class="crumb"><a href="/">Selfpublishbot</a> › Bibliotheksordnung</p>
<p class="eyebrow">Die Bibliothek der erzählten Leben</p>
<h1 class="serif">Die Bibliotheksordnung</h1>
<p>Jede Geschichte darf erzählt werden – aber nicht jede gehört ins öffentliche Regal. Diese Ordnung regelt, wie Bücher eingeordnet werden, was wir nicht aufnehmen und wie Bewertungen funktionieren. Stand: November 2026.</p>

<h2 class="serif">1. Das Siegel: Altersempfehlung für jedes Buch</h2>
<p>Bevor ein Buch ins öffentliche Regal kommt, liest die KI der Bibliothek den Text, ordnet Genre und Inhalte ein und vergibt ein Siegel. Das Siegel ist eine eigene Empfehlung der Bibliothek – keine amtliche Freigabe und keine Kennzeichnung der FSK oder USK.</p>
<div class="seals">{seals}</div>
<p>Zusätzlich nennt die KI Inhaltshinweise (z. B. „Gewalt“, „Verlust“, „Rausch“), damit Leserinnen und Leser vorher wissen, worauf sie sich einlassen. Ist sich die KI unsicher, liest ein Mensch gegen, bevor das Buch erscheint. Bücher mit dem Siegel „ab 18“ werden erst nach einer Altersprüfung zugänglich.</p>

<h2 class="serif">2. Das Herkunftssiegel: Wie viel Mensch steckt im Buch?</h2>
<p>Jedes Buch ist willkommen – ob du es Wort für Wort selbst erzählt hast oder die KI es aus deinen Stichworten geschrieben hat. Das Herkunftssiegel macht nur ehrlich sichtbar, wie es entstanden ist.</p>
<div class="seals">{herk}</div>
<p><b>So wird es vergeben.</b> Geschrieben wird mit Claude oder ChatGPT über den Selfpublishbot-Connector. Jede Nachricht, in der du deine Geschichte erzählst oder diktierst, wird dabei unverändert als Rohtext gesichert – mit allen „Ähs“ und Umwegen. Beim Einreichen vergleicht die Bibliothek das fertige Buch Satz für Satz mit diesen Rohtexten und berechnet die <b>Diktat-Quote</b>: den Anteil der Sätze, die auf deine eigenen Worte zurückgehen.</p>
<ul>
<li>Zuerst gibst du selbst an, wie du gearbeitet hast. Liegt der Nachweis darunter, richtet sich das Siegel nach dem Nachweis.</li>
<li>Bücher, die über viele Diktate und Tage entstehen, sind glaubwürdiger als ein einziger großer Upload. Eingefügte fertige Texte zählen, werden aber von einem Menschen gegengelesen.</li>
<li>Die Diktat-Quote ist ein starkes Indiz, kein forensischer Beweis. Bei Auffälligkeiten und vor jeder Vorstellung im Scout-Programm liest ein Mensch gegen. Wer bewusst falsche Angaben macht, fliegt aus Bestenliste und Scout-Programm.</li>
<li>Deine Rohtexte sind privat. Sie dienen nur dem Nachweis und werden nie veröffentlicht.</li>
</ul>

<h2 class="serif">3. Was nie ins Regal kommt</h2>
<div class="box no"><h3>Absolute Grenzen</h3><ul>
<li>Jede sexuelle oder sexualisierte Darstellung von Minderjährigen – auch fiktiv, auch angedeutet.</li>
<li>Pornografie sowie sexuelle Inhalte über reale, erkennbare Personen.</li>
<li>Anleitungen zum Bau von Waffen oder Sprengstoff, zur Herstellung von Drogen, zu Selbstverletzung oder Suizid.</li>
<li>Verherrlichung von Terror, Völkermord oder Gewalt gegen Menschengruppen.</li>
<li>Hetze gegen Menschen wegen Herkunft, Religion, Geschlecht, Behinderung oder sexueller Orientierung.</li>
<li>Bloßstellung, Verleumdung oder private Daten realer Privatpersonen ohne deren Einverständnis.</li>
<li>Kopien fremder, urheberrechtlich geschützter Werke.</li>
</ul></div>
<div class="box"><h3>Erlaubt, mit passendem Siegel</h3><ul>
<li>Schweres im eigenen Leben: Krankheit, Sucht, Trauer, Gewalt, die man erlebt hat – ehrlich erzählt, ohne Anleitung.</li>
<li>Krimis, Thriller und Horror mit Gewalt im Dienst der Geschichte.</li>
<li>Liebe und Sexualität unter Erwachsenen – angedeutet ab 16, explizit nur ab 18 und nach Altersprüfung.</li>
<li>Kritik an Personen des öffentlichen Lebens, Firmen und Institutionen, solange sie auf Tatsachen beruht.</li>
</ul></div>

<h2 class="serif">4. Echte Menschen in deinem Buch</h2>
<p>Lebensgeschichten handeln von echten Menschen. Für das öffentliche Regal macht die KI Namen von Privatpersonen vorher unkenntlich. Wer sich in einem Buch erkennt und verletzt fühlt, kann sich jederzeit an uns wenden – wir prüfen das Buch dann von Hand.</p>

<h2 class="serif">5. Sterne, Rezensionen und die Bestenliste</h2>
<ul>
<li>Jede Leserin und jeder Leser vergibt 1 bis 5 Sterne – eine Stimme je Gerät und Buch. Wer erneut bewertet, ändert seine eigene Stimme.</li>
<li>Rezensionen erscheinen öffentlich. Beleidigungen, Werbung, Spam und persönliche Angriffe auf Autorinnen und Autoren entfernen wir.</li>
<li>Die Bestenliste lässt sich nach Herkunftssiegel filtern – wer nur selbst erzählte Bücher lesen will, kann das.</li>
<li>Die Bestenliste sortiert nach einer gewichteten Sternewertung: Wenige Stimmen zählen weniger, damit ein einzelnes Lob nicht für Platz 1 reicht.</li>
<li>Gekaufte oder selbst geschriebene Bewertungen sind verboten und führen zum Ausschluss des Buchs aus der Bestenliste.</li>
</ul>

<h2 class="serif">6. Melden</h2>
<p>Du hast ein Buch oder eine Rezension gefunden, die gegen diese Ordnung verstößt? Schreib uns an <a href="mailto:marcel@offmarketpool.com?subject=Meldung%20Selfpublishbot">marcel@offmarketpool.com</a> mit dem Titel des Buchs. Wir prüfen jede Meldung.</p>
</main>
"""
    doc = head("Bibliotheksordnung – Selfpublishbot", "Wie die Bibliothek Bücher einordnet: Altersempfehlung ab 0, 6, 12, 16 und 18, Herkunftssiegel mit Diktat-Quote, Inhaltshinweise, was nie ins Regal kommt und wie Sterne und Bestenliste funktionieren.", "", "/bibliotheksordnung.html")
    doc += body + FOOT + '<script src="/assets/magic.js"></script>\n</body>\n</html>\n'
    (OUT / "bibliotheksordnung.html").write_text(doc, encoding="utf-8")

# ---------- Preise ----------
def vormerken(paket):
    import urllib.parse
    q = urllib.parse.quote
    return ("mailto:marcel@offmarketpool.com?subject=" + q("Selfpublishbot – " + paket + " vormerken")
            + "&body=" + q("Ich möchte das Paket „" + paket + "“ zum Start vormerken.\n\nWorum geht es in meinem Buch (ein Satz):\n"))

PAKETE = [
 ("E-Book", "29 €", "einmalig", "Dein Buch als E-Book in der Welt.", [
   "Eigene ISBN", "E-Book als EPUB und PDF", "Platz im öffentlichen Regal mit Siegel",
   "Listung bei Amazon Kindle, Apple Books und Tolino", "Verkauf im Regal – 70 % für dich"], False),
 ("Hörbuch", "79 €", "einmalig", "Dein Buch zum Hören – mit einer Stimme, die zu ihm passt.", [
   "Alles aus dem E-Book-Paket", "Komplettes Hörbuch mit KI-Stimme deiner Wahl", "Kapitelmarken und Hörprobe fürs Regal",
   "MP3-Download für dich und deine Leute", "Verteilung an Hörbuch-Plattformen, soweit sie KI-Stimmen zulassen"], True),
 ("Komplett", "199 €", "einmalig", "E-Book, Hörbuch und gedrucktes Buch – das volle Werk.", [
   "Alles aus dem Hörbuch-Paket", "Druckvorlage mit Buchrücken und Rückseite",
   "Taschenbuch und Hardcover im Buchhandel bestellbar (Print on Demand)", "Ein gedrucktes Hardcover für dein eigenes Regal",
   "Ein Mensch liest gegen, bevor es erscheint"], False),
]

PREIS_FAQ = [
 ("Was kostet das Schreiben?", "Nichts. Du erzählst Bernd deine Geschichte, überarbeitest sie, lässt dir Cover und Klappentext machen – alles kostenlos. Bezahlt wird erst, wenn du dein Buch veröffentlichst oder drucken lässt."),
 ("Wem gehören die Rechte an meinem Buch?", "Dir. Du räumst der Bibliothek nur das Recht ein, dein Buch im Regal zu zeigen und in deinem Auftrag zu vertreiben. Du kannst es jederzeit zurückziehen und auch woanders veröffentlichen – nichts ist exklusiv."),
 ("Wie werde ich bezahlt, wenn Leser mein Buch kaufen?", "Du legst den Preis fest. Von jedem Verkauf im Regal gehen 70 % an dich, 30 % behält die Bibliothek für Betrieb, Zahlungsabwicklung und Reichweite. Abgerechnet wird monatlich."),
 ("Was passiert im Scout-Programm?", "Bücher, die in der Bestenliste oben stehen, stellen wir Verlagen, Literaturagenturen sowie Hörspiel- und Filmproduktionen vor. Für dich kostet das nichts. Nur wenn ein Vertrag zustande kommt, fällt eine Provision von 15 % auf deine Honorare an – wie bei einer Literaturagentur üblich."),
 ("Was bedeutet das Herkunftssiegel?", "Jedes Buch bekommt ein Siegel, das zeigt, wie viel Mensch drinsteckt: „Eigene Worte · KI als Hilfsmittel“, „Selbst erzählt“, „Eigene Geschichte · mit KI erzählt“ oder „KI-erzählt“. Berechnet wird es aus deinen gesicherten Diktaten – jede Stufe ist willkommen und kostet dasselbe."),
 ("Ab wann kann ich buchen?", "Der Selfpublishbot öffnet seine Türen mit dem Alpha-Start. Wer sich jetzt vormerkt, bekommt als Erstes eine Einladung."),
 ("Sind die Preise inklusive Mehrwertsteuer?", "Ja, alle Preise sind Endpreise inklusive 19 % MwSt. Beim Geschenkbuch ist der Versand innerhalb Deutschlands enthalten."),
]

def build_preise():
    cards = ""
    for name, preis, art, claim, items, top in PAKETE:
        li = "".join("<li>" + html.escape(i) + "</li>" for i in items)
        badge = '<span class="pbadge">Beliebt</span>' if top else ""
        cls = "pcard top" if top else "pcard"
        btn = "btn-primary" if top else "btn-ghost"
        cards += (f'<div class="{cls}">{badge}<h3 class="serif">{name}</h3><p class="pp"><b>{preis}</b> <span>{art}</span></p>'
                  f'<p class="pc">{html.escape(claim)}</p><ul>{li}</ul>'
                  f'<a class="btn {btn}" href="{html.escape(vormerken(name))}" data-buchen>Zum Start vormerken</a></div>')
    faq_html = "".join(f'<details><summary>{html.escape(q)}</summary><p>{html.escape(a)}</p></details>' for q, a in PREIS_FAQ)
    ld = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in PREIS_FAQ]}
    gift = html.escape(vormerken("Geschenkbuch"))
    body = f"""<main>
<section class="wrap" style="padding-top:40px">
<p class="crumb"><a href="/">Selfpublishbot</a> › Preise</p>
<p class="eyebrow">Preise</p>
<h1 class="serif" style="font-size:46px;margin:0;max-width:820px;line-height:1.1">Schreiben ist kostenlos. Du zahlst erst, wenn dein Buch in die Welt geht.</h1>
<p class="lead">Erzähl Bernd deine Geschichte, so oft du willst. Erst beim Veröffentlichen, Vertonen oder Drucken wählst du ein Paket – einmalig, ohne Abo.</p>
<div class="pgrid">{cards}</div>
</section>

<section id="lektorat" class="wrap block" hidden>
<p class="eyebrow">Lektorat</p>
<h2 class="h serif">Bevor es erscheint: noch einmal gründlich drüberlesen.</h2>
<div class="pgrid" style="margin-top:28px">
<div class="pcard"><h3 class="serif">KI-Lektorat</h3><p class="pp"><b>0 €</b> <span>in der Werkstatt</span></p><p class="pc">Sprachlektorat in vier Stufen, vom leisen Glätten bis zum strengen Verlagsmodus.</p><ul><li>Du siehst jede Änderung im Vergleich</li><li>Nichts wird ohne deine Freigabe übernommen</li><li>Dein Original bleibt immer erhalten</li></ul></div>
<div class="pcard"><h3 class="serif">Korrektorat</h3><p class="pp"><b>2,90 €</b> <span>je Normseite</span></p><p class="pc">Ein Mensch prüft Rechtschreibung, Grammatik und Zeichensetzung.</p><ul><li>Normseite = 1.500 Zeichen</li><li>Mindestens 49 €</li><li>Den Preis für dein Buch siehst du vorab</li></ul></div>
<div class="pcard top"><h3 class="serif">Lektorat</h3><p class="pp"><b>5,90 €</b> <span>je Normseite</span></p><p class="pc">Ein Mensch arbeitet an Stil, Verständlichkeit, Logik und Spannungsbogen.</p><ul><li>Anmerkungen direkt am Text</li><li>Korrektorat inklusive</li><li>Mindestens 49 €</li></ul></div>
<div class="pcard"><h3 class="serif">Übersetzung</h3><p class="pp"><b>1,90 €</b> <span>je Normseite</span></p><p class="pc">Dein Buch auf Englisch, Spanisch, Französisch und mehr – von KI übersetzt, von einem Menschen gegengelesen.</p><ul><li>Eigene Ausgabe mit eigener ISBN</li><li>Mindestens 49 €</li></ul></div>
</div>
</section>

<section id="geschenk" class="wrap block">
<div class="card gift">
<p class="eyebrow">Das Geschenkbuch</p>
<h2 class="serif">Schenk ein Jahr. Gebunden.</h2>
<p>Mach aus deinem letzten Jahr ein Buch und leg es Freunden unter den Baum. Oder schreib mit der Oma ihr Leben auf, mit den Eltern die Geschichte eurer Familie, zur Hochzeit eure Geschichte zu zweit.</p>
<ul class="glist"><li>Hardcover mit deinem Cover und Lesebändchen</li><li><b>49 €</b> pro Exemplar inkl. Versand in Deutschland</li><li>Ab 5 Exemplaren <b>39 €</b> pro Stück – für die ganze Familie</li><li>Auf Wunsch mit persönlicher Widmung auf der ersten Seite</li></ul>
<div class="row" style="justify-content:flex-start"><a class="btn btn-primary" href="{gift}">Geschenkbuch vormerken</a></div>
</div>
</section>

<section class="wrap block">
<p class="eyebrow">Mit deinem Buch verdienen</p>
<h2 class="h serif">Das Regal zahlt dich aus. Und manchmal öffnet es Türen.</h2>
<div class="two" style="margin-top:28px">
<div class="card"><h2 class="serif">70 % für dich</h2><p>Stell dein Buch ins öffentliche Regal und leg deinen Preis fest. Leseprobe und Hörprobe bleiben für alle frei – wer weiterlesen oder weiterhören will, kauft. Von jedem Verkauf gehen 70 % an dich, monatlich abgerechnet.</p></div>
<div class="card"><h2 class="serif">Das Scout-Programm</h2><p>Die Bücher, die in der Bestenliste ganz oben stehen, stellen wir Verlagen, Literaturagenturen und Produktionen für Hörspiel, Film und Serie vor. Für dich kostenlos – nur bei Vertrag 15 % Provision, wie bei einer Literaturagentur üblich. Deine Rechte bleiben deine.</p></div>
</div>
</section>

<section class="tp seo" style="padding-top:72px">
<h2 class="serif">Häufige Fragen</h2>
<div class="faq">{faq_html}</div>
</section>
</main>
"""
    doc = head("Preise – Selfpublishbot: Buch kostenlos schreiben, ab 29 € veröffentlichen",
               "Buch mit KI kostenlos schreiben und erst beim Veröffentlichen zahlen: E-Book 29 €, Hörbuch 79 €, Komplett mit Druck 199 €, Geschenkbuch als Hardcover ab 39 €. 70 % für Autor:innen.",
               '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False) + '</script>\n', "/preise.html")
    freischalten = ('<script>fetch("/api/web/pakete").then(r=>r.json()).then(j=>{if(!j.aktiv)return;'
                    'document.getElementById("lektorat").hidden=false;'
                    'document.querySelectorAll("[data-buchen]").forEach(a=>{a.href="/app#buecher";a.textContent="Jetzt buchen"});'
                    '}).catch(()=>{})</script>\n')
    doc += body + FOOT + '<script src="/assets/magic.js"></script>\n' + freischalten + '</body>\n</html>\n'
    (OUT / "preise.html").write_text(doc, encoding="utf-8")

# ---------- Connector ----------
def build_connector():
    body = """<main class="law">
<p class="crumb"><a href="/">Selfpublishbot</a> › Connector</p>
<p class="eyebrow">Schreiben, wo du sowieso mit der KI sprichst</p>
<h1 class="serif">Der Selfpublishbot-Connector</h1>
<p>Dein Buch entsteht nicht auf dieser Website, sondern im Gespräch mit Claude oder ChatGPT. Du erzählst oder diktierst, die KI fragt nach wie ein guter Lektor, und der Connector legt alles in deiner Bibliothek ab: deine Rohtexte, die Kapitel und am Ende das Herkunftssiegel.</p>
<div class="box"><h3>Connector-Adresse</h3><p style="margin:0"><code style="font-size:17px;color:var(--accent);word-break:break-all">https://www.selfpublishbot.de/mcp</code></p></div>

<h2 class="serif">In Claude verbinden</h2>
<ol>
<li>Öffne in Claude die Einstellungen und dort den Bereich für Connectoren.</li>
<li>Wähle „Benutzerdefinierten Connector hinzufügen“, gib ihm den Namen „Selfpublishbot“ und trag die Adresse oben ein.</li>
<li>Mit deiner E-Mail anmelden (Code per Mail, kein Passwort) und zustimmen.</li>
<li>Starte einen neuen Chat und sag: „Ich möchte mit dem Selfpublishbot ein Buch schreiben.“</li>
</ol>
<h2 class="serif">In ChatGPT verbinden</h2>
<p>In ChatGPT lassen sich eigene Connectoren in den Einstellungen unter den Apps bzw. Connectoren hinzufügen (je nach Tarif im Entwicklermodus). Adresse wie oben eintragen und mit deiner E-Mail anmelden.</p>
<p>Lieber ohne KI-Konto? Schreib direkt in der <a href="/app">Web-App</a> – dort siehst du auch alle deine Bücher.</p>

<h2 class="serif">So schreibst du</h2>
<ol>
<li><b>Buch anlegen.</b> Das Buch liegt in deinem Konto – in jedem neuen Chat, in der Web-App und in der App schreibst du einfach weiter. Bücher aus dem ersten Connector mit Buch-ID und Schlüssel holt die KI auf Zuruf in dein Konto.</li>
<li><b>Erzählen oder diktieren.</b> Nutz die Spracheingabe von Claude oder ChatGPT wie ein Diktiergerät. Jede deiner Nachrichten wird unverändert als Rohtext gesichert.</li>
<li><b>Kapitel formen.</b> Die KI ordnet, glättet und fragt nach. Je mehr deiner eigenen Sätze stehen bleiben, desto höher deine Diktat-Quote.</li>
<li><b>Prüfen und einreichen.</b> Jederzeit „Wie ist meine Diktat-Quote?“ fragen. Zum Schluss gibst du an, wie du gearbeitet hast, und reichst das Buch bei der Bibliothek ein.</li>
</ol>

<h2 class="serif">Das Herkunftssiegel</h2>
<div class="seals">""" + "".join(f'<div class="it"><span class="hsiegel {k}">{z}</span><b>{n}</b><span>{d}</span></div>' for k, z, n, d in HERKUNFT) + """</div>
<p>Wie das Siegel berechnet wird und was es nicht kann, steht in der <a href="/bibliotheksordnung.html">Bibliotheksordnung</a>.</p>
<p style="margin-top:28px"><a class="btn btn-primary" href="/preise.html">Was es kostet</a></p>
</main>
"""
    doc = head("Connector – Buch schreiben mit Claude oder ChatGPT | Selfpublishbot",
               "Verbinde den Selfpublishbot mit Claude oder ChatGPT: Buch diktieren, Kapitel formen, Herkunftssiegel mit Diktat-Quote erhalten und bei der Bibliothek einreichen.", "", "/connector.html")
    doc += body + FOOT + '<script src="/assets/magic.js"></script>\n</body>\n</html>\n'
    (OUT / "connector.html").write_text(doc, encoding="utf-8")
def build_kauf():
    body = """<main class="law" style="max-width:760px;margin:0 auto;padding:56px 24px 80px">
<h1 class="serif" style="font-size:40px;margin:0 0 8px">Deine Hörbücher</h1>
<p id="kStatus" class="note" role="status" aria-live="polite" style="font-size:16px">Einen Moment – ich hole deine Downloads …</p>
<div id="kList"></div>
<p class="note" style="margin-top:28px">Die Links gelten eine Stunde und werden bei jedem Öffnen dieser Seite neu erzeugt. Speichere dir diese Seite als Lesezeichen – über sie kannst du jederzeit erneut herunterladen. Fragen? <a href="mailto:marcel@offmarketpool.com">marcel@offmarketpool.com</a></p>
</main>
<script>
(function(){
var id=new URLSearchParams(location.search).get('session_id'),st=document.getElementById('kStatus'),li=document.getElementById('kList');
function esc(t){var d=document.createElement('div');d.textContent=t;return d.innerHTML;}
if(!id){st.textContent='Kein Kauf gefunden. Bitte nutze den Link aus deiner E-Mail.';return;}
fetch('/api/hoerbuch/download?session_id='+encodeURIComponent(id)).then(function(r){return r.json().then(function(j){return {ok:r.ok,j:j};});}).then(function(x){
 if(!x.ok){st.textContent=x.j&&x.j.error==='nicht_bezahlt'?'Die Zahlung ist noch nicht bestätigt. Bitte lade die Seite in einer Minute neu.':'Das hat nicht geklappt – bitte lade die Seite neu.';return;}
 st.textContent='Danke für deinen Kauf! Viel Spaß beim Hören.';
 x.j.buecher.forEach(function(b){var h=(b.cover?'<img class="dl-cv" src="'+esc(b.cover)+'" alt="">':'')+'<h2 class="serif" style="margin:28px 0 2px">'+esc(b.titel)+'</h2><p class="note">'+esc(b.untertitel)+'</p>';
  if(!b.dateien.length){h+='<p class="note" style="margin-top:10px">Die Dateien werden gerade bereitgestellt – du bekommst eine E-Mail, sobald sie da sind.</p>';}
  else{h+='<ul class="dl-list">'+b.dateien.map(function(f){return '<li><a href="'+esc(f.url)+'" download="'+esc(f.name)+'"><span>'+esc(f.titel)+'</span><span>⬇ Download</span></a></li>';}).join('')+'</ul>';}
  li.insertAdjacentHTML('beforeend',h);});
}).catch(function(){st.textContent='Keine Verbindung – bitte lade die Seite neu.';});
})();
</script>
"""
    doc = head("Deine Hörbücher – Selfpublishbot", "Download deiner gekauften Hörbücher.", '<meta name="robots" content="noindex">', "/kauf.html")
    doc += body + FOOT + "</body>\n</html>\n"
    (OUT / "kauf.html").write_text(doc, encoding="utf-8")


RATGEBER = json.loads((PARTS / "ratgeber.json").read_text(encoding="utf-8"))

def seite(path, title, desc, body, extra=""):
    doc = head(title, desc, extra, path) + body + FOOT + "</body>\n</html>\n"
    out = OUT / path.lstrip("/")
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(doc, encoding="utf-8")

def build_ratgeber():
    for r in RATGEBER:
        teile = "".join(f'<h2 class="serif">{html.escape(h)}</h2>' + "".join(f"<p>{html.escape(x)}</p>" for x in ps) for h, ps in r["teile"])
        faq = "".join(f'<details><summary>{html.escape(q)}</summary><p>{html.escape(a)}</p></details>' for q, a in r["faq"])
        mehr = "".join(f'<a href="/ratgeber/{o["slug"]}.html">{html.escape(o["h1"])}</a>' for o in RATGEBER if o["slug"] != r["slug"])
        ld = [{"@context": "https://schema.org", "@type": "Article", "headline": r["h1"], "inLanguage": "de",
               "author": {"@type": "Organization", "name": "Selfpublishbot"}, "publisher": {"@type": "Organization", "name": "Dr. Hofeditz Real Estate GmbH"}},
              {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in r["faq"]]}]
        extra = "".join(f'<script type="application/ld+json">{json.dumps(x, ensure_ascii=False)}</script>\n' for x in ld)
        body = f'''<main class="law">
<p class="crumb"><a href="/">Selfpublishbot</a> › <a href="/ratgeber/">Ratgeber</a> › {html.escape(r["h1"])}</p>
<h1 class="serif">{html.escape(r["h1"])}</h1>
<p class="lede" style="font-size:19px">{html.escape(r["lede"])}</p>
{teile}
<div class="box" style="margin-top:34px"><h3>Fang jetzt an – kostenlos</h3><p>Erzähl Bernd deinen ersten Satz. Er macht Titel, Einband und die erste Seite daraus.</p><p style="margin:0"><a class="btn btn-primary" href="/#chat">Mein Buch beginnen</a></p></div>
<h2 class="serif">Häufige Fragen</h2>
<div class="faq">{faq}</div>
<h2 class="serif">Mehr im Ratgeber</h2>
<div class="more">{mehr}</div>
</main>
'''
        seite(f'/ratgeber/{r["slug"]}.html', r["title"], r["desc"], body, extra)
    liste = "".join(f'<div class="mini"><h3><a href="/ratgeber/{r["slug"]}.html">{html.escape(r["h1"])}</a></h3><p>{html.escape(r["lede"])}</p></div>' for r in RATGEBER)
    seite("/ratgeber/index.html", "Ratgeber: Buch schreiben, Hörbuch, Lebensgeschichte | Selfpublishbot",
          "Ratgeber zum Schreiben und Veröffentlichen mit KI: Buch mit KI schreiben, Lebensgeschichte aufschreiben, Hörbuch selbst machen, Buch als Geschenk.",
          f'<main class="law"><p class="crumb"><a href="/">Selfpublishbot</a> › Ratgeber</p><h1 class="serif">Ratgeber</h1><p>Alles, was du brauchst, um dein Buch mit KI zu schreiben und zu veröffentlichen.</p><div class="three" style="margin-top:24px">{liste}</div></main>\n')

def build_presse():
    body = '''<main class="law">
<p class="crumb"><a href="/">Selfpublishbot</a> › Presse</p>
<h1 class="serif">Presse</h1>
<p class="lede" style="font-size:19px">Der Selfpublishbot ist Bernd, ein sprechender Bücherwurm-Roboter: Menschen erzählen ihre Geschichte, die KI macht daraus ein Buch und Hörbuch – mit einem Herkunftssiegel, das offenlegt, wie viel Mensch in jedem Buch steckt.</p>
<h2 class="serif">Kurz gesagt</h2>
<ul>
<li>Bücher entstehen im Gespräch – auf selfpublishbot.de, in der Web-App, in der App und als Connector in Claude und ChatGPT.</li>
<li>Herkunftssiegel „Eigene Worte · KI als Hilfsmittel“, „Selbst erzählt“, „Eigene Geschichte · mit KI erzählt“ oder „KI-erzählt“, serverseitig berechnet aus den Diktaten der Autorinnen und Autoren.</li>
<li>Öffentliches Regal mit Sternen, Bestenliste und KI-Altersempfehlung; die Rechte bleiben bei den Autoren.</li>
<li>Die ersten Bücher im Regal: „Die Rückkehr – Ein Jahr allein mit den Maschinen“ (Sachbuch) und der Roman „Das Ganze“ von Dr. Marcel Hofeditz, beide als Hörbuch.</li>
</ul>
<h2 class="serif">Der Gründer</h2>
<p>Dr. Marcel Hofeditz ist Immobilienunternehmer in Hamburg und Gründer der Off-Market-Plattform Offmarketpool. 2026 hat er mit KI eine ganze Firma allein aufgebaut und darüber ein Sachbuch und einen Roman geschrieben, die als erste Hörbücher im Regal stehen.</p>
<h2 class="serif">Für Verlage und Agenturen</h2>
<p>Der Selfpublishbot ersetzt keinen Verlag. Er ist der Ort, an dem Geschichten zum ersten Mal aufgeschrieben werden – und damit ein Fundus für Verlage, Literaturagenturen und Produktionen. Bücher, die bei Leserinnen und Lesern oben in der Bestenliste stehen, stellen wir gezielt vor; die Rechte bleiben bis dahin vollständig bei den Autoren. Interesse an einer Zusammenarbeit oder an einzelnen Titeln: <a href="mailto:marcel@offmarketpool.com?subject=Selfpublishbot%20Verlag%2FAgentur">marcel@offmarketpool.com</a>.</p>
<h2 class="serif">Kontakt</h2>
<p>Dr. Marcel Hofeditz · <a href="mailto:marcel@offmarketpool.com">marcel@offmarketpool.com</a> · Dr. Hofeditz Real Estate GmbH, Hamburg</p>
<p>Logo und Bilder schicken wir auf Anfrage gern in hoher Auflösung.</p>
</main>
'''
    seite("/presse.html", "Presse – Selfpublishbot", "Pressebereich des Selfpublishbot: Fakten, Gründer, Kontakt.", body)

def build_druck():
    body = """<main class="law" style="max-width:760px;margin:0 auto">
<h1 class="serif">Dein Geschenkbuch</h1>
<p id="dSt" class="lede" style="font-size:19px">Einen Moment …</p>
<p class="note">Fragen zur Bestellung: <a href="mailto:marcel@offmarketpool.com?subject=Geschenkbuch">marcel@offmarketpool.com</a></p>
<p><a class="btn btn-primary" href="/app">Zu meinen Büchern</a></p>
</main>
<script>(function(){var s=new URLSearchParams(location.search).get('status'),t={im_druck:'Danke! Deine Bestellung ist bezahlt und in der Druckerei. Du bekommst die Rechnung per E-Mail; über den Versand halten wir dich auf dem Laufenden.',versendet:'Dein Buch ist unterwegs.',nicht_bezahlt:'Die Zahlung ist noch nicht bestätigt. Sobald sie da ist, geht dein Buch automatisch in den Druck.',fehler:'Die Zahlung ist angekommen, beim Übergeben an die Druckerei hakt es noch. Wir kümmern uns darum und melden uns.'};document.getElementById('dSt').textContent=t[s]||'Wir haben deine Bestellung erhalten.';})();</script>
"""
    seite("/druck.html", "Dein Geschenkbuch – Selfpublishbot", "Status deiner Geschenkbuch-Bestellung.", body, '<meta name="robots" content="noindex">')

def build_konto_loeschen():
    body = '''<main class="law">
<p class="crumb"><a href="/">Selfpublishbot</a> › Konto löschen</p>
<h1 class="serif">Konto und Daten löschen</h1>
<p>So löschst du dein Selfpublishbot-Konto mit allen Büchern, Kapiteln und Rohtexten:</p>
<ol>
<li><b>In der App:</b> Tab „Konto“ → „Konto löschen“ → bestätigen.</li>
<li><b>Im Browser:</b> <a href="/app">Web-App</a> öffnen, anmelden, Bereich „Konto“ → „Konto löschen“.</li>
<li><b>Per E-Mail:</b> Schreib von der Adresse deines Kontos an <a href="mailto:marcel@offmarketpool.com?subject=Selfpublishbot%20Konto%20l%C3%B6schen">marcel@offmarketpool.com</a> mit dem Betreff „Konto löschen“. Wir löschen innerhalb von 7 Tagen und bestätigen es dir.</li>
</ol>
<h2 class="serif">Was gelöscht wird</h2>
<p>Dein Konto, deine E-Mail-Adresse, alle Bücher, Kapitel, Rohtexte und Herkunftssiegel sowie die Verbindungen zu Claude und ChatGPT. Rechnungen über gekaufte Hörbücher oder Pakete bewahren wir nur so lange auf, wie das Steuerrecht es verlangt (bis zu 10 Jahre). Der Chatverlauf der App liegt nur auf deinem Gerät und verschwindet mit dem Abmelden bzw. dem Löschen der App.</p>
<p>Mehr in der <a href="/datenschutz.html">Datenschutzerklärung</a>.</p>
</main>
'''
    seite("/konto-loeschen.html", "Konto löschen – Selfpublishbot", "So löschst du dein Selfpublishbot-Konto und alle Bücher.", body)


if __name__ == "__main__":
    (OUT / "tools").mkdir(exist_ok=True)
    build_index()
    build_ordnung()
    build_preise()
    build_connector()
    # Algorithmus für die Supabase-Funktion spiegeln
    src = (ROOT / "src" / "legacy" / "_lib" / "herkunft.js").read_text(encoding="utf-8")
    (ROOT / "supabase" / "functions" / "herkunft" / "herkunft.js").write_text(src.replace("module.exports = { pruefe, woerter, sprechwert, NAMEN, STUFEN };", "export { pruefe, woerter, sprechwert, NAMEN, STUFEN };"), encoding="utf-8")
    build_kauf()
    for t in TOOLS:
        build_tool(t)
    build_ratgeber()
    build_presse()
    build_konto_loeschen()
    build_druck()
    urls = ["/", "/preise.html", "/connector.html", "/bibliotheksordnung.html", "/ratgeber/", "/presse.html"] + [f'/ratgeber/{r["slug"]}.html' for r in RATGEBER] + [f'/tools/{t["slug"]}.html' for t in TOOLS]
    (OUT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(f"<url><loc>{DOMAIN}{u}</loc></url>\n" for u in urls) + "</urlset>\n", encoding="utf-8")
    (OUT / "robots.txt").write_text(f"User-agent: *\nAllow: /\nDisallow: /hochladen.html\nDisallow: /kauf.html\nDisallow: /app\nDisallow: /login\nDisallow: /oauth\nSitemap: {DOMAIN}/sitemap.xml\n", encoding="utf-8")
    print("ok:", 1 + len(TOOLS), "Seiten")
