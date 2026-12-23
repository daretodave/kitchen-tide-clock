(function () {
  "use strict";

  // One tide cycle: 12 hours 25 minutes (the usual twice-a-day tide).
  var CYCLE = (12 * 60 + 25) * 60 * 1000;
  var HOUR = 60 * 60 * 1000;
  var MIN = 60 * 1000;
  var NEAR = 10 * MIN; // "now" window around high and low
  var NUDGE = 10 * MIN;
  var KEY = "kitchenTideClock.lastHigh";

  var $ = function (id) { return document.getElementById(id); };
  var dial = $("dial"), hand = $("hand"), water = $("water");
  var waveBack = $("wave-back"), waveFront = $("wave-front");
  var statusEl = $("status"), subEl = $("sub"), timesEl = $("times");
  var nextHighEl = $("next-high"), nextLowEl = $("next-low");
  var nowEl = $("now"), form = $("form"), when = $("when"), errorEl = $("error");
  var savedEl = $("saved"), clearBtn = $("clear");
  var earlierBtn = $("earlier"), laterBtn = $("later"), nowBtn = $("now-btn");

  var lastHigh = load();
  var shownAngle = 0;
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- storage ----------
  function load() {
    try {
      var v = localStorage.getItem(KEY);
      var n = v === null ? NaN : Number(v);
      return isFinite(n) ? n : null;
    } catch (e) { return null; }
  }
  function save(ms) {
    lastHigh = ms;
    try {
      if (ms === null) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, String(ms));
    } catch (e) { /* private mode: still works until reload */ }
  }

  // ---------- formatting ----------
  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function toInputValue(ms) {
    var d = new Date(ms);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) +
      "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function fromInputValue(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v || "");
    if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], 0, 0);
    return isNaN(d.getTime()) ? null : d.getTime();
  }

  function clock(ms) {
    return new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  function dayStart(ms) { var d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); }

  function dayWord(ms, now) {
    var diff = Math.round((dayStart(ms) - dayStart(now)) / (24 * HOUR));
    if (diff === 0) return "Today";
    if (diff === 1) return "Tomorrow";
    if (diff === -1) return "Yesterday";
    return new Date(ms).toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" });
  }

  function when2(ms, now) {
    var w = dayWord(ms, now);
    return w === "Today" ? clock(ms) : w + " " + clock(ms);
  }

  function duration(ms) {
    var total = Math.max(0, Math.round(ms / MIN));
    var h = Math.floor(total / 60), m = total % 60;
    if (h === 0) return m + " min";
    if (m === 0) return h + " h";
    return h + " h " + m + " min";
  }

  // ---------- dial drawing ----------
  function buildTicks() {
    var g = $("ticks");
    var ns = "http://www.w3.org/2000/svg";
    var hoursInCycle = CYCLE / HOUR;
    function add(hoursFromHigh, major, label) {
      var a = (hoursFromHigh / hoursInCycle) * 2 * Math.PI;
      var s = Math.sin(a), c = -Math.cos(a);
      var r1 = major ? 84 : 89, r2 = 94;
      var line = document.createElementNS(ns, "line");
      line.setAttribute("x1", (s * r1).toFixed(2));
      line.setAttribute("y1", (c * r1).toFixed(2));
      line.setAttribute("x2", (s * r2).toFixed(2));
      line.setAttribute("y2", (c * r2).toFixed(2));
      line.setAttribute("class", major ? "major" : "minor");
      g.appendChild(line);
      if (label) {
        var t = document.createElementNS(ns, "text");
        t.setAttribute("x", (s * 75).toFixed(2));
        t.setAttribute("y", (c * 75).toFixed(2));
        t.textContent = label;
        g.appendChild(t);
      }
    }
    add(0, true);
    add(hoursInCycle / 2, true);
    for (var h = 0.5; h < hoursInCycle / 2 - 0.1; h += 0.5) {
      var whole = h % 1 === 0;
      var label = whole && h <= 5 ? String(h) : null;
      add(h, whole, label);                 // hours after high (falling side)
      add(hoursInCycle - h, whole, label);  // hours before high (rising side)
    }
  }

  function wavePath(offset, amp, len) {
    var d = "M-120 260 L-120 0";
    for (var x = -120; x <= 120; x += 4) {
      var y = Math.sin((x + offset) / len * 2 * Math.PI) * amp;
      d += " L" + x + " " + y.toFixed(2);
    }
    return d + " L120 260 Z";
  }

  var waveT = 0, lastFrame = 0, waving = false;
  function drawWaves(ts) {
    if (reduceMotion || document.visibilityState !== "visible") { waving = false; return; }
    if (ts - lastFrame > 40) {
      waveT += Math.min(ts - lastFrame, 200) / 1000;
      lastFrame = ts;
      waveBack.setAttribute("d", wavePath(waveT * 14, 3.2, 70));
      waveFront.setAttribute("d", wavePath(-waveT * 20 + 30, 2.6, 55));
    }
    requestAnimationFrame(drawWaves);
  }
  function startWaves() {
    if (waving || reduceMotion) return;
    waving = true;
    lastFrame = performance.now();
    requestAnimationFrame(drawWaves);
  }

  function setHand(angle) {
    // Always turn the short way so the hand never spins backwards round the dial.
    var delta = ((angle - shownAngle) % 360 + 540) % 360 - 180;
    shownAngle += delta;
    hand.style.transform = "rotate(" + shownAngle.toFixed(2) + "deg)";
  }

  function setWater(level) {
    // level 1 = high (water near the top), 0 = low
    var y = 70 - level * 128;
    water.style.transform = "translateY(" + y.toFixed(1) + "px)";
  }

  // ---------- main update ----------
  function render() {
    var now = Date.now();
    nowEl.textContent = dayWord(now, now) === "Today"
      ? new Date(now).toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" }) + " · " + clock(now)
      : clock(now);

    var hasSetting = lastHigh !== null;
    dial.classList.toggle("empty", !hasSetting);
    earlierBtn.disabled = laterBtn.disabled = !hasSetting;
    clearBtn.hidden = !hasSetting;

    if (!hasSetting) {
      setHand(0);
      setWater(0.5);
      statusEl.textContent = "Set the last high tide to start the clock.";
      subEl.textContent = "Enter it below, or tap “High tide is now” when the water is at its highest.";
      timesEl.hidden = true;
      savedEl.textContent = "";
      dial.setAttribute("aria-label", "Tide clock, not set yet");
      return;
    }

    var since = ((now - lastHigh) % CYCLE + CYCLE) % CYCLE; // time since the most recent high
    var phase = since / CYCLE;
    var untilHigh = CYCLE - since;
    var untilLow = since < CYCLE / 2 ? CYCLE / 2 - since : CYCLE * 1.5 - since;
    var falling = since < CYCLE / 2;

    setHand(phase * 360);
    setWater((1 + Math.cos(phase * 2 * Math.PI)) / 2);

    var nearHigh = since < NEAR || untilHigh < NEAR;
    var nearLow = Math.abs(since - CYCLE / 2) < NEAR;

    if (nearHigh) {
      statusEl.textContent = "It’s high tide.";
      subEl.textContent = since < NEAR
        ? "High water was " + (Math.round(since / MIN) || "under 1") + " min ago. Low tide in " + duration(untilLow) + "."
        : "High water in about " + Math.max(1, Math.round(untilHigh / MIN)) + " min.";
    } else {
      statusEl.textContent = "High tide in " + duration(untilHigh);
      if (nearLow) subEl.textContent = "It’s low tide now. The water will start coming back in.";
      else if (falling) subEl.textContent = "The tide is going out. Low tide in " + duration(untilLow) + ".";
      else subEl.textContent = "The tide is coming in.";
    }

    var nextHigh = now + untilHigh;
    if (since < NEAR) nextHigh = now - since + CYCLE; // just past high: show the one after
    nextHighEl.textContent = when2(nextHigh, now);
    nextLowEl.textContent = when2(now + untilLow, now);
    timesEl.hidden = false;

    var note = "Last high tide set: " + dayWord(lastHigh, now).replace(/^(Today|Tomorrow|Yesterday)$/, function (w) { return w.toLowerCase(); }) +
      " at " + clock(lastHigh) + ".";
    if (lastHigh > now + MIN) note += " That’s in the future, so the clock counts back from it.";
    savedEl.textContent = note + " Saved on this device.";

    var hoursFrom = since / HOUR;
    dial.setAttribute("aria-label", falling
      ? "Hand is " + hoursFrom.toFixed(1) + " hours after high tide, tide going out"
      : "Hand is " + (untilHigh / HOUR).toFixed(1) + " hours before high tide, tide coming in");
  }

  function setLastHigh(ms) {
    save(ms);
    when.value = toInputValue(ms);
    errorEl.textContent = "";
    render();
  }

  // ---------- events ----------
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var ms = fromInputValue(when.value);
    if (ms === null) {
      errorEl.textContent = "Please pick a date and a time for the last high tide.";
      when.focus();
      return;
    }
    setLastHigh(ms);
  });

  nowBtn.addEventListener("click", function () {
    var d = new Date(); d.setSeconds(0, 0);
    setLastHigh(d.getTime());
  });

  earlierBtn.addEventListener("click", function () { if (lastHigh !== null) setLastHigh(lastHigh - NUDGE); });
  laterBtn.addEventListener("click", function () { if (lastHigh !== null) setLastHigh(lastHigh + NUDGE); });

  clearBtn.addEventListener("click", function () {
    save(null);
    var d = new Date(); d.setSeconds(0, 0);
    when.value = toInputValue(d.getTime());
    render();
    when.focus();
  });

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") {
      render();
      startWaves();
    }
  });

  window.addEventListener("storage", function (e) {
    if (e.key === KEY) { lastHigh = load(); if (lastHigh !== null) when.value = toInputValue(lastHigh); render(); }
  });

  // ---------- start ----------
  buildTicks();
  var start = new Date(); start.setSeconds(0, 0);
  when.value = toInputValue(lastHigh !== null ? lastHigh : start.getTime());
  // Place the hand without the swing animation on first load.
  hand.style.transition = "none"; water.style.transition = "none";
  render();
  requestAnimationFrame(function () { requestAnimationFrame(function () {
    hand.style.transition = ""; water.style.transition = "";
  }); });
  waveBack.setAttribute("d", wavePath(0, 3.2, 70));
  waveFront.setAttribute("d", wavePath(30, 2.6, 55));
  startWaves();
  setInterval(render, 15 * 1000);
})();
