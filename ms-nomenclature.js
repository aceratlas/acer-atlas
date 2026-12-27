(() => {
  'use strict';
  const SOURCE_URL = 'https://maplesociety.org/species-list/accepted-synonyms-list-for-acer/';
  const CHECKED_AT = new Date().toISOString().slice(0, 10);
  let ready = false;
  let sourceDate = 'January 2021';
  const byTaxon = new Map();
  const botanicalSynonyms = new Map();
  const cultivarChecksById = new Map();
  const labels = {
    nl: {accepted:'Geaccepteerde soortnaam',synonym:'Synoniem',unresolved:'Status onzeker',misapplied:'Verkeerd toegepast',multiple:'Bronafwijking',noMatch:'Niet gevonden',notChecked:'Niet gecontroleerd',heading:'Maple Society-nomenclatuurcontrole',taxon:'Botanische naam',status:'Status in de lijst',acceptedName:'Geaccepteerde naam',entries:'Bronvermeldingen',checked:'Vergelijking uitgevoerd op',source:'Bron',multipleNote:'De overgebleven bronvermeldingen spreken elkaar tegen. Er is geen eenduidige geaccepteerde soortnaam vast te stellen.',note:'Deze controle betreft uitsluitend de botanische soortnaam. Dit is geen goedkeuring of verificatie van de cultivarbenaming of van de identiteit van een fysieke boom.',noMatchNote:'Geen exacte overeenkomst voor deze botanische naam gevonden. Dat betekent niet dat de cultivar ongeldig is; de lijst is een soorten- en synoniemenlijst, geen volledige cultivarlijst.',notCheckedNote:'Er is geen bruikbare botanische soortnaam beschikbaar om te vergelijken.',otherSameName:'Andere vermeldingen met dezelfde naam (andere auteur)',botanicalSynonyms:'Botanische synoniemen volgens Maple Society',synonymScope:'Dit zijn synoniemen van de botanische soortnaam, geen synoniemen van de cultivar.'},
    en: {accepted:'Accepted species name',synonym:'Synonym',unresolved:'Unresolved status',misapplied:'Misapplied name',multiple:'Conflicting sources',noMatch:'Not found',notChecked:'Not checked',heading:'Maple Society nomenclature check',taxon:'Botanical name',status:'List status',acceptedName:'Accepted name',entries:'Source entries',checked:'Compared on',source:'Source',multipleNote:'The remaining source entries conflict; no single accepted species name can be established.',note:'This check applies only to the botanical species name. It does not approve or verify the cultivar name or the identity of an individual tree.',noMatchNote:'No exact match for this botanical name was found. This does not mean the cultivar is invalid; the source is a species and synonym list, not a complete cultivar list.',notCheckedNote:'No usable botanical species name is available for comparison.',otherSameName:'Other entries with the same name (different author)',botanicalSynonyms:'Botanical synonyms according to the Maple Society',synonymScope:'These are synonyms of the botanical species name, not cultivar synonyms.'},
    de: {accepted:'Akzeptierter Artname',synonym:'Synonym',unresolved:'Status ungeklärt',misapplied:'Falsch angewendeter Name',multiple:'Widersprüchliche Quellen',noMatch:'Nicht gefunden',notChecked:'Nicht geprüft',heading:'Nomenklaturprüfung der Maple Society',taxon:'Botanischer Name',status:'Listenstatus',acceptedName:'Akzeptierter Name',entries:'Quelleneinträge',checked:'Verglichen am',source:'Quelle',multipleNote:'Die verbleibenden Quelleinträge widersprechen sich; ein eindeutiger akzeptierter Artname lässt sich nicht feststellen.',note:'Diese Prüfung betrifft ausschließlich den botanischen Artnamen. Sie bestätigt weder den Cultivarnamen noch die Identität eines einzelnen Baumes.',noMatchNote:'Für diesen botanischen Namen wurde kein exakter Treffer gefunden. Das bedeutet nicht, dass der Cultivar ungültig ist; die Quelle ist eine Arten- und Synonymliste, keine vollständige Cultivarliste.',notCheckedNote:'Es ist kein verwendbarer botanischer Artname für den Vergleich verfügbar.',otherSameName:'Weitere Einträge mit gleichem Namen (anderer Autor)',botanicalSynonyms:'Botanische Synonyme laut Maple Society',synonymScope:'Dies sind Synonyme des botanischen Artnamens, keine Cultivar-Synonyme.'},
    fr: {accepted:'Nom d’espèce accepté',synonym:'Synonyme',unresolved:'Statut incertain',misapplied:'Nom mal appliqué',multiple:'Sources contradictoires',noMatch:'Non trouvé',notChecked:'Non vérifié',heading:'Vérification nomenclaturale Maple Society',taxon:'Nom botanique',status:'Statut dans la liste',acceptedName:'Nom accepté',entries:'Références sources',checked:'Comparé le',source:'Source',multipleNote:'Les références restantes sont contradictoires ; aucun nom d’espèce accepté unique ne peut être établi.',note:'Cette vérification concerne uniquement le nom botanique de l’espèce. Elle ne valide ni le nom du cultivar ni l’identité d’un arbre individuel.',noMatchNote:'Aucune correspondance exacte pour ce nom botanique. Cela ne signifie pas que le cultivar est invalide ; la source est une liste d’espèces et de synonymes, pas une liste complète de cultivars.',notCheckedNote:'Aucun nom botanique d’espèce exploitable n’est disponible pour la comparaison.',otherSameName:'Autres entrées portant le même nom (autre auteur)',botanicalSynonyms:'Synonymes botaniques selon la Maple Society',synonymScope:'Ce sont des synonymes du nom botanique de l’espèce, pas des synonymes de cultivar.'}
  };
  function t(key) {
    const lang = String(document.documentElement.lang || 'nl').slice(0, 2).toLowerCase();
    return (labels[lang] || labels.en)[key] || labels.en[key] || key;
  }
  function localizedStatus(status) {
    const key = String(status || '').trim().toLowerCase();
    if (key === 'accepted') return t('accepted');
    if (key === 'synonym') return t('synonym');
    if (key === 'unresolved') return t('unresolved');
    if (key === 'misapplied') return t('misapplied');
    return String(status || '');
  }
  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  }
  function normalize(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[×✕]/g, 'x').replace(/\s+/g, ' ').trim().toLowerCase();
  }
  function localizedValue(value) {
    if (value && typeof value === 'object') return value.nl || value.en || value.de || value.fr || '';
    return String(value || '');
  }
  function extractTaxon(value) {
    const match = localizedValue(value).match(/\bAcer\s+(?:[×x]\s*)?[A-Za-zÀ-ÖØ-öø-ÿ-]+(?:\s+(?:subsp\.?|ssp\.?|var\.?|f\.?)\s+[A-Za-zÀ-ÖØ-öø-ÿ-]+)?/i);
    return match ? match[0].replace(/\s+/g, ' ').trim() : '';
  }
  function getTaxon(record) {
    const candidates = [record && record.species,record && record.speciesName,record && record.species_name,record && record.nameData && record.nameData.botanical_name,record && record.name_data && record.name_data.botanical_name,record && record.latin];
    for (const candidate of candidates) {
      const taxon = extractTaxon(candidate);
      if (taxon) return taxon;
    }
    return '';
  }
  function infoFor(record) {
    if (!ready) return {state:'loading'};
    const taxon = getTaxon(record);
    if (!taxon) return {state:'notChecked'};
    const matches = byTaxon.get(normalize(taxon)) || [];
    if (!matches.length) return {state:'noMatch',taxon:taxon,matches:[]};

    // Prefer an exact accepted-name entry. The 2021 list contains homonyms:
    // the same spelling can occur under another author and be a synonym of a
    // completely different species. Those rows must not create a false conflict.
    const acceptedMatches = matches.filter(item => String(item.status || '').trim().toLowerCase() === 'accepted');
    let primaryMatches = [];
    let state = 'multiple';
    if (acceptedMatches.length) {
      const acceptedNames = [...new Set(acceptedMatches.map(item => String(item.accepted_name || '').trim()).filter(Boolean))];
      primaryMatches = acceptedMatches;
      state = acceptedNames.length <= 1 ? 'accepted' : 'multiple';
    } else {
      const statuses = [...new Set(matches.map(item => String(item.status || 'Unknown').trim().toLowerCase()))];
      const acceptedNames = [...new Set(matches.map(item => String(item.accepted_name || '').trim()).filter(Boolean))];
      if (statuses.length === 1 && acceptedNames.length <= 1) {
        const status = statuses[0];
        state = status === 'synonym' ? 'synonym' :
          status === 'unresolved' ? 'unresolved' :
          status === 'misapplied' ? 'misapplied' : 'multiple';
        primaryMatches = matches;
      } else {
        state = 'multiple';
        primaryMatches = matches;
      }
    }
    const statuses = [...new Set(primaryMatches.map(item => String(item.status || 'Unknown')))];
    const acceptedNames = [...new Set(primaryMatches.map(item => String(item.accepted_name || '').trim()).filter(Boolean))];
    const relatedMatches = matches.filter(item => !primaryMatches.includes(item));
    return {state:state,taxon:taxon,matches:primaryMatches,relatedMatches:relatedMatches,statuses:statuses,acceptedNames:acceptedNames};
  }
  // No Maple Society badge in encyclopedia cards; the full check remains in the cultivar detail flyout.
  function badge() { return ''; }
  function detail(record) {
    const info = infoFor(record);
    if (info.state === 'loading') return '';
    const cultivarCheck = record && (record.maple_society_cultivar_name_check || record.mapleSocietyCultivarNameCheck || cultivarChecksById.get(String(record.id || '')));
    const cultivarStatus = cultivarCheck?.status === 'verified' ? 'Naam opgenomen in de geverifieerde cultivar-lijst' : cultivarCheck?.status === 'species_conflict' ? 'Naam gevonden bij een andere soort' : cultivarCheck?.status === 'ambiguous' ? 'Meerdere mogelijke overeenkomsten' : 'Niet aangetroffen in de uitgelezen cultivarlijst';
    const cultivarLine = record?.id ? '<p><strong>Cultivarnaamcontrole:</strong> ' + escapeHtml(cultivarStatus) + '</p>' : '';
    let content = '';
    if (info.state === 'notChecked') {
      content = '<p>' + escapeHtml(t('notCheckedNote')) + '</p>';
    } else if (info.state === 'noMatch') {
      content = '<p><strong>' + escapeHtml(t('taxon')) + ':</strong> ' + escapeHtml(info.taxon) + '</p><p>' + escapeHtml(t('noMatchNote')) + '</p>';
    } else {
      const statusText = info.statuses.map(localizedStatus).join(' / ');
      const accepted = info.acceptedNames.length ? info.acceptedNames.join('; ') : '—';
      const multipleNote = info.state === 'multiple' ? '<p>' + escapeHtml(t('multipleNote')) + '</p>' : '';
      const sourceEntries = info.matches.slice(0, 5).map(item => {
        const parts = [localizedStatus(item.status),item.authorship,item.source,item.pdf_page ? 'PDF p. ' + item.pdf_page : ''].filter(Boolean);
        return '<li>' + escapeHtml(parts.join(' · ')) + '</li>';
      }).join('');
      const relatedEntries = (info.relatedMatches || []).slice(0, 8).map(item => {
        const parts = [localizedStatus(item.status),item.authorship,item.accepted_name,item.source].filter(Boolean);
        return '<li>' + escapeHtml(parts.join(' · ')) + '</li>';
      }).join('');
      const related = relatedEntries ? '<details class="ms-related-entries"><summary>' + escapeHtml(t('otherSameName')) + '</summary><ul>' + relatedEntries + '</ul></details>' : '';
      content = '<p><strong>' + escapeHtml(t('taxon')) + ':</strong> <i>' + escapeHtml(info.taxon) + '</i></p>' +
        '<p><strong>' + escapeHtml(t('status')) + ':</strong> ' + escapeHtml(statusText) + '</p>' + multipleNote +
        '<p><strong>' + escapeHtml(t('acceptedName')) + ':</strong> ' + escapeHtml(accepted) + '</p>' +
        '<p><strong>' + escapeHtml(t('entries')) + ':</strong></p><ul>' + sourceEntries + '</ul>' + related;
    }
    content += cultivarLine;
    const taxonomy = record && (record.maple_society_taxonomy || record.mapleSocietyTaxonomy);
    const acceptedTaxon = taxonomy && taxonomy.accepted_name ? String(taxonomy.accepted_name) : '';
    const synonymRows = acceptedTaxon ? (botanicalSynonyms.get(normalize(acceptedTaxon)) || []) : [];
    const botanicalSynonymSection = synonymRows.length ? '<details class="ms-botanical-synonyms"><summary>' + escapeHtml(t('botanicalSynonyms')) + ' (' + synonymRows.length + ')</summary><p class="ms-synonym-scope">' + escapeHtml(t('synonymScope')) + '</p><ul>' + synonymRows.map(item => {
      const parts = [item.authorship, item.source, item.page_date, item.pdf_page ? 'PDF p. ' + item.pdf_page : ''].filter(Boolean);
      return '<li><i>' + escapeHtml(item.name) + '</i>' + (parts.length ? ' <span>· ' + escapeHtml(parts.join(' · ')) + '</span>' : '') + '</li>';
    }).join('') + '</ul></details>' : '';
    const labelKey = ({accepted:'accepted',synonym:'synonym',unresolved:'unresolved',misapplied:'misapplied',multiple:'multiple',noMatch:'noMatch',notChecked:'notChecked'})[info.state] || 'notChecked';
    const cultivarSummary = cultivarCheck?.status === 'verified'
      ? '<span class="ms-flyout-summary-row"><span class="ms-flyout-check" aria-hidden="true">✓</span><strong>Cultivarnaam geverifieerd</strong></span>'
      : '<span class="ms-flyout-summary-row ms-flyout-summary-muted">Cultivarnaam niet geverifieerd</span>';
    const speciesSummary = info.state === 'accepted' && info.acceptedNames.length === 1
      ? '<span class="ms-flyout-summary-row"><span class="ms-flyout-check" aria-hidden="true">✓</span><strong>' + escapeHtml(info.acceptedNames[0]) + '</strong></span>'
      : '<span class="ms-flyout-summary-row ms-flyout-summary-muted">' + escapeHtml(t(labelKey)) + '</span>';
    return '<details class="ms-nomenclature-flyout"><summary><span class="ms-flyout-heading">' + escapeHtml(t('heading')) + '</span>' + cultivarSummary + speciesSummary + '<span class="ms-flyout-chevron" aria-hidden="true">⌄</span></summary><div class="ms-flyout-content">' + content +
      '<p class="ms-nomenclature-meta">' + escapeHtml(t('checked')) + ': ' + escapeHtml(CHECKED_AT) + ' · ' + escapeHtml(t('source')) + ': ' + escapeHtml(sourceDate) + '</p>' +
      botanicalSynonymSection + '<p class="ms-nomenclature-note">' + escapeHtml(t('note')) + '</p>' +
      '<a href="' + SOURCE_URL + '" target="_blank" rel="noopener noreferrer">The Maple Society — Accepted Synonyms List for Acer ↗</a></div></details>';
  }
  window.acerAtlasMsBadge = badge;
  window.acerAtlasMsDetail = detail;
  const style = document.createElement('style');
  style.textContent = '.ms-nomenclature-flyout{margin:12px 0 16px;border:1px solid var(--line,#dce3d8);border-radius:12px;background:var(--card,#fff);color:var(--ink,#1e2c24);font-size:12px;overflow:hidden}.ms-nomenclature-flyout>summary{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:7px;min-height:44px;padding:10px 42px 10px 12px;cursor:pointer;list-style:none}.ms-nomenclature-flyout>summary .ms-flyout-chevron{position:absolute;right:12px;top:50%;transform:translateY(-50%)}.ms-nomenclature-flyout[open]>summary .ms-flyout-chevron{transform:translateY(-50%) rotate(180deg)}.ms-nomenclature-flyout>summary::-webkit-details-marker{display:none}.ms-flyout-accepted{margin-left:auto;display:inline-flex;align-items:center;gap:5px;color:#315d46;font-size:12px;font-weight:750}.ms-flyout-check{display:inline-grid;place-items:center;width:18px;height:18px;border-radius:50%;background:#e2eee2;color:#267344;font-size:13px;font-weight:900}.ms-flyout-heading{display:block;flex:1 1 calc(100% - 24px);font-size:12px;font-weight:750}.ms-flyout-summary-row{display:flex;flex:1 1 100%;align-items:center;gap:8px;min-width:0;color:#315d46;font-size:12px;font-weight:700}.ms-flyout-summary-row strong{font-weight:750}.ms-flyout-summary-muted{color:var(--muted,#66736a);font-weight:600}.ms-nomenclature-flyout .ms-flyout-accepted,.ms-nomenclature-flyout .ms-flyout-status{display:flex;flex:1 1 calc(100% - 24px);margin-left:0;align-items:center;gap:5px}.ms-nomenclature-flyout .ms-flyout-status{color:var(--muted,#66736a);font-size:11px}.ms-flyout-status{margin-left:auto;color:var(--muted,#66736a);font-size:11px}.ms-flyout-chevron{font-size:17px;color:var(--muted,#66736a);transition:transform .15s}.ms-flyout-content{padding:10px 13px 13px;border-top:1px solid var(--line,#dce3d8);background:var(--cream,#f7f6f0)}.ms-flyout-content p{margin:5px 0}.ms-flyout-content ul{margin:4px 0 8px;padding-left:18px}.ms-flyout-content li{margin:3px 0}.ms-nomenclature-flyout .ms-nomenclature-meta{color:var(--muted,#66736a);font-size:11px}.ms-nomenclature-flyout .ms-nomenclature-note{font-style:italic;color:var(--muted,#66736a)}.ms-nomenclature-flyout a{color:var(--leaf,#315d46);font-weight:650}.ms-related-entries{margin:8px 0;padding:7px 9px;border:1px solid var(--line,#dce3d8);border-radius:8px;background:#fff}.ms-related-entries>summary{cursor:pointer;font-weight:650;color:var(--leaf,#315d46)}.ms-botanical-synonyms{margin:10px 0;padding:8px 10px;border:1px solid var(--line,#dce3d8);border-radius:9px;background:#fff}.ms-botanical-synonyms>summary{cursor:pointer;font-weight:700;color:var(--leaf,#315d46)}.ms-botanical-synonyms ul{max-height:260px;overflow:auto;margin:7px 0 2px;padding-left:18px}.ms-botanical-synonyms li{margin:4px 0;overflow-wrap:anywhere}.ms-botanical-synonyms li span,.ms-synonym-scope{color:var(--muted,#66736a);font-size:11px}.ms-synonym-scope{margin:6px 0!important}';
