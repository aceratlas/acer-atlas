(() => {
  'use strict';
  const SOURCE_URL = 'https://maplesociety.org/species-list/accepted-synonyms-list-for-acer/';
  const CHECKED_AT = new Date().toISOString().slice(0, 10);
  let ready = false;
  let sourceDate = 'January 2021';
  const byTaxon = new Map();
  const labels = {
    nl: {accepted:'Geaccepteerde soortnaam',synonym:'Synoniem',unresolved:'Status onzeker',misapplied:'Verkeerd toegepast',multiple:'Controle nodig',noMatch:'Niet gevonden',notChecked:'Niet gecontroleerd',heading:'Maple Society-nomenclatuurcontrole',taxon:'Botanische naam',status:'Status in de lijst',acceptedName:'Geaccepteerde naam',entries:'Bronvermeldingen',checked:'Vergelijking uitgevoerd op',source:'Bron',multipleNote:'Er zijn meerdere of tegenstrijdige bronvermeldingen gevonden. De uitkomst is niet eenduidig en moet handmatig worden gecontroleerd.',note:'Deze controle betreft uitsluitend de botanische soortnaam. Dit is geen goedkeuring of verificatie van de cultivarbenaming of van de identiteit van een fysieke boom.',noMatchNote:'Geen exacte overeenkomst voor deze botanische naam gevonden. Dat betekent niet dat de cultivar ongeldig is; de lijst is een soorten- en synoniemenlijst, geen volledige cultivarlijst.',notCheckedNote:'Er is geen bruikbare botanische soortnaam beschikbaar om te vergelijken.'},
    en: {accepted:'Accepted species name',synonym:'Synonym',unresolved:'Unresolved status',misapplied:'Misapplied name',multiple:'Review required',noMatch:'Not found',notChecked:'Not checked',heading:'Maple Society nomenclature check',taxon:'Botanical name',status:'List status',acceptedName:'Accepted name',entries:'Source entries',checked:'Compared on',source:'Source',multipleNote:'Multiple or conflicting source entries were found. The result is ambiguous and requires manual review.',note:'This check applies only to the botanical species name. It does not approve or verify the cultivar name or the identity of an individual tree.',noMatchNote:'No exact match for this botanical name was found. This does not mean the cultivar is invalid; the source is a species and synonym list, not a complete cultivar list.',notCheckedNote:'No usable botanical species name is available for comparison.'},
    de: {accepted:'Akzeptierter Artname',synonym:'Synonym',unresolved:'Status ungeklärt',misapplied:'Falsch angewendeter Name',multiple:'Überprüfung erforderlich',noMatch:'Nicht gefunden',notChecked:'Nicht geprüft',heading:'Nomenklaturprüfung der Maple Society',taxon:'Botanischer Name',status:'Listenstatus',acceptedName:'Akzeptierter Name',entries:'Quelleneinträge',checked:'Verglichen am',source:'Quelle',multipleNote:'Es wurden mehrere oder widersprüchliche Quelleinträge gefunden. Das Ergebnis ist nicht eindeutig und muss manuell geprüft werden.',note:'Diese Prüfung betrifft ausschließlich den botanischen Artnamen. Sie bestätigt weder den Cultivarnamen noch die Identität eines einzelnen Baumes.',noMatchNote:'Für diesen botanischen Namen wurde kein exakter Treffer gefunden. Das bedeutet nicht, dass der Cultivar ungültig ist; die Quelle ist eine Arten- und Synonymliste, keine vollständige Cultivarliste.',notCheckedNote:'Es ist kein verwendbarer botanischer Artname für den Vergleich verfügbar.'},
    fr: {accepted:'Nom d’espèce accepté',synonym:'Synonyme',unresolved:'Statut incertain',misapplied:'Nom mal appliqué',multiple:'Vérification requise',noMatch:'Non trouvé',notChecked:'Non vérifié',heading:'Vérification nomenclaturale Maple Society',taxon:'Nom botanique',status:'Statut dans la liste',acceptedName:'Nom accepté',entries:'Références sources',checked:'Comparé le',source:'Source',multipleNote:'Plusieurs références ou des références contradictoires ont été trouvées. Le résultat est ambigu et doit être vérifié manuellement.',note:'Cette vérification concerne uniquement le nom botanique de l’espèce. Elle ne valide ni le nom du cultivar ni l’identité d’un arbre individuel.',noMatchNote:'Aucune correspondance exacte pour ce nom botanique. Cela ne signifie pas que le cultivar est invalide ; la source est une liste d’espèces et de synonymes, pas une liste complète de cultivars.',notCheckedNote:'Aucun nom botanique d’espèce exploitable n’est disponible pour la comparaison.'}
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
    const statuses = [...new Set(matches.map(item => String(item.status || 'Unknown')))];
    const acceptedNames = [...new Set(matches.map(item => String(item.accepted_name || '').trim()).filter(Boolean))];
    const state = statuses.length > 1 || acceptedNames.length > 1 ? 'multiple' :
      statuses[0].toLowerCase() === 'accepted' ? 'accepted' :
      statuses[0].toLowerCase() === 'synonym' ? 'synonym' :
      statuses[0].toLowerCase() === 'unresolved' ? 'unresolved' : statuses[0].toLowerCase() === 'misapplied' ? 'misapplied' : 'multiple';
    return {state:state,taxon:taxon,matches:matches,statuses:statuses,acceptedNames:acceptedNames};
  }
  function badge(record) {
    const info = infoFor(record);
    if (info.state === 'loading') return '';
    const labelKey = ({accepted:'accepted',synonym:'synonym',unresolved:'unresolved',misapplied:'misapplied',multiple:'multiple',noMatch:'noMatch',notChecked:'notChecked'})[info.state] || 'multiple';
    const title = info.taxon ? t('taxon') + ': ' + info.taxon + '. ' + t('note') : t('notCheckedNote');
    return '<span class="ms-nomenclature-badge is-' + escapeHtml(info.state) + '" title="' + escapeHtml(title) + '" aria-label="' + escapeHtml(t(labelKey)) + '">' + escapeHtml(t(labelKey)) + '</span>';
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
      content = '<p><strong>' + escapeHtml(t('taxon')) + ':</strong> <i>' + escapeHtml(info.taxon) + '</i></p>' +
        '<p><strong>' + escapeHtml(t('status')) + ':</strong> ' + escapeHtml(statusText) + '</p>' + multipleNote +
        '<p><strong>' + escapeHtml(t('acceptedName')) + ':</strong> ' + escapeHtml(accepted) + '</p>' +
        '<p><strong>' + escapeHtml(t('entries')) + ':</strong></p><ul>' + sourceEntries + '</ul>';
    }
    return '<section class="ms-nomenclature-detail"><strong>' + escapeHtml(t('heading')) + '</strong>' + content +
      '<p class="ms-nomenclature-meta">' + escapeHtml(t('checked')) + ': ' + escapeHtml(CHECKED_AT) + ' · ' + escapeHtml(t('source')) + ': ' + escapeHtml(sourceDate) + '</p>' +
      '<p class="ms-nomenclature-note">' + escapeHtml(t('note')) + '</p>' +
      '<a href="' + SOURCE_URL + '" target="_blank" rel="noopener noreferrer">The Maple Society — Accepted Synonyms List for Acer ↗</a></section>';
  }
  window.acerAtlasMsBadge = badge;
  window.acerAtlasMsDetail = detail;
  const style = document.createElement('style');
  style.textContent = '.ms-nomenclature-badge{display:inline-flex;align-items:center;vertical-align:middle;margin-left:6px;padding:2px 7px;border:1px solid #d5dfd1;border-radius:999px;font-size:10px;line-height:1.35;font-weight:750;white-space:nowrap;background:#edf3e9;color:#315c3e}.ms-nomenclature-badge.is-synonym{background:#fff3dc;border-color:#ead8ad;color:#79591e}.ms-nomenclature-badge.is-unresolved,.ms-nomenclature-badge.is-multiple{background:#f8e9e6;border-color:#e8c9c3;color:#8b4036}.ms-nomenclature-badge.is-noMatch,.ms-nomenclature-badge.is-notChecked{background:#f0f2ee;border-color:#dce1d9;color:#68736a}.ms-nomenclature-badge.is-misapplied{background:#f8e9e6;border-color:#e8c9c3;color:#8b4036}.ms-nomenclature-detail{margin:12px 0 16px;padding:12px 14px;border-left:3px solid #789879;border-radius:8px;background:#f4f7f1;color:var(--ink,#1e2c24);font-size:12px}.ms-nomenclature-detail>strong{display:block;margin-bottom:7px;color:var(--forest,#193b2e);font-size:13px}.ms-nomenclature-detail p{margin:5px 0}.ms-nomenclature-detail ul{margin:4px 0 8px;padding-left:18px}.ms-nomenclature-detail li{margin:3px 0}.ms-nomenclature-detail .ms-nomenclature-meta{color:var(--muted,#66736a);font-size:11px}.ms-nomenclature-detail .ms-nomenclature-note{font-style:italic;color:var(--muted,#66736a)}.ms-nomenclature-detail a{color:var(--leaf,#315d46);font-weight:650}';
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