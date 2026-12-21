"use strict";
const { days, anchors, pins, mealPlan } = window.pocketTrip;
const main = document.querySelector("#main");
const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
const E = escapeHtml;
const dayLink = (d, s = 1, a = "") =>
  "#day/" + d + "/" + s + (a !== "" ? "/" + encodeURIComponent(a) : "");
const pinLink = (id, context = "") =>
  "#pin/" + id + (context ? "/" + context : "");
const anchorOf = (key) => anchors[String(key)];
const external = (label, url, cls = "") =>
  '<a class="' +
  cls +
  '" href="' +
  E(url) +
  '" target="_blank" rel="noopener noreferrer">' +
  E(label) +
  "</a>";
const internal = (label, url, cls = "btn") =>
  '<a class="' + cls + '" href="' + E(url) + '">' + E(label) + "</a>";
function dbRead(key) {
  try {
    return localStorage.getItem("japanPocket." + key) || "";
  } catch {
    return "";
  }
}
function dbWrite(key, value) {
  try {
    localStorage.setItem("japanPocket." + key, value);
  } catch {}
}
function parts() {
  return location.hash
    .replace(/^#/, "")
    .split("/")
    .map((value) => {
      try {
        return decodeURIComponent(value);
      } catch {
        return "";
      }
    });
}
function distance(meters) {
  return meters < 50
    ? "Within 50 m"
    : meters < 1000
      ? "≈ " + Math.round(meters / 10) * 10 + " m"
      : "≈ " + (meters / 1000).toFixed(1) + " km";
}
function walkUrl(from, to) {
  const url = new URL(to.go);
  url.searchParams.set("origin", from.lat + "," + from.lon);
  url.searchParams.set("travelmode", "walking");
  return url.href;
}
function siteDate() {
  const date = new Date();
  const iso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type) => iso.find((x) => x.type === type).value;
  return part("year") === "2026" && part("month") === "12"
    ? Number(part("day"))
    : 0;
}
function localTripDay() {
  const tokyo = siteDate(),
    la = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Los_Angeles",
      month: "numeric",
      day: "numeric",
      year: "numeric",
    }).format(new Date());
  if (la === "12/13/2026" && tokyo <= 14) return 13;
  return days[tokyo] ? tokyo : 0;
}
function setTab(tab, day) {
  const mapLink = document.querySelector('.mast nav a[href^="map.html"]');
  if (mapLink) mapLink.href = day ? "map.html#day=" + day : "map.html";
  document.querySelectorAll("[data-tab]").forEach((link) => {
    if (link.dataset.tab === tab) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}
function renderHome() {
  setTab("days");
  document.title = "Your trip days · Japan pocket guide";
  const today = localTripDay(),
    saved = dbRead("position");
  const recent = /^#day\/(\d+)\/(\d+)(?:\/[\w-]+)?$/.exec(saved);
  const valid = recent && days[recent[1]]?.segments[Number(recent[2]) - 1];
  const resume = valid && (!today || Number(recent[1]) === today);
  let primary = resume
    ? internal("Continue Dec " + recent[1], saved, "btn primary")
    : internal(
        today ? "Open today’s plan" : "Start with departure day",
        dayLink(today || 13),
        "btn primary",
      );
  const cities = [
    ["Osaka", "Dec 13–16", [13, 14, 15, 16]],
    ["Kyoto", "Dec 17–18", [17, 18]],
    ["Tokyo", "Dec 19–24", [19, 20, 21, 22, 23, 24]],
  ];
  main.innerHTML =
    '<div class="wrap"><section class="landing"><div><p class="eyebrow">December 13–24, 2026</p><h1>Your Japan pocket guide</h1><p class="introtext">Start here each morning for today’s walk and meal picks. Tap Map to see where you’re going, or Saved places to look up a name.</p><div class="home-actions">' +
    primary +
    internal("Saved places", "#places", "utility") +
    '</div></div><div class="photos" aria-hidden="true">' +
    ["osaka", "kyoto", "tokyo"]
      .map((c) => '<img alt="" src="images/' + c + '.webp">')
      .join("") +
    '</div></section><div class="dayheading"><h2>Choose your day</h2><nav aria-label="Jump to city">' +
    cities
      .map(
        ([city]) =>
          '<a href="#city-' +
          city +
          '" data-jump="city-' +
          city +
          '">' +
          city +
          "</a>",
      )
      .join("") +
    '</nav></div><div class="home-grid">' +
    cities
      .map(
        ([city, range, ds]) =>
          '<section class="citycard" id="city-' +
          city +
          '"><div class="cityhead"><h3>' +
          city +
          "</h3><span>" +
          range +
          "</span></div>" +
          ds
            .map(
              (n) =>
                '<a class="dlink" href="' +
                dayLink(n) +
                '"><span class="datebox">' +
                days[n].weekday +
                "<b>" +
                n +
                "</b></span><strong>" +
                E(days[n].headline) +
                "</strong></a>",
            )
            .join("") +
          "</section>",
      )
      .join("") +
    "</div></div>";
}
const searchState = { city: "", query: "" };
function renderPlaces() {
  setTab("places");
  document.title = "Saved places · Japan pocket guide";
  main.innerHTML =
    '<div class="wrap narrow"><p class="eyebrow">Your trip collection</p><div class="pinhead"><h1>Saved places</h1><p>Find a shop, landmark or food save. Open its entry to see where it fits in your itinerary.</p></div><div class="searchbox"><div class="field"><label for="search">Find a place or neighborhood</label><input type="search" id="search" placeholder="e.g. Ginza or KAI" value="' +
    E(searchState.query) +
    '"></div><div class="field"><label for="city">City</label><span class="selectwrap"><select id="city">' +
    ["", "Osaka", "Kyoto", "Tokyo", "Side trips"]
      .map(
        (c) =>
          '<option value="' +
          c +
          '"' +
          (c === searchState.city ? " selected" : "") +
          ">" +
          (c || "All cities") +
          "</option>",
      )
      .join("") +
    '</select></span></div></div><div id="results"></div></div>';
  function filter() {
    searchState.city = document.querySelector("#city").value;
    searchState.query = document.querySelector("#search").value;
    const norm = (s) =>
      String(s)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[’'’.-]/g, "");
    const q = norm(searchState.query.trim()),
      items = Object.values(pins).filter(
        (p) =>
          (!searchState.city || searchState.city === p.city) &&
          norm(
            [
              p.name,
              p.city,
              p.area,
              p.kind,
              p.type || "",
              ...(p.branchAliases || []),
            ].join(" "),
          ).includes(q),
      );
    const byArea = new Map();
    for (const p of items.sort(
      (a, b) =>
        a.city.localeCompare(b.city) ||
        a.area.localeCompare(b.area) ||
        a.name.localeCompare(b.name),
    )) {
      const label = p.city + " · " + p.area;
      if (!byArea.has(label)) byArea.set(label, []);
      byArea.get(label).push(p);
    }
    document.querySelector("#results").innerHTML =
      '<p class="minor" role="status">' +
      (items.length
        ? items.length + " matching places"
        : "No matches. Try a shorter name or choose All cities.") +
      "</p>" +
      [...byArea]
        .map(
          ([area, pp]) =>
            '<section class="pin-group"><h2>' +
            E(area) + "</h2>" +
            [
              ["Food & snacks", pp.filter((p) => p.kind === "Food & drink")],
              ["Shops", pp.filter((p) => p.kind === "Shopping")],
              ["Other saved places", pp.filter((p) => !["Food & drink", "Shopping"].includes(p.kind))],
            ].filter(([, group]) => group.length).map(([label, group]) =>
              '<h3 class="directory-category">' + E(label) + '</h3><div class="savedrow">' +
              group.map((p) =>
                '<a class="savedhit" href="' + pinLink(p.id) + '"><strong>' +
                E(p.name) + '</strong><small>' + E(p.type || p.kind) + '</small></a>'
              ).join("") + '</div>'
            ).join("") + '</section>',
        )
        .join("");
  }
  document.querySelector("#search").addEventListener("input", filter);
  document.querySelector("#city").addEventListener("change", filter);
  filter();
}
function saveLabel(id) {
  const count = pins[id].saves;
  if (count === 0) return pins[id].sourceLabel || "Added by you";
  return count === 1 ? "1 saved TikTok" : count + " saved TikToks";
}
function foodItem(hit, pick, stop) {
  const p = pins[hit.id];
  const origin = anchorOf(
    pick && stop.walkFrom != null ? stop.walkFrom : hit.anchor,
  );
  const canWalk = origin && String(origin.pin) !== String(p.id);
  const walking = canWalk ? walkUrl(origin, p) : p.go;
  const directionsLabel = canWalk ? "Walk from " + origin.name : "Directions";
  const distanceLabel =
    !pick && canWalk
      ? " · " + distance(hit.meters) + " from " + E(origin.name)
      : "";
  const details = p.url ? external("Menu or details", p.url, "menulink") : "";
  const sourceLink = p.saves
    ? internal(saveLabel(p.id), "map.html#pin=" + p.id, "savecount")
    : '<span class="savecount">' + E(saveLabel(p.id)) + "</span>";
  return (
    '<article class="' +
    (pick ? "mealpick" : "foodrow assigned") +
    '" data-food-id="' +
    p.id +
    '" data-role="' +
    (pick ? "pick" : "nearby") +
    '"><p class="foodlabel">' +
    E(pick ? stop.mealLabel + " pick" : hit.planned ? "Planned café stop" : p.type || p.kind) +
    distanceLabel +
    (pick || hit.planned ? "</p><h3>" : "</p><h4>") +
    E(p.name) +
    (pick || hit.planned ? "</h3><p>" : "</h4><p>") +
    E(pick ? stop.action : p.try || p.why) +
    "</p>" +
    (p.fit ? '<p class="warn">' + E(p.fit) + "</p>" : "") +
    (p.caution ? '<p class="warn">' + E(p.caution) + "</p>" : "") +
    '<div class="mealmeta">' +
    sourceLink +
    details +
    "</div>" +
    external(directionsLabel, walking, pick ? "btn primary" : "walk") +
    "</article>"
  );
}
function areaPanel(stop, context) {
  const foods = stop.foodOptions.filter((hit) => hit.id !== stop.mealPick && !hit.planned);
  const snacks = stop.snackNotes || [];
  const shops = stop.nearbyShops || [];
  if (!foods.length && !snacks.length && !shops.length) return "";

  const foodRows = foods.map((hit) => foodItem(hit, false, stop)).join("") +
    snacks.map((snack) =>
      '<article class="foodrow assigned"><h4>' + E(snack.name) + '</h4><p>' +
      E(snack.text) + '</p>' + (snack.url ? external("Details", snack.url, "walk") : "") +
      '</article>').join("");
  const shopRows = shops.map((hit) => {
    const shop = pins[hit.id];
    const from = anchorOf(hit.anchor);
    const description = stop.shopNote?.id === hit.id ? stop.shopNote.text : shop.why;
    return '<article class="visitrow" data-shop-id="' + shop.id + '"><h4>' +
      internal(shop.name, pinLink(shop.id, context), "vbtn") +
      '</h4><p>' + E(description) + '</p><p class="minor">' +
      distance(hit.meters) + " from " + E(from.name) + " · " +
      external("Walk", walkUrl(from, shop)) + '</p></article>';
  }).join("");

  return '<section class="foodpanel assignedpanel" id="in-area" aria-labelledby="area-title">' +
    '<div class="foodbody"><h2 class="areatitle" id="area-title">In this area</h2>' +
    (foodRows ? '<section class="area-group"><h3>Food &amp; snacks</h3>' + foodRows + '</section>' : "") +
    (shopRows ? '<section class="area-group"><h3>Shops</h3>' + shopRows + '</section>' : "") +
    '</div></section>';
}
function extraNotes(d) {
  const hotel = days[d].hotel,
    prayer = days[d].prayer;
  return (
    (prayer
      ? '<details class="more"><summary>' +
        E(prayer[0]) +
        '</summary><div class="moreinner">' +
        E(prayer[1]) +
        " " +
        external("Visitor information", prayer[2]) +
        "</div></details>"
      : "") +
    (hotel
      ? '<details class="more"><summary>Hotel & taxi card</summary><div class="moreinner hotelbox"><h3>' +
        E(hotel[0]) +
        '</h3><p lang="ja">' +
        E(hotel[1]) +
        "</p><p>" +
        E(hotel[2]) +
        "</p>" +
        external("Hotel access", hotel[3]) +
        "</div></details>"
      : "")
  );
}
function mealShortcut(steps, index) {
  const now = steps[index];
  if (now.mealPick != null)
    return '<a href="#food" data-jump="food">' + E(now.mealLabel) + " pick</a>";
  if (now.foodOptions.some((hit) => !hit.planned) || now.snackNotes?.length || now.nearbyShops?.length)
    return '<a href="#in-area" data-jump="in-area">In this area</a>';
  const next = steps.findIndex((step, i) => i > index && (step.mealPick != null || step.bookedMeal));
  if (next < 0) return "";
  return internal(
    "Next " + (steps[next].bookedMeal || steps[next].mealLabel).toLowerCase(),
    dayLink(parts()[1], next + 1),
    "",
  );
}
function renderDay(n, s, k) {
  setTab("days", n);
  const day = days[n],
    steps = day.segments;
  s = Math.min(steps.length, Math.max(1, Number(s) || 1));
  const stop = steps[s - 1],
    keys = stop.anchors;
  const origin = anchorOf(
    keys.find((key) => String(key) === String(k)) ?? keys[0],
  );
  const context = n + "/" + s + "/" + encodeURIComponent(origin.key);
  dbWrite("position", "#day/" + context);
  document.title = stop.title + " · Dec " + n + " · Japan pocket guide";
  const next =
    s < steps.length
      ? internal("Next · " + steps[s].title, dayLink(n, s + 1), "btn primary")
      : n < 24
        ? internal("Next day · Dec " + (n + 1), dayLink(n + 1), "btn primary")
        : internal("All trip days", "#days", "btn primary");
  const journey=stop.onward;
  const onward=journey ? '<section class="sheet onward"><p class="eyebrow">When you leave · '+E(journey.mode)+'</p><h2>'+E(journey.title)+'</h2><p>'+E(journey.text)+'</p>'+(journey.rain?'<p><strong>If it rains</strong><br>'+E(journey.rain)+'</p>':'')+(journey.url?external("Open this route in Maps",journey.url,"vbtn"):"")+'</section>' : "";
  const controls =
    '<div class="step-nav">' +
    (s > 1
      ? internal("Previous stop", dayLink(n, s - 1), "utility")
      : "<span></span>") +
    next +
    "</div>";
  const picker =
    '<div class="mobile-picker"><label for="stopselect">Your day · choose a stop</label><span class="selectwrap"><select id="stopselect">' +
    steps
      .map(
        (v, i) =>
          '<option value="' +
          (i + 1) +
          '"' +
          (i + 1 === s ? " selected" : "") +
          ">" +
          (i + 1) +
          ". " +
          E(v.title) +
          "</option>",
      )
      .join("") +
    "</select></span></div>";
  const sidebar =
    '<aside class="sidebox"><h2>Your day</h2><nav class="steps" aria-label="Day stops">' +
    steps
      .map(
        (v, i) =>
          '<a class="step" href="' +
          dayLink(n, i + 1) +
          '"' +
          (i + 1 === s ? ' aria-current="step"' : "") +
          '><span class="circle">' +
          (i + 1) +
          "</span><span><small>" +
          E(v.time) + (v.booking ? " · Booked" : "") +
          "</small><strong>" +
          E(v.title) +
          "</strong></span></a>",
      )
      .join("") +
    "</nav></aside>";
  const visitList =
    stop.visits.length &&
    !(stop.visits.length === 1 && stop.visits[0] === origin.pin)
      ? '<div class="visitlist">' +
        stop.visits
          .map((id) => {
            const p = pins[id];
            return (
              '<div class="visitrow">' +
              internal(
                (p.kind === "Shopping" ? "Shop · " : "Visit · ") + p.name,
                pinLink(id, context),
                "vbtn",
              ) +
              "<p>" +
              E(p.why) +
              "</p></div>"
            );
          })
          .join("") +
        "</div>"
      : "";
  const winner = stop.foodOptions.find((hit) => hit.id === stop.mealPick);
  const headline = winner
    ? '<div id="food">' + foodItem(winner, true, stop) + "</div>"
    : "<h2>" +
      E(stop.title) +
      '</h2><p class="action">' +
      E(stop.action) +
      "</p>";
  const noteLink = stop.sourceUrl
    ? external(stop.sourceLabel || "Store details", stop.sourceUrl)
    : "";
  const links =
    (winner ? "" : external("Directions · " + origin.name, origin.go)) +
    noteLink +
    (winner || stop.bookedMeal ? "" : mealShortcut(steps, s - 1));
  const placeNote = stop.placeNote;
  const extraPlace = placeNote ? pins[placeNote.id] : null;
  const stopCard =
    '<article class="sheet" id="step"><p class="eyebrow">Stop ' +
    s +
    " of " +
    steps.length +
    " · " +
    E(stop.time) +
    (stop.optional && !/optional/i.test(stop.time) ? " · Optional" : "") +
    "</p>" +
    headline +
    (stop.booking ? '<p class="move"><b>Booked</b> ' + E(stop.booking) + "</p>" : "") +
    (stop.move
      ? '<p class="move"><b>Getting here</b> ' + E(stop.move) + "</p>"
      : "") +
    (links ? '<div class="jump">' + links + "</div>" : "") +
    visitList +
    stop.foodOptions.filter((hit) => hit.planned).map((hit) => foodItem(hit, false, stop)).join("") +
    (extraPlace
      ? '<div class="visitrow"><p class="eyebrow">' + E(placeNote.label) +
        '</p><h3>' + E(extraPlace.name) + '</h3><p>' + E(placeNote.text) + '</p>' +
        external("Directions", extraPlace.go, "vbtn") + '</div>'
      : "") +
    "</article>";
  const jumpDay =
    '<label class="jumpday"><span>Change day</span><select aria-label="Change day" id="jumpday">' +
    Object.entries(days)
      .map(
        ([key, val]) =>
          '<option value="' +
          key +
          '"' +
          (Number(key) === n ? " selected" : "") +
          ">Dec " +
          key +
          " · " +
          E(val.headline) +
          "</option>",
      )
      .join("") +
    "</select></label>";
  const dockNext =
    s < steps.length
      ? internal("Next stop", dayLink(n, s + 1), "btn primary")
      : n < 24
        ? internal("Next day", dayLink(n + 1), "btn primary")
        : internal("Trip days", "#days", "btn primary");
  const dock =
    '<nav class="dock" aria-label="Quick stop navigation"><label class="dockpick">Day stops<select id="dockselect" aria-label="Jump to any stop">' +
    steps
      .map(
        (v, i) =>
          '<option value="' +
          (i + 1) +
          '"' +
          (i + 1 === s ? " selected" : "") +
          ">" +
          (i + 1) +
          ". " +
          E(v.title) +
          "</option>",
      )
      .join("") +
    "</select></label>" +
    mealShortcut(steps, s - 1) +
    dockNext +
    "</nav>";
  main.innerHTML =
    '<div class="wrap"><nav class="crumb" aria-label="Day navigation">' +
    internal("All days", "#days", "") +
    "<span>/</span><span>" +
    E(day.city) +
    "</span>" +
    jumpDay +
    '</nav><header class="dayhero"><div class="copy"><p class="eyebrow">' +
    E(day.longDate) +
    "</p><h1>" +
    E(day.headline) +
    '</h1><p class="route">' +
    E(day.route) +
    '</p></div><img alt="" src="images/' +
    day.image +
    '.webp"></header><p class="start"><strong>Set out</strong> ' +
    E(day.leave) +
    '</p>' +
    (day.weather ? '<p class="start"><strong>Weather outlook · checked Dec 8</strong> ' + E(day.weather) + ' ' + external("Check live rain radar", "https://www.jma.go.jp/bosai/nowc/", "") + '</p>' : '') +
    '<div class="layout">' +
    sidebar +
    "<div>" +
    picker +
    stopCard +
    areaPanel(stop, context) +
    onward +
    (journey?.skip
      ? '<section class="sheet"><h3>' + E(journey.skip.label) + '</h3><p>' +
        E(journey.skip.text) + '</p><div class="jump">' +
        external("Walking directions", journey.skip.url, "vbtn") +
        internal("Open Stop " + journey.skip.step, dayLink(n, journey.skip.step), "vbtn") +
        "</div></section>"
      : "") +
    controls +
    extraNotes(n) +
    '<nav class="bottomnav" aria-label="Day resources">' +
    internal("Map this day", "map.html#day="+n, "utility") +
    internal("Saved places by neighborhood", "#places", "utility") +
    "</nav></div></div>" +
    dock +
    "</div>";
  document.querySelector("#dockselect").addEventListener("change", (event) => {
    location.hash = dayLink(n, event.target.value);
  });
  document.querySelector("#jumpday").addEventListener("change", (event) => {
    location.hash = dayLink(event.target.value);
  });
  document.querySelector("#stopselect").addEventListener("change", (event) => {
    location.hash = dayLink(n, event.target.value);
  });
}
function pinSchedule(p) {
  const location =
    mealPlan.locations[p.id] || window.pocketTrip.visitLocations[p.id];
  if (location) {
    const seg = days[location.day].segments[location.step - 1];
    return (
      '<section class="sheet"><p class="eyebrow">' +
      (seg.visits.includes(p.id) || seg.mealPick === p.id || seg.plannedFood?.includes(p.id)
        ? "In your itinerary" : "In this area · Optional") +
      '</p><h2>Dec ' + location.day +
      " · " +
      E(seg.title) +
      "</h2>" +
      internal(
        "Open this stop",
        dayLink(location.day, location.step),
        "btn primary",
      ) +
      "</section>"
    );
  }
  const chosen = mealPlan.branchWinner[p.id];
  if (chosen != null) {
    return (
      '<section class="sheet"><p class="eyebrow">Saved branches</p><h2>' +
      E(pins[chosen].name) +
      "</h2><p>The itinerary uses this branch in the area with fewer food choices.</p>" +
      internal("See the selected branch", pinLink(chosen), "btn primary") +
      "</section>"
    );
  }
  if (mealPlan.unsuitable.includes(p.id))
    return '<p class="minor">Kept in your collection. This venue is a bar or specializes in pork.</p>';
  if (mealPlan.uncertain.includes(p.id))
    return '<p class="minor">Opening status needs confirmation. This save is in your collection for reference.</p>';
  return '<p class="minor">This save is outside the planned stops.</p>';
}
function renderPin(id, context) {
  setTab("places");
  const p = pins[id],
    ctx = context.join("/");
  const back = Object.hasOwn(days, context[0])
    ? internal(
        "Back to Dec " + context[0] + " · stop " + context[1],
        "#day/" + ctx,
        "",
      )
    : internal("All saved places", "#places", "");
  document.title = p.name + " · Japan pocket guide";
  main.innerHTML =
    '<div class="wrap narrow"><nav class="crumb">' +
    back +
    '</nav><header class="pinhead"><p class="eyebrow">' +
    E(p.city) +
    " · " +
    E(p.area) +
    "</p><h1>" +
    E(p.name) +
    "</h1><p>" +
    E(p.try || p.why) +
    "</p>" +
    (p.fit ? '<p class="warn">' + E(p.fit) + "</p>" : "") +
    (p.caution ? '<p class="warn">' + E(p.caution) + "</p>" : "") +
    '<div class="act">' +
    external("Get directions", p.go, "btn primary") +
    internal("Original saved pin", "map.html#pin=" + p.id, "utility") +
    "</div></header>" +
    pinSchedule(p) +
    "</div>";
}
let previous = [];
function render() {
  const [view, d, s, a, ...rest] = parts();
  if (view === "day" && Object.hasOwn(days, d)) renderDay(Number(d), s, a);
  else if (view === "places") renderPlaces();
  else if (view === "pin" && Object.hasOwn(pins, d))
    renderPin(
      d,
      [s, a, ...rest].filter((v) => v !== undefined),
    );
  else renderHome();

  if (previous.length) {
    let target = main;
    if (view === "day" && previous[0] === "day" && d === previous[1])
      target = document.querySelector("#step") || main;
    if (target === main) window.scrollTo(0, 0);
    else target.scrollIntoView({ block: "start" });
    if (target !== main) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  }
  previous = [view, d, s, a];
}
document.addEventListener("click", (event) => {
  const a = event.target.closest("[data-jump]");
  if (a) {
    event.preventDefault();
    const dest = document.getElementById(a.dataset.jump);
    dest?.scrollIntoView();
    dest?.setAttribute("tabindex", "-1");
    dest?.focus({ preventScroll: true });
  }
});
window.addEventListener("hashchange", render);
render();
