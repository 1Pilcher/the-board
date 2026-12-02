
(function(){
  // Static edition: no scroll engine, no animated effects. This
  // script only runs the reading chrome: the pill menu's edge
  // fades and active section, and - on the few pages that need it
  // (see needsW below) - the locked full-bleed width the bands
  // are sized from. (The progress bar's fill is CSS now, keyed
  // to the scroll position itself.) Nothing here moves, hides or
  // transforms any content.
  var root = document.documentElement;
  // The measured width only runs where a page needs its own
  // number: the Coffee transport stage, whose disc and wipes are
  // sized from --cw, and any page whose <html> element carries a
  // baked inline --cw (a build artifact the shared sheet cannot
  // override, so the measured width has to overwrite it - the
  // inline property is the marker, never a page name). Everywhere
  // else the sheet's own --cw governs: this helper never
  // measures, never writes, never sets a timer.
  var needsW = !!document.querySelector(".tx-stage") ||
    root.style.getPropertyValue("--cw").trim() !== "";
  function setW(){
    if(!needsW){ return; }
    var cw = root.clientWidth || window.innerWidth || 0;
    if(cw > 0){ root.style.setProperty("--cw", cw + "px"); root.style.setProperty("--chw", (cw / 2) + "px"); }
  }
  // Rotation repair: mid-turn, iOS reports the OLD width, and the
  // resize that follows can carry the landscape width into the
  // portrait layout - leaving --cw (and every full-bleed band
  // sized from it, the dot field's included) one orientation
  // behind, wider than the screen, with the browser zoomed out
  // to fit it. So a rotation does not trust any single event:
  // it re-measures on a short ladder of timers until the turn
  // has fully settled, takes the last (settled) width, and
  // clears any sideways pan the too-wide moment left behind.
  var settleTimers = [];
  function settleW(){
    if(!needsW){ return; }
    setW();
    for(var i = 0; i < settleTimers.length; i++){ clearTimeout(settleTimers[i]); }
    settleTimers = [];
    [60, 180, 360, 700].forEach(function(ms){
      settleTimers.push(setTimeout(function(){
        setW();
        if(window.scrollX){ window.scrollTo(0, window.scrollY || 0); }
      }, ms));
    });
  }
  var nav = document.getElementById("menu");
  function fade(){
    if(!nav){ return; }
    var max = nav.scrollWidth - nav.clientWidth, next;
    if(max <= 2){ next = "none"; }
    else if(nav.scrollLeft <= 2){ next = "right"; }
    else if(nav.scrollLeft >= max - 2){ next = "left"; }
    else { next = "both"; }
    if(nav.getAttribute("data-fade") !== next){ nav.setAttribute("data-fade", next); }
  }
  if(nav){ nav.addEventListener("scroll", fade, { passive: true }); }
  window.addEventListener("resize", function(){ setW(); fade(); }, { passive: true });
  window.addEventListener("orientationchange", function(){ settleW(); fade(); }, { passive: true });
  if(window.visualViewport){ window.visualViewport.addEventListener("resize", setW, { passive: true }); }
  window.addEventListener("pageshow", settleW, { passive: true });
  var links = {};
  var pillList = document.querySelectorAll("#menu a");
  Array.prototype.forEach.call(pillList, function(a){ links[a.getAttribute("href").slice(1)] = a; });
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var activeId = null;
  // Centre the active pill: scroll the pill container (never the
  // page) so the active section's pill sits in the middle of the
  // visible pill area, but only within the row's natural scroll
  // range - scrollLeft clamped to 0 through scrollWidth minus
  // clientWidth, with no extra room at either end. For the first
  // few sections the centring target falls below 0, so it clamps
  // to 0 and the row does not move at all: those pills simply
  // highlight in place, the first one at the menu's original
  // left padding. For the last section the target exceeds the
  // range, so the row stops at max scroll and that pill also
  // highlights in place. Middle sections centre normally. Works
  // the same in both scroll directions, because it runs on every
  // change of the active section. When every pill fits there is
  // nothing to scroll and the group is already centred by the
  // end pills' auto margins.
  function centerActive(){
    if(!nav || !activeId || !links[activeId]){ return; }
    var a = links[activeId];
    var max = nav.scrollWidth - nav.clientWidth;
    if(max <= 0){ return; }
    var target = a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2;
    if(target < 0){ target = 0; } if(target > max){ target = max; }
    if(Math.abs(nav.scrollLeft - target) < 1){ return; }
    if(reduceMotion || !nav.scrollTo){ nav.scrollLeft = target; }
    else { nav.scrollTo({ left: target, behavior: "smooth" }); }
  }
  function setActive(id){
    if(id === activeId){ return; }
    activeId = id;
    for(var k in links){ links[k].classList.toggle("active", k === id); }
    // Adding .active restarts the pill's pop animation in CSS;
    // centring rides along in the same beat.
    centerActive();
  }
  Array.prototype.forEach.call(document.querySelectorAll("#menu a"), function(a){
    a.addEventListener("click", function(){ setActive(a.getAttribute("href").slice(1)); });
  });
  window.addEventListener("resize", function(){ centerActive(); fade(); }, { passive: true });
  window.addEventListener("orientationchange", function(){ centerActive(); fade(); }, { passive: true });
  if(document.fonts && document.fonts.ready){ document.fonts.ready.then(function(){ centerActive(); fade(); }); }
  // Two-point scrollspy: each section owns the territory between its
  // own start point and the next section's start point. The active
  // section is the last one whose start has crossed the reading line
  // (40% down the viewport). The highlight therefore means the same
  // thing in both scroll directions, with no dead zones: everything
  // between a section's two points belongs to that section.
  var spyIds = Object.keys(links).filter(function(id){ return document.getElementById(id); });
  var spyLast = 0, spyTrail = null;
  function spyUpdate(){
    spyLast = Date.now();
    if(!spyIds.length){ return; }
    var line = window.innerHeight * 0.4;
    var current = null;
    spyIds.forEach(function(id){
      if(document.getElementById(id).getBoundingClientRect().top <= line){ current = id; }
    });
    if(current){ setActive(current); }
  }
  function spySchedule(){
    var wait = 50 - (Date.now() - spyLast);
    if(wait <= 0){ spyUpdate(); }
    else if(!spyTrail){ spyTrail = window.setTimeout(function(){ spyTrail = null; spyUpdate(); }, wait); }
  }
  window.addEventListener("scroll", spySchedule, { passive: true });
  window.addEventListener("resize", spySchedule, { passive: true });
  window.addEventListener("load", spySchedule, { passive: true });
  spyUpdate();
  settleW(); fade();
})();
