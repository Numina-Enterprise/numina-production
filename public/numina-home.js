
(function(){
  "use strict";

  /* ---------- mobile nav ---------- */
  var btn = document.getElementById('menuBtn');
  var nav = document.getElementById('mainNav');
  document.documentElement.classList.add('menu-ready');
  btn.addEventListener('click', function(){
    var open = nav.classList.toggle('open');
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  nav.addEventListener('click', function(e){
    if(e.target.tagName === 'A'){ nav.classList.remove('open'); btn.setAttribute('aria-expanded','false'); }
  });

  nav.addEventListener('keydown', function(event){
    if(event.key === 'Escape'){ nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
  });
  /* ---------- stack layer explorer ---------- */
  var LAYERS = {
    l1: {
      title: 'Layer 01 — Verified Foundations',
      body: 'The base of the stack is not a model or a network — it is mathematics that can be checked by anyone: cryptographic signatures, hash commitments, and machine-checked proofs. If this layer is right, everything above it inherits that certainty.',
      items: [
        '<strong>Ed25519 signing, X25519 exchange</strong> — separate keypairs for separate purposes, never reused across roles.',
        '<strong>Hash-committed artifacts</strong> — the universal pair (1A / 1B) binds two frozen builds by SHA-256, published in an IETF draft.',
        '<strong>Lean formalization</strong> — the protocol stack is being proven in Lean, with each theorem labeled at the level it is actually proven.'
      ]
    },
    l2: {
      title: 'Layer 02 — Numina Neural Network',
      body: 'On top of verified identity sits the connective fabric: agents, services, and people linked into one network. Membership is proven cryptographically, coordination is shared, and independence is preserved by design.',
      items: [
        '<strong>Proven identity</strong> — every node authenticates with its own keys; no asserted identities.',
        '<strong>Shared state, sovereign nodes</strong> — the raft holds together while each member keeps its own authority.',
        '<strong>No central point of trust</strong> — verification is distributed, matching the foundations below.'
      ]
    },
    l3: {
      title: 'Layer 03 — Numina LLM',
      body: 'The language model runs on the network and reasons over what the network can verify: signed documents, committed artifacts, and measured results. Its answers inherit the provenance of their context.',
      items: [
        '<strong>Grounded context</strong> — inputs carry provenance from Layers 01–02, not anonymous text alone.',
        '<strong>Stated uncertainty</strong> — the model reports confidence the way the lab reports measurements: honestly.',
        '<strong>Accountable output</strong> — responses can point back to the evidence they rest on.'
      ]
    },
    l4: {
      title: 'Layer 04 — Numina Research',
      body: 'Research is the stack auditing itself: quantum experiments on production hardware, formal-methods work, and standards publication. Findings feed back down — a failed measurement or a broken proof changes the layers below, not just the report.',
      items: [
        '<strong>Quantum program</strong> — Bell-state characterization across eight IBM Quantum backends, results published as measured.',
        '<strong>Standards program</strong> — draft-kott-numina-pair-binding, rev 02 posted Oct 18, 2026; rev 03 in preparation.',
        '<strong>Honest labeling</strong> — provisional stays provisional until a clean rerun says otherwise.'
      ]
    },
    l5: {
      title: 'Layer 05 — Applications & Accountability',
      body: 'At the top, products and partnerships put the stack to work — diagnostics, infrastructure, and collaborations. This is also where liability lives: whoever ships on Numina answers for what it does.',
      items: [
        '<strong>Built on the whole stack</strong> — applications inherit verified identity, grounded intelligence, and audited research.',
        '<strong>Liability by design</strong> — responsibility is assigned to a named party, not diffused into a process.',
        '<strong>Nothing unverifiable ships</strong> — the rule from Layer 01 applies at Layer 05 unchanged.'
      ]
    }
  };
  var panel = document.getElementById('panel-layer');
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.layer'));
  function showLayer(key, focusTab){
    var d = LAYERS[key];
    if(!d) return;
    var html = '<h3>' + d.title + '</h3><p>' + d.body + '</p><ul>';
    for(var i=0;i<d.items.length;i++){ html += '<li>' + d.items[i] + '</li>'; }
    html += '</ul>';
    panel.innerHTML = html;
    panel.setAttribute('aria-labelledby', 'tab-' + key);
    tabs.forEach(function(t){ t.setAttribute('aria-selected', t.getAttribute('data-layer') === key ? 'true' : 'false'); });
    if(focusTab){ document.getElementById('tab-' + key).focus(); }
  }
  tabs.forEach(function(t, idx){
    t.addEventListener('click', function(){ showLayer(t.getAttribute('data-layer'), false); });
    t.addEventListener('keydown', function(e){
      var next = null;
      if(e.key === 'ArrowDown' || e.key === 'ArrowRight'){ next = tabs[(idx+1) % tabs.length]; }
      if(e.key === 'ArrowUp' || e.key === 'ArrowLeft'){ next = tabs[(idx-1+tabs.length) % tabs.length]; }
      if(next){ e.preventDefault(); showLayer(next.getAttribute('data-layer'), true); }
    });
  });
  showLayer('l1', false);

  /* ---------- fleet filter ---------- */
  var chips = Array.prototype.slice.call(document.querySelectorAll('.chip'));
  var rows = Array.prototype.slice.call(document.querySelectorAll('.frow'));
  chips.forEach(function(chip){
    chip.addEventListener('click', function(){
      var f = chip.getAttribute('data-filter');
      chips.forEach(function(c){ c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
      rows.forEach(function(r){
        r.style.display = (f === 'all' || r.getAttribute('data-status') === f) ? '' : 'none';
      });
      animateBars();
    });
  });

  /* ---------- fidelity bars ---------- */
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function animateBars(){
    rows.forEach(function(r){
      if(r.style.display === 'none') return;
      var bar = r.querySelector('.bar i');
      if(!bar) return;
      var w = bar.getAttribute('data-w');
      if(reduced){ bar.style.width = w + '%'; return; }
      bar.style.width = '0%';
      requestAnimationFrame(function(){ requestAnimationFrame(function(){ bar.style.width = w + '%'; }); });
    });
  }
  var fleet = document.getElementById('fleet');
  if('IntersectionObserver' in window && !reduced){
    var fo = new IntersectionObserver(function(entries){
      entries.forEach(function(en){ if(en.isIntersecting){ animateBars(); fo.disconnect(); } });
    }, {threshold:.25});
    fo.observe(fleet);
  } else { animateBars(); }

  /* ---------- scroll reveal ---------- */
  var revealEls = document.querySelectorAll('.reveal');
  if('IntersectionObserver' in window && !reduced){
    var ro = new IntersectionObserver(function(entries){
      entries.forEach(function(en){ if(en.isIntersecting){ en.target.classList.add('in'); ro.unobserve(en.target); } });
    }, {threshold:.12});
    revealEls.forEach(function(el){ ro.observe(el); });
  } else {
    revealEls.forEach(function(el){ el.classList.add('in'); });
  }

  /* ---------- footer year ---------- */

})();
