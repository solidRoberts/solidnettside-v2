'use strict';
/*
  Google-sjekken (/google-sjekk og artikkelen om Google-rangering). Seksjonen lages av `googlesjekk` i mal-felles.mjs.
  Søkene kjører på Cloudflare (prosjektet google-sjekk-demo, kilde i .ms-ad/google-sjekk), adressen står i data-api.
  - /api/bedrift?q=…  bedrifter fra Brønnøysundregistrene mens man skriver
  - /api/sjekk        plassering i Google-kartet og vanlige søk, svakeste søk, e-post til Roberts
  - /api/ring         «Ring meg» (e-post til Roberts)
  Forsiden sender hit med ?navn=…, så feltet fylles ut og treffene vises med en gang.
*/
(function () {
  var skjema = document.getElementById('gs-skjema');
  if (!skjema) return;
  var API = skjema.getAttribute('data-api');
  var $ = function (id) { return document.getElementById(id); };
  var navn = $('gs-navn'), treff = $('gs-treff'), status = $('gs-status'), feil = $('gs-feil'), resultat = $('gs-resultat');
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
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
      status.textContent = bedrifter.length
        ? bedrifter.length + ' treff i Brønnøysundregistrene. Velg bedriften din.'
        : 'Fant ingen bedrift med det navnet. Du kan fylle inn resten selv.';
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
        status.textContent = b.fag ? 'Sjekk at fag og sted stemmer, og trykk «Sjekk nå».' : 'Skriv hva kundene søker etter, for eksempel «frisør».';
        (b.fag ? $('gs-nettside') : $('gs-fag')).focus();
      };
    }).catch(function () { status.textContent = 'Fikk ikke slått opp i Brønnøysundregistrene. Du kan fylle inn resten selv.'; });
  }

  navn.addEventListener('input', function () {
    clearTimeout(ventetid);
    $('gs-orgnr').value = ''; // navnet er endret etter valget
    ventetid = setTimeout(slaaOpp, 300);
  });
  navn.addEventListener('keydown', function (e) { if (e.key === 'Escape') lukkTreff(); });

  var kartTekst = function (k) { return !k.antall ? 'Ingen kart' : k.plass ? 'Nr. ' + k.plass : 'Ikke med'; };
  var sokTekst = function (s) {
    return s.plass ? 'Nr. ' + s.plass + ' (side ' + Math.ceil(s.plass / 10) + ')' : s.antall > 10 ? 'Ikke på side 1 eller 2' : 'Ikke på side 1';
  };
  var klasse = function (p, grense) { return p && p <= grense ? 'gs-bra' : p ? '' : 'gs-svak'; };

  function rader(liste) {
    return liste.map(function (x) {
      return '<tr><th scope="row">' + esc(x.frase) + '</th>'
        + '<td data-navn="Google-kartet" class="' + (x.kart.antall ? klasse(x.kart.plass, 3) : '') + '">' + kartTekst(x.kart) + '</td>'
        + '<td data-navn="Vanlige søk" class="' + klasse(x.sok.plass, 10) + '">' + sokTekst(x.sok) + '</td></tr>';
    }).join('');
  }

  function visResultat(data, bedrift) {
    sisteData = data;
    var f = data.fraser || [], n = f.length;
    var iKart = f.filter(function (x) { return x.kart.plass && x.kart.plass <= 3; }).length;
    var side1 = f.filter(function (x) { return x.sok.plass && x.sok.plass <= 10; }).length;
    var tjeneste = f.filter(function (x) { return x.type !== 'nabo'; }), nabo = f.filter(function (x) { return x.type === 'nabo'; });
    var s = data.svakest;
    var tips = [
      iKart < n && 'Plassen i kartet henger mest sammen med Google-bedriftsprofilen: riktig kategori, omtaler og bilder. <a href="/artikler/google-bedriftsprofil">Les om Google Bedriftsprofil</a>.',
      side1 < n && 'Plassen i vanlige søk henger mest sammen med nettsiden, for eksempel en egen side for hvert sted dere jobber. <a href="/artikler/hvordan-komme-hoyt-opp-pa-google">Les hvordan du kommer høyere opp</a>.'
    ].filter(Boolean);

    resultat.innerHTML = '<h2 class="gs-tittel" tabindex="-1">Slik står <em>' + esc(bedrift) + '</em> på Google</h2>'
      + '<p class="gs-oppsummering">Vi sjekket ' + n + ' søk. Dere er blant de tre øverste i kartet på ' + iKart + ' av dem, og på side 1 i vanlige søk på ' + side1 + '.</p>'
      + (s ? '<div class="gs-svakest"><p class="gs-svakest-merke">' + (!s.kart.plass && !s.sok.plass ? 'Her finner ikke kundene dere' : 'Her står dere svakest') + '</p>'
        + '<h3>«' + esc(s.frase) + '»</h3>'
        + '<p>Google-kartet: ' + kartTekst(s.kart).toLowerCase() + '. Vanlige søk: ' + sokTekst(s.sok).toLowerCase() + '.</p>'
        + (s.kart.topp.length ? '<p class="gs-topp3">Øverst i kartet her nå: ' + s.kart.topp.map(esc).join(', ') + '</p>' : '') + '</div>'
        : '<p class="gs-svakest gs-svakest--bra">Dere står sterkt på alle søkene vi sjekket.</p>')
      + '<div class="gs-tabell"><table><thead><tr><th scope="col">Søk</th><th scope="col">Google-kartet</th><th scope="col">Vanlige søk</th></tr></thead>'
      + '<tbody>' + rader(tjeneste) + '</tbody>'
      + (nabo.length ? '<tbody><tr class="gs-gruppe"><th colspan="3" scope="colgroup">Nabostedene</th></tr>' + rader(nabo) + '</tbody>' : '')
      + '</table></div>'
      + tips.map(function (t) { return '<p class="gs-tips">' + t + '</p>'; }).join('')
      + (data.sjekketPaa === 'navn' ? '<p class="gs-notis">Vi kjente ikke nettsiden deres, så i vanlige søk lette vi etter navnet i titlene. Fyll inn nettsiden for et sikrere svar.</p>' : '')
      + '<form id="gs-ring" class="gs-ring" novalidate><h2>Vil dere høyere opp?</h2>'
      + '<p>Legg igjen nummeret, så ringer Roberts og går gjennom resultatet med deg.</p>'
      + '<div class="skjemafelt"><label for="gs-telefon">Telefon</label><div class="gs-rad"><input id="gs-telefon" name="telefon" type="tel" inputmode="tel" autocomplete="tel" required>'
      + '<button type="submit" class="knapp knapp--omriss">Ring meg</button></div></div>'
      + '<div class="honning" aria-hidden="true"><label for="gs-honning">Ikke fyll ut</label><input id="gs-honning" name="_honey" tabindex="-1" autocomplete="off"></div>'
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
        svakest: sisteData && sisteData.svakest ? sisteData.svakest.frase : '' })
    }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.feil); }); }).then(function () {
      form.innerHTML = '<h2 tabindex="-1">Takk!</h2><p>Roberts har fått nummeret ditt og ringer deg så snart han kan.</p>';
      form.querySelector('h2').focus();
      if (window.smPiksel) window.smPiksel('Lead');
    }).catch(function (err) {
      ut.textContent = (err && err.message) || 'Fikk ikke sendt nummeret. Ring Roberts på 988 31 492.';
      knapp.disabled = false;
    });
  }

  skjema.addEventListener('submit', function (e) {
    e.preventDefault();
    lukkTreff();
    var data = { navn: navn.value.trim(), orgnr: $('gs-orgnr').value, fag: $('gs-fag').value.trim(), sted: $('gs-sted').value.trim(),
      nettside: $('gs-nettside').value.trim(), side: location.pathname };
    var mangler = ['navn', 'fag', 'sted'].filter(function (k) { return !data[k]; })[0];
    if (mangler) { feil.textContent = 'Fyll inn bedriftsnavn, hva kundene søker etter og sted.'; feil.hidden = false; $('gs-' + mangler).focus(); return; }
    feil.hidden = true;
    var knapp = skjema.querySelector('button[type=submit]');
    knapp.disabled = true; knapp.textContent = 'Søker på Google, ca. 10 sekunder …';
    fetch(API + '/api/sjekk', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.feil || 'Noe gikk galt.'); return j; }); })
      .then(function (j) {
        visResultat(j, data.navn);
        resultat.hidden = false;
        resultat.querySelector('.gs-tittel').focus();
      })
      .catch(function (err) { feil.textContent = (err && err.message) || 'Noe gikk galt. Prøv igjen.'; feil.hidden = false; })
      .then(function () { knapp.disabled = false; knapp.textContent = 'Sjekk nå'; });
  });

  // Fra søkefeltet på forsiden: /google-sjekk?navn=…
  var fraForsiden = new URLSearchParams(location.search).get('navn');
  if (fraForsiden) { navn.value = fraForsiden.slice(0, 80); slaaOpp(); }
})();