;
  document.head.appendChild(style);
  fetch('./maple-society-cultivar-name-check.json?v=1.0.2', {cache:'no-store'})
    .then(response => {if (!response.ok) throw new Error('HTTP ' + response.status); return response.json();})
    .then(payload => {
      for (const [id, check] of Object.entries(payload.records || {})) cultivarChecksById.set(String(id), check);
      window.dispatchEvent(new CustomEvent('acerAtlasMsReady'));
    })
    .catch(error => console.warn('Acer Atlas: cultivar name check could not be loaded.', error));
  fetch('./maple-society-species-synonyms.json', {cache:'no-cache'})
    .then(response => {if (!response.ok) throw new Error('HTTP ' + response.status); return response.json();})
    .then(payload => {
      const groups = payload && payload.accepted_species && typeof payload.accepted_species === 'object' ? payload.accepted_species : {};
      for (const [acceptedName, rows] of Object.entries(groups)) {
        if (Array.isArray(rows)) botanicalSynonyms.set(normalize(acceptedName), rows);
      }
      window.dispatchEvent(new CustomEvent('acerAtlasMsReady'));
    })
    .catch(error => console.warn('Acer Atlas: botanical synonym mapping could not be loaded.', error));
  fetch('./maple-society-acer-nomenclature-2021.json', {cache:'no-cache'})
    .then(response => {if (!response.ok) throw new Error('HTTP ' + response.status); return response.json();})
    .then(payload => {
      if (!payload || !Array.isArray(payload.records) || payload.records.length !== 2210) throw new Error('The Maple Society reference list is incomplete or invalid.');
      sourceDate = payload.source_date || sourceDate;
      for (const item of payload.records) {
        const key = normalize(item.name);
        if (!key) continue;
        if (!byTaxon.has(key)) byTaxon.set(key, []);
        byTaxon.get(key).push(item);
      }
      ready = true;
      window.dispatchEvent(new CustomEvent('acerAtlasMsReady'));
    })
    .catch(error => console.warn('Acer Atlas: Maple Society nomenclature list could not be loaded.', error));
})();