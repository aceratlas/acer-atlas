(() => {
  'use strict';
  const SOURCE_URL = 'https://maplesociety.org/species-list/accepted-synonyms-list-for-acer/';
  const CHECKED_AT = new Date().toISOString().slice(0, 10);
  let ready = false;
  let sourceDate = 'January 2021';
  const byTaxon = new Map();
  const labels = {
    nl: {accepted:'Geaccepteerde soortnaam',synonym:'Synoniem',unresolved:'Status onzeker',misapplied:'Verkeerd toegepast',multiple:'Bronafwijking',noMatch:'Niet gevonden',notChecked:'Niet gecontroleerd',heading:'Maple Society-nomenclatuurcontrole',taxon:'Botanische naam',status:'Status in de lijst',acceptedName:'Geaccepteerde naam',entries:'Bronvermeldingen',checked:'Vergelijking uitgevoerd op',source:'Bron',multipleNote:'De overgebleven bronvermeldingen spreken elkaar tegen. Er is geen eenduidige geaccepteerde soortnaam vast te stellen.',note:'Deze controle betreft uitsluitend de botanische soortnaam. Dit is geen goedkeuring of verificatie van de cultivarbenaming of van de identiteit van een fysieke boom.',noMatchNote:'Geen exacte overeenkomst voor deze botanische naam gevonden. Dat betekent niet dat de cultivar ongeldig is; de lijst is een soorten- en synoniemenlijst, geen volledige cultivarlijst.',notCheckedNote:'Er is geen bruikbare botanische soortnaam beschikbaar om te vergelijken.',otherSameName:'Andere vermeldingen met dezelfde naam (andere auteur)'},
    en: {accepted:'Accepted species name',synonym:'Synonym',unresolved:'Unresolved status',misapplied:'Misapplied name',multiple:'Conflicting sources',noMatch:'Not found',notChecked:'Not checked',heading:'Maple Society nomenclature check',taxon:'Botanical name',status:'List status',acceptedName:'Accepted name',entries:'Source entries',checked:'Compared on',source:'Source',multipleNote:'The remaining source entries conflict; no single accepted species name can be established.',note:'This check applies only to the botanical species name. It does not approve or verify the cultivar name or the identity of an individual tree.',noMatchNote:'No exact match for this botanical name was found. This does not mean the cultivar is invalid; the source is a species and synonym list, not a complete cultivar list.',notCheckedNote:'No usable botanical species name is available for comparison.',otherSameName:'Other entries with the same name (different author)'},
    de: {accepted:'Akzeptierter Artname',synonym:'Synonym',unresolved:'Status ungeklärt',misapplied:'Falsch angewendeter Name',multiple:'Widersprüchliche Quellen',noMatch:'Nicht gefunden',notChecked:'Nicht geprüft',heading:'Nomenklaturprüfung der Maple Society',taxon:'Botanischer Name',status:'Listenstatus',acceptedName:'Akzeptierter Name',entries:'Quelleneinträge',checked:'Verglichen am',source:'Quelle',multipleNote:'Die verbleibenden Quelleinträge widersprechen sich; ein eindeutiger akzeptierter Artname lässt sich nicht feststellen.',note:'Diese Prüfung betrifft ausschließlich den botanischen Artnamen. Sie bestätigt weder den Cultivarnamen noch die Identität eines einzelnen Baumes.',noMatchNote:'Für diesen botanischen Namen wurde kein exakter Treffer gefunden. Das bedeutet nicht, dass der Cultivar ungültig ist; die Quelle ist eine Arten- und Synonymliste, keine vollständige Cultivarliste.',notCheckedNote:'Es ist kein verwendbarer botanischer Artname für den Vergleich verfügbar.',otherSameName:'Weitere Einträge mit gleichem Namen (anderer Autor)'},
    fr: {accepted:'Nom d’espèce accepté',synonym:'Synonyme',unresolved:'Statut incertain',misapplied:'Nom mal appliqué',multiple:'Sources contradictoires',noMatch:'Non trouvé',notChecked:'Non vérifié',heading:'Vérification nomenclaturale Maple Society',taxon:'Nom botanique',status:'Statut dans la liste',acceptedName:'Nom accepté',entries:'Références sources',checked:'Comparé le',source:'Source',multipleNote:'Les références restantes sont contradictoires ; aucun nom d’espèce accepté unique ne peut être établi.',note:'Cette vérification concerne uniquement le nom botanique de l’espèce. Elle ne valide ni le nom du cultivar ni l’identité d’un arbre individuel.',noMatchNote:'Aucune correspondance exacte pour ce nom botanique. Cela ne signifie pas que le cultivar est invalide ; la source est une liste d’espèces et de synonymes, pas une liste complète de cultivars.',notCheckedNote:'Aucun nom botanique d’espèce exploitable n’est disponible pour la comparaison.',otherSameName:'Autres entrées portant le même nom (autre auteur)'}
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
  function badge(record) {
    const info = infoFor(record);
    if (info.state === 'loading' || info.state === 'noMatch' || info.state === 'notChecked') return '';
    const labelKey = ({accepted:'accepted',synonym:'synonym',unresolved:'unresolved',misapplied:'misapplied',multiple:'multiple'})[info.state] || 'multiple';
    const label = info.state === 'accepted' ? 'MS ✓' : 'MS · ' + t(labelKey);
    const title = info.taxon ? t('taxon') + ': ' + info.taxon + '. ' + t('note') : t('notCheckedNote');
    return '<span class="ms-nomenclature-badge is-' + escapeHtml(info.state) + '" title="' + escapeHtml(title) + '" aria-label="' + escapeHtml(t(labelKey)) + '">' + escapeHtml(label) + '</span>';
  }
  function detail(record) {
    const info = infoFor(record);
    if (info.state === 'loading') return '';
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
    const labelKey = ({accepted:'accepted',synonym:'synonym',unresolved:'unresolved',misapplied:'misapplied',multiple:'multiple',noMatch:'noMatch',notChecked:'notChecked'})[info.state] || 'notChecked';
    return '<details class="ms-nomenclature-flyout"><summary><span class="ms-flyout-source">Maple Society</span><strong>' + escapeHtml(t('heading')) + '</strong><span class="ms-flyout-status">' + escapeHtml(t(labelKey)) + '</span><span class="ms-flyout-chevron" aria-hidden="true">⌄</span></summary><div class="ms-flyout-content">' + content +
      '<p class="ms-nomenclature-meta">' + escapeHtml(t('checked')) + ': ' + escapeHtml(CHECKED_AT) + ' · ' + escapeHtml(t('source')) + ': ' + escapeHtml(sourceDate) + '</p>' +
      '<p class="ms-nomenclature-note">' + escapeHtml(t('note')) + '</p>' +
      '<a href="' + SOURCE_URL + '" target="_blank" rel="noopener noreferrer">The Maple Society — Accepted Synonyms List for Acer ↗</a></div></details>';
  }
  window.acerAtlasMsBadge = badge;
  window.acerAtlasMsDetail = detail;
  const style = document.createElement('style');
  style.textContent = '.ms-nomenclature-badge{display:inline-flex;align-items:center;vertical-align:middle;margin-left:6px;padding:2px 7px;border:1px solid #cbd9c8;border-radius:999px;font-size:10px;line-height:1.35;font-weight:750;white-space:nowrap;background:#edf3e9;color:#315c3e}.ms-nomenclature-badge.is-synonym{background:#fff3dc;border-color:#ead8ad;color:#79591e}.ms-nomenclature-badge.is-unresolved,.ms-nomenclature-badge.is-multiple,.ms-nomenclature-badge.is-misapplied{background:#f8e9e6;border-color:#e8c9c3;color:#8b4036}.ms-nomenclature-flyout{margin:12px 0 16px;border:1px solid var(--line,#dce3d8);border-radius:12px;background:var(--card,#fff);color:var(--ink,#1e2c24);font-size:12px;overflow:hidden}.ms-nomenclature-flyout>summary{display:flex;align-items:center;gap:9px;min-height:44px;padding:10px 12px;cursor:pointer;list-style:none}.ms-nomenclature-flyout>summary::-webkit-details-marker{display:none}.ms-flyout-source{flex:0 0 auto;padding:3px 7px;border-radius:6px;background:#e8eee3;color:#315d46;font-size:10px;font-weight:800}.ms-nomenclature-flyout>summary strong{font-size:12px}.ms-flyout-status{margin-left:auto;color:var(--muted,#66736a);font-size:11px}.ms-flyout-chevron{font-size:17px;color:var(--muted,#66736a);transition:transform .15s}.ms-nomenclature-flyout[open] .ms-flyout-chevron{transform:rotate(180deg)}.ms-flyout-content{padding:10px 13px 13px;border-top:1px solid var(--line,#dce3d8);background:var(--cream,#f7f6f0)}.ms-flyout-content p{margin:5px 0}.ms-flyout-content ul{margin:4px 0 8px;padding-left:18px}.ms-flyout-content li{margin:3px 0}.ms-nomenclature-flyout .ms-nomenclature-meta{color:var(--muted,#66736a);font-size:11px}.ms-nomenclature-flyout .ms-nomenclature-note{font-style:italic;color:var(--muted,#66736a)}.ms-nomenclature-flyout a{color:var(--leaf,#315d46);font-weight:650}.ms-related-entries{margin:8px 0;padding:7px 9px;border:1px solid var(--line,#dce3d8);border-radius:8px;background:#fff}.ms-related-entries>summary{cursor:pointer;font-weight:650;color:var(--leaf,#315d46)}';
;
  document.head.appendChild(style);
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