'use strict';
/*
  Google-sjekken (/google-sjekk, /en/google-check og artikkelen om Google-rangering). Seksjonen lages av `googlesjekk` i mal-felles.mjs.
  Søkene kjører på Cloudflare (prosjektet google-sjekk-demo, kilde i .ms-ad/google-sjekk), adressen står i data-api.
  - /api/bedrift?q=…  bedrifter fra Brønnøysundregistrene mens man skriver
  - /api/sjekk        plassering i Google-kartet og vanlige søk, svakeste søk, e-post til Roberts
  - /api/ring         «Ring meg» (e-post til Roberts)
  Forsiden sender hit med ?navn=…, så feltet fylles ut og treffene vises med en gang.
  Språket følger <html lang>. Feilmeldingene fra Cloudflare er på norsk, så på engelsk vises vår egen tekst ut fra statuskoden.
*/
(function () {
  var skjema = document.getElementById('gs-skjema');
  if (!skjema) return;
  var API = skjema.getAttribute('data-api');
  var EN = document.documentElement.lang === 'en';
  var T = EN ? {
    treff: function (n) { return n + ' matches in the Brønnøysund Register Centre. Choose your company.'; },
    ingenTreff: 'Found no company with that name. You can fill in the rest yourself.',
    sjekkFag: 'Check that the trade and place are right, and press “Check now”.',
    skrivFag: 'Write what customers search for in Norwegian, for example “frisør” (hairdresser).',
    oppslagFeil: 'Could not look up the Brønnøysund Register Centre. You can fill in the rest yourself.',
    ingenKart: 'No map', nr: 'No. ', ikkeMed: 'Not listed', side: 'page',
    ikkeSide1: 'Not on page 1', ikkeSide12: 'Not on page 1 or 2',
    kart: 'Google map', sok: 'Regular search', sokKol: 'Search', nabo: 'Nearby places',
    tipsKart: 'Your place in the map depends mostly on your Google Business Profile: the right category, reviews and photos. <a href="/artikler/google-bedriftsprofil" hreflang="nb">Read about Google Business Profile (in Norwegian)</a>.',
    tipsSok: 'Your place in regular search depends mostly on your website, for example a separate page for each place you work. <a href="/artikler/hvordan-komme-hoyt-opp-pa-google" hreflang="nb">Read how to rank higher (in Norwegian)</a>.',
    tittel: function (b) { return 'How <em>' + b + '</em> ranks on Google'; },
    oppsummering: function (n, k, s) { return 'We checked ' + n + ' searches. You are in the top three in the map on ' + k + ' of them, and on page 1 of regular search on ' + s + '.'; },
    ikkeFunnet: 'Here customers can’t find you', svakest: 'This is where you are weakest',
    kartLinje: 'Google map: ', sokLinje: 'Regular search: ', topp3: 'Top of the map here now: ',
    sterk: 'You rank well on all the searches we checked.',
    navnNotis: 'We didn’t know your website, so in regular search we looked for your name in the titles. Fill in your website for a more reliable answer.',
    hoyere: 'Want to rank higher?', ringTekst: 'Leave your number, and Roberts will call you and go through the result with you.',
    telefon: 'Phone', ringKnapp: 'Call me', honning: 'Do not fill in',
    takk: 'Thank you!', takkTekst: 'Roberts has your number and will call you as soon as he can.',
    ringFeil: function (status) {
      return status === 400 ? 'Enter a Norwegian phone number with 8 digits.' : status === 429 ? 'We already have your number. Roberts will call you.'
        : 'Could not send your number. Call Roberts on 988 31 492.';
    },
    mangler: 'Fill in the company name, what customers search for and the place.',
    soker: 'Searching Google, about 10 seconds …', knapp: 'Check now',
    sjekkFeil: function (status) {
      return status === 429 ? 'The Google check has been used a lot recently. Try again later, or call Roberts on 988 31 492.'
        : 'Something went wrong. Try again, or call Roberts on 988 31 492.';
    }
  } : {
    treff: function (n) { return n + ' treff i Brønnøysundregistrene. Velg bedriften din.'; },
    ingenTreff: 'Fant ingen bedrift med det navnet. Du kan fylle inn resten selv.',
    sjekkFag: 'Sjekk at fag og sted stemmer, og trykk «Sjekk nå».',
    skrivFag: 'Skriv hva kundene søker etter, for eksempel «frisør».',
    oppslagFeil: 'Fikk ikke slått opp i Brønnøysundregistrene. Du kan fylle inn resten selv.',
    ingenKart: 'Ingen kart', nr: 'Nr. ', ikkeMed: 'Ikke med', side: 'side',
    ikkeSide1: 'Ikke på side 1', ikkeSide12: 'Ikke på side 1 eller 2',
    kart: 'Google-kartet', sok: 'Vanlige søk', sokKol: 'Søk', nabo: 'Nabostedene',
    tipsKart: 'Plassen i kartet henger mest sammen med Google-bedriftsprofilen: riktig kategori, omtaler og bilder. <a href="/artikler/google-bedriftsprofil">Les om Google Bedriftsprofil</a>.',
    tipsSok: 'Plassen i vanlige søk henger mest sammen med nettsiden, for eksempel en egen side for hvert sted dere jobber. <a href="/artikler/hvordan-komme-hoyt-opp-pa-google">Les hvordan du kommer høyere opp</a>.',
    tittel: function (b) { return 'Slik står <em>' + b + '</em> på Google'; },
    oppsummering: function (n, k, s) { return 'Vi sjekket ' + n + ' søk. Dere er blant de tre øverste i kartet på ' + k + ' av dem, og på side 1 i vanlige søk på ' + s + '.'; },
    ikkeFunnet: 'Her finner ikke kundene dere', svakest: 'Her står dere svakest',
    kartLinje: 'Google-kartet: ', sokLinje: 'Vanlige søk: ', topp3: 'Øverst i kartet her nå: ',
    sterk: 'Dere står sterkt på alle søkene vi sjekket.',
    navnNotis: 'Vi kjente ikke nettsiden deres, så i vanlige søk lette vi etter navnet i titlene. Fyll inn nettsiden for et sikrere svar.',
    hoyere: 'Vil dere høyere opp?', ringTekst: 'Legg igjen nummeret, så ringer Roberts og går gjennom resultatet med deg.',
    telefon: 'Telefon', ringKnapp: 'Ring meg', honning: 'Ikke fyll ut',
    takk: 'Takk!', takkTekst: 'Roberts har fått nummeret ditt og ringer deg så snart han kan.',
    ringFeil: function () { return 'Fikk ikke sendt nummeret. Ring Roberts på 988 31 492.'; },
    mangler: 'Fyll inn bedriftsnavn, hva kundene søker etter og sted.',
    soker: 'Søker på Google, ca. 10 sekunder …', knapp: 'Sjekk nå',
    sjekkFeil: function () { return 'Noe gikk galt. Prøv igjen.'; }
  };
  var $ = function (id) { return document.getElementById(id); };
  var navn = $('gs-navn'), treff = $('gs-treff'), status = $('gs-status'), feil = $('gs-feil'), resultat = $('gs-resultat');
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };
  // Svar fra Cloudflare: på norsk brukes meldingen derfra, på engelsk vår egen tekst ut fra statuskoden.
  var svar = function (r, feiltekst) {
    return r.json().catch(function () { return {}; }).then(function (j) {
      if (!r.ok) throw new Error(!EN && j.feil ? j.feil : feiltekst(r.status));
      return j;
    });
  };
  var ventetid, sisteSok = '', sisteData = null;

  function lukkTreff() { treff.hidden = true; treff.innerHTML = ''; }

  function slaaOpp() {
    var q = navn.value.trim();
    if (q.length < 2) { lukkTreff(); status.textContent = ''; return; }
    sisteSok = q;
    fetch(API + '/api/bedrift?q=' + encodeURIComponent(q)).then(function (r) { return r.json(); }).then(function (data) {
      if (q !== sisteSok) return; // et nyere søk er på vei
      var bedrifter = data.bedrifter || [];
      treff.innerHTML = bedrifter.map(function (b, i) {
        return '<li><button type="button" data-i="' + i + '">' + esc(b.navn)
          + '<small>' + esc([b.bransje, b.sted, 'org.nr. ' + b.orgnr].filter(Boolean).join(' · ')) + '</small></button></li>';
      }).join('');
      treff.hidden = !bedrifter.length;
      status.textContent = bedrifter.length ? T.treff(bedrifter.length) : T.ingenTreff;
      treff.onclick = function (e) {
        var knapp = e.target.closest('button');
        var b = knapp && bedrifter[knapp.getAttribute('data-i')];
        if (!b) return;
        navn.value = b.navn;
        $('gs-orgnr').value = b.orgnr;
        if (b.fag) $('gs-fag').value = b.fag;
        if (b.sted) $('gs-sted').value = b.sted;
        if (b.nettside) $('gs-nettside').value = b.nettside;
        lukkTreff();
        status.textContent = b.fag ? T.sjekkFag : T.skrivFag;
        (b.fag ? $('gs-nettside') : $('gs-fag')).focus();
      };
    }).catch(function () { status.textContent = T.oppslagFeil; });
  }

  navn.addEventListener('input', function () {
    clearTimeout(ventetid);
    $('gs-orgnr').value = ''; // navnet er endret etter valget
    ventetid = setTimeout(slaaOpp, 300);
  });
  navn.addEventListener('keydown', function (e) { if (e.key === 'Escape') lukkTreff(); });

  var kartTekst = function (k) { return !k.antall ? T.ingenKart : k.plass ? T.nr + k.plass : T.ikkeMed; };
  var sokTekst = function (s) {
    return s.plass ? T.nr + s.plass + ' (' + T.side + ' ' + Math.ceil(s.plass / 10) + ')' : s.antall > 10 ? T.ikkeSide12 : T.ikkeSide1;
  };
  var klasse = function (p, grense) { return p && p <= grense ? 'gs-bra' : p ? '' : 'gs-svak'; };

  function rader(liste) {
    return liste.map(function (x) {
      return '<tr><th scope="row" lang="nb">' + esc(x.frase) + '</th>'
        + '<td data-navn="' + T.kart + '" class="' + (x.kart.antall ? klasse(x.kart.plass, 3) : '') + '">' + kartTekst(x.kart) + '</td>'
        + '<td data-navn="' + T.sok + '" class="' + klasse(x.sok.plass, 10) + '">' + sokTekst(x.sok) + '</td></tr>';
    }).join('');
  }

  function visResultat(data, bedrift) {
    sisteData = data;
    var f = data.fraser || [], n = f.length;
    var iKart = f.filter(function (x) { return x.kart.plass && x.kart.plass <= 3; }).length;
    var side1 = f.filter(function (x) { return x.sok.plass && x.sok.plass <= 10; }).length;
    var tjeneste = f.filter(function (x) { return x.type !== 'nabo'; }), nabo = f.filter(function (x) { return x.type === 'nabo'; });
    var s = data.svakest;
    var tips = [iKart < n && T.tipsKart, side1 < n && T.tipsSok].filter(Boolean);

    resultat.innerHTML = '<h2 class="gs-tittel" tabindex="-1">' + T.tittel(esc(bedrift)) + '</h2>'
      + '<p class="gs-oppsummering">' + T.oppsummering(n, iKart, side1) + '</p>'
      + (s ? '<div class="gs-svakest"><p class="gs-svakest-merke">' + (!s.kart.plass && !s.sok.plass ? T.ikkeFunnet : T.svakest) + '</p>'
        + '<h3 lang="nb">«' + esc(s.frase) + '»</h3>'
        + '<p>' + T.kartLinje + kartTekst(s.kart).toLowerCase() + '. ' + T.sokLinje + sokTekst(s.sok).toLowerCase() + '.</p>'
        + (s.kart.topp.length ? '<p class="gs-topp3">' + T.topp3 + s.kart.topp.map(esc).join(', ') + '</p>' : '') + '</div>'
        : '<p class="gs-svakest gs-svakest--bra">' + T.sterk + '</p>')
      + '<div class="gs-tabell"><table><thead><tr><th scope="col">' + T.sokKol + '</th><th scope="col">' + T.kart + '</th><th scope="col">' + T.sok + '</th></tr></thead>'
      + '<tbody>' + rader(tjeneste) + '</tbody>'
      + (nabo.length ? '<tbody><tr class="gs-gruppe"><th colspan="3" scope="colgroup">' + T.nabo + '</th></tr>' + rader(nabo) + '</tbody>' : '')
      + '</table></div>'
      + tips.map(function (t) { return '<p class="gs-tips">' + t + '</p>'; }).join('')
      + (data.sjekketPaa === 'navn' ? '<p class="gs-notis">' + T.navnNotis + '</p>' : '')
      + '<form id="gs-ring" class="gs-ring" novalidate><h2>' + T.hoyere + '</h2>'
      + '<p>' + T.ringTekst + '</p>'
      + '<div class="skjemafelt"><label for="gs-telefon">' + T.telefon + '</label><div class="gs-rad"><input id="gs-telefon" name="telefon" type="tel" inputmode="tel" autocomplete="tel" required>'
      + '<button type="submit" class="knapp knapp--omriss">' + T.ringKnapp + '</button></div></div>'
      + '<div class="honning" aria-hidden="true"><label for="gs-honning">' + T.honning + '</label><input id="gs-honning" name="_honey" tabindex="-1" autocomplete="off"></div>'
      + '<p id="gs-ring-status" class="gs-feil" role="status"></p></form>';
    $('gs-ring').addEventListener('submit', ringMeg);
  }

  function ringMeg(e) {
    e.preventDefault();
    var form = e.currentTarget, ut = $('gs-ring-status'), knapp = form.querySelector('button');
    knapp.disabled = true;
    fetch(API + '/api/ring', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ telefon: form.telefon.value, _honey: form._honey.value, navn: navn.value.trim(), orgnr: $('gs-orgnr').value,
        svakest: sisteData && sisteData.svakest ? sisteData.svakest.frase : '', side: location.pathname })
    }).then(function (r) { return svar(r, T.ringFeil); }).then(function () {
      form.innerHTML = '<h2 tabindex="-1">' + T.takk + '</h2><p>' + T.takkTekst + '</p>';
      form.querySelector('h2').focus();
      if (window.smPiksel) window.smPiksel('Lead');
    }).catch(function (err) {
      ut.textContent = (err && err.message) || T.ringFeil(0);
      knapp.disabled = false;
    });
  }

  skjema.addEventListener('submit', function (e) {
    e.preventDefault();
    lukkTreff();
    var data = { navn: navn.value.trim(), orgnr: $('gs-orgnr').value, fag: $('gs-fag').value.trim(), sted: $('gs-sted').value.trim(),
      nettside: $('gs-nettside').value.trim(), side: location.pathname };
    var mangler = ['navn', 'fag', 'sted'].filter(function (k) { return !data[k]; })[0];
    if (mangler) { feil.textContent = T.mangler; feil.hidden = false; $('gs-' + mangler).focus(); return; }
    feil.hidden = true;
    var knapp = skjema.querySelector('button[type=submit]');
    knapp.disabled = true; knapp.textContent = T.soker;
    fetch(API + '/api/sjekk', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) })
      .then(function (r) { return svar(r, T.sjekkFeil); })
      .then(function (j) {
        visResultat(j, data.navn);
        resultat.hidden = false;
        resultat.querySelector('.gs-tittel').focus();
      })
      .catch(function (err) { feil.textContent = (err && err.message) || T.sjekkFeil(0); feil.hidden = false; })
      .then(function () { knapp.disabled = false; knapp.textContent = T.knapp; });
  });

  // Fra søkefeltet på forsiden: /google-sjekk?navn=… (og /en/google-check?navn=…). samtykke.js har allerede flyttet
  // verdien fra adressen til history.state (før Meta-pikselen); adressen leses bare hvis det skriptet ikke kjørte.
  var fraForsiden = (history.state && history.state.navn) || new URLSearchParams(location.search).get('navn');
  if (fraForsiden) { navn.value = String(fraForsiden).slice(0, 80); slaaOpp(); }
})();
