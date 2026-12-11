const GUARD_BLOCK = 3;
const LAST_WATCH_START = "2026-12-11";
const DAY_MS = 86400000;
const RECRUITS = [
  { name: "Etta Flint", portrait: "etta" },
  { name: "Jory Flint", portrait: "jory" },
  { name: "Gale Flint", portrait: "gale" },
];
const OPPONENTS = [
  { name: "Kestrel Ashen", portrait: "kestrel" },
  { name: "Cora Bright", portrait: "cora" },
  { name: "Aster Flint", portrait: "aster" },
];

function newBattle(party, opponents) {
  return { round: 1, party, opponents, verdict: "", recap: [] };
}

function closestLiving(teammates, lane) {
  let target;
  let distance = Infinity;
  teammates.forEach((unit, index) => {
    const gap = Math.abs(index - lane);
    if (unit.hp > 0 && gap < distance) {
      target = unit;
      distance = gap;
    }
  });
  return target;
}

function slash(attacker, defenders, lane, recap) {
  const target = closestLiving(defenders, lane);
  if (!target) return;

  const absorbed = Math.min(attacker.attack, target.block);
  const damage = Math.min(attacker.attack - absorbed, target.hp);
  target.hp -= damage;
  target.block -= absorbed;

  const blockText = absorbed ? " " + target.name + " blocked " + absorbed + "." : "";
  const fallText = target.hp ? "" : " " + target.name + " fell.";
  recap.push(attacker.name + " hit " + target.name + " for " + damage + "." + blockText + fallText);
}

function advance(battle, guardLane) {
  const party = battle.party.map((unit, lane) => ({ ...unit, block: lane === guardLane ? GUARD_BLOCK : 0 }));
  const opponents = battle.opponents.map((unit) => ({ ...unit, block: 0 }));
  const recap = [party[guardLane].name + " raised Guard (" + GUARD_BLOCK + " Block)."];
  party.forEach((unit, lane) => {
    if (lane !== guardLane) slash(unit, opponents, lane, recap);
  });
  opponents.forEach((unit, lane) => {
    if (unit.hp > 0) slash(unit, party, lane, recap);
  });

  let verdict = "";
  if (party.some((unit) => unit.hp === 0)) verdict = "loss";
  else if (opponents.every((unit) => unit.hp === 0)) verdict = "win";
  else if (battle.round === 2) verdict = "loss";
  const round = verdict ? battle.round : battle.round + 1;
  return { party, opponents, verdict, recap, round };
}

function solve(board) {
  const wins = [];
  for (const first of [0, 1, 2]) {
    const secondRound = advance(board, first);
    if (secondRound.verdict === "win") return [];
    if (secondRound.verdict) continue;
    for (const second of [0, 1, 2]) {
      if (advance(secondRound, second).verdict === "win") wins.push([first, second]);
    }
  }
  return wins;
}

function createBoard(day) {
  const dayNumber = Date.parse(day + "T00:00:00Z") / DAY_MS;
  let seed = Math.imul(dayNumber ^ 0x76a57ca7, 1597334677) >>> 0;
  function draw(min, max) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return min + Math.floor((seed / 4294967296) * (max - min + 1));
  }

  for (let attempt = 0; attempt < 64; attempt += 1) {
    const party = RECRUITS.map((unit, lane) => {
      // The left recruit’s starting health alternates parity on consecutive UTC days.
      const hp = lane === 0 ? 2 * draw(1, 3) + dayNumber % 2 : draw(2, 7);
      return { ...unit, hp, maxHp: hp, attack: draw(3, 6) };
    });
    const opponents = OPPONENTS.map((unit) => {
      const hp = draw(2, 8);
      return { ...unit, hp, maxHp: hp, attack: draw(2, 7) };
    });
    const board = newBattle(party, opponents);
    const wins = solve(board);
    if (wins.length === 1 && wins[0][0] !== wins[0][1]) return board;
  }

  // These two layouts each have a single winning pair of Guard orders.
  const startingStats = dayNumber % 2 ? [[7, 5], [7, 4], [7, 3], [2, 4], [5, 4], [7, 2]] :
    [[6, 3], [3, 4], [4, 4], [2, 4], [2, 4], [8, 4]];
  function fromStats(stats) {
    const units = [...RECRUITS, ...OPPONENTS].map((unit, index) => {
      const [hp, attack] = stats[index];
      return { ...unit, hp, maxHp: hp, attack };
    });
    return newBattle(units.slice(0, 3), units.slice(3));
  }

  for (let attempt = 0; attempt < 100; attempt += 1) {
    const variation = startingStats.map(([hp, attack], index) => [
      Math.max(1, hp + draw(-1, 1) * (index === 0 ? 2 : 1)),
      Math.max(1, attack + draw(-1, 1)),
    ]);
    const board = fromStats(variation);
    const wins = solve(board);
    if (wins.length === 1 && wins[0][0] !== wins[0][1]) return board;
  }
  return fromStats(startingStats);
}

function chooseDay(now, raw) {
  const today = now.toISOString().slice(0, 10);
  const parsed = new Date(raw + "T00:00:00Z");
  const valid = Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === raw;
  return valid && raw >= LAST_WATCH_START && raw <= today ? raw : today;
}

async function renderChallengeCard({ dateText, result, patreon, portraits }) {
  const sprite = new Image();
  sprite.src = "media/combat-three-lanes.png";
  await sprite.decode();

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1080;
  const drawing = canvas.getContext("2d");
  const backdrop = drawing.createLinearGradient(0, 0, 1080, 1080);
  backdrop.addColorStop(0, "#34483a");
  backdrop.addColorStop(1, "#10201c");
  drawing.fillStyle = backdrop;
  drawing.fillRect(0, 0, 1080, 1080);
  drawing.strokeStyle = "#b49357";
  drawing.lineWidth = 2;
  drawing.strokeRect(31, 31, 1018, 1018);

  drawing.textAlign = "center";
  const caption = (text, y, font, color = "#f8e9ca") => {
    drawing.font = font;
    drawing.fillStyle = color;
    drawing.fillText(text, 540, y, 950);
  };
  caption("A GUILD’S TALE", 97, "bold 27px Georgia", "#dfcb9f");
  caption("Hold the Line", 183, "bold 76px Georgia");
  caption("Last Watch", 263, "bold 74px Georgia", "#ffce73");
  caption(dateText + " · Daily puzzle", 322, "34px Trebuchet MS");

  portraits.forEach(({ position, widthPercent, heightPercent }, index) => {
    const spriteWidth = sprite.naturalWidth * 100 / widthPercent;
    const spriteHeight = sprite.naturalHeight * 100 / heightPercent;
    const fromX = (sprite.naturalWidth - spriteWidth) * position[0] / 100;
    const fromY = (sprite.naturalHeight - spriteHeight) * position[1] / 100;
    const toX = 69 + index * 322;
    const inset = spriteWidth * 0.055;
    drawing.drawImage(sprite, fromX + inset, fromY, spriteWidth - 2 * inset, spriteHeight, toX, 376, 298, 215);
    drawing.strokeRect(toX, 376, 298, 215);
  });

  caption(result, 692, "bold 45px Georgia", "#ffce73");
  caption("One Guard per round. Two recruits Slash.", 762, "38px Trebuchet MS");
  caption("Can you bring all three home?", 823, "38px Trebuchet MS");
  drawing.beginPath();
  drawing.moveTo(123, 883);
  drawing.lineTo(957, 883);
  drawing.stroke();
  caption("Free devlogs from Massassa Studio", 941, "30px Trebuchet MS");
  caption(patreon.replace(/^https:\/\/(www\.)?/, ""), 994, "bold 42px Trebuchet MS", "#ffce73");
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

function startPage() {
  const el = (id) => document.getElementById(id);
  const today = new Date();
  const day = chooseDay(today, new URL(location.href).searchParams.get("day") || "");
  const canonical = new URL(document.querySelector('link[rel="canonical"]').href);
  const shareUrl = new URL(canonical.href);
  shareUrl.searchParams.set("day", day);
  const patreon = el("patreon-link").href;
  const dateText = new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" })
    .format(new Date(day + "T00:00:00Z"));
  const laneNames = ["Left lane", "Middle lane", "Right lane"];
  const board = createBoard(day);
  let battle = board;
  let guardLane = null;
  let attempts = 0;

  el("puzzle-date").dateTime = day;
  el("puzzle-date").textContent = dateText;
  el("today-link").href = canonical.href;
  el("today-link").hidden = day === today.toISOString().slice(0, 10);
  const footer = el("patreon-actions").parentElement;
  const copyPatreon = el("copy-patreon");
  const patreonTools = el("patreon-tools");
  const patreonFeedback = el("patreon-feedback");
  const patreonUrl = el("patreon-url");
  if (copyPatreon) copyPatreon.hidden = window.self === window.top;
  const patreonHeader = el("patreon-header");
  if (patreonHeader && window.self !== window.top) {
    patreonHeader.href = "#patreon-actions";
    patreonHeader.removeAttribute("target");
  }

  copyPatreon?.addEventListener("click", async () => {
    patreonTools.hidden = false;
    patreonUrl.hidden = true;
    patreonFeedback.textContent = "";
    try {
      await navigator.clipboard.writeText(patreon);
      patreonFeedback.textContent = "Patreon link copied.";
    } catch {
      patreonUrl.value = patreon;
      patreonUrl.hidden = false;
      patreonFeedback.textContent = "Copy the link and open it in a new tab.";
      patreonUrl.focus();
      patreonUrl.select();
    }
  });

  function unitCard(unit, side) {
    const condition = unit.hp ? unit.hp + "/" + unit.maxHp + " HP" : "Fallen";
    return '<div class="unit ' + side + ' ' + unit.portrait + (unit.hp ? "" : " down") + '">' +
      '<div class="portrait" aria-hidden="true"></div><div class="readout"><p class="name">' + unit.name +
      '</p><p class="stats"><span>' + condition + '</span><span>' + unit.attack + ' ATK</span></p></div></div>';
  }

  function updateChoice() {
    const labels = [...el("lanes").querySelectorAll(".lane-choice")];
    labels.forEach((label, lane) => {
      const checked = guardLane === lane;
      label.querySelector("input").checked = checked;
      const note = label.querySelector(".order-note");
      note.textContent = checked ? "Block +" + GUARD_BLOCK : "Slash " + battle.party[lane].attack;
    });
    el("resolve").disabled = guardLane === null || Boolean(battle.verdict);
    el("restart").disabled = guardLane === null && battle.recap.length === 0;
  }

  function render() {
    el("round").textContent = "Round " + battle.round + " of 2";
    el("lanes").innerHTML = battle.party.map((unit, lane) =>
      '<section class="lane"><h3>' + laneNames[lane] + '</h3>' + unitCard(battle.opponents[lane], "enemy") +
      unitCard(unit, "ally") + '<label class="order lane-choice"><input type="radio" name="choose-guard" value="' + lane +
      '" aria-label="Guard with ' + unit.name + '"' + (battle.verdict ? " disabled" : "") +
      '><span>Guard here<small class="order-note"></small></span></label></section>').join("");

    const fallen = battle.party.find((unit) => unit.hp === 0);
    el("result").dataset.kind = battle.verdict;
    el("result").textContent = battle.verdict === "win" ? "Line held. All three recruits survived." :
      fallen ? fallen.name + " fell. Try a different Guard." :
      battle.verdict === "loss" ? "Enemies are still standing after two rounds. Try again." :
      "Choose one recruit to Guard. The other two Slash.";
    el("events").replaceChildren(...battle.recap.map((line) => {
      const event = document.createElement("li");
      event.textContent = line;
      return event;
    }));
    el("battle-log").hidden = battle.recap.length === 0;
    el("battle-log").open = battle.recap.length > 0 && !battle.verdict;
    const destination = battle.verdict ? el("result-links") : footer;
    if (el("patreon-actions").parentElement !== destination) destination.prepend(el("patreon-actions"));
    el("studio-supporter").hidden = !battle.verdict;
    el("share-game").textContent = battle.verdict === "win" ? "Share your win" : "Share puzzle";
    updateChoice();
  }

  el("lanes").addEventListener("change", (event) => {
    if (event.target.name !== "choose-guard" || battle.verdict) return;
    guardLane = Number(event.target.value);
    updateChoice();
  });

  el("resolve").addEventListener("click", () => {
    if (el("resolve").disabled) return;
    battle = advance(battle, guardLane);
    if (battle.verdict) attempts += 1;
    else guardLane = null;
    render();
    (battle.verdict ? el("restart") : el("lanes").querySelector("input")).focus();
  });

  el("restart").addEventListener("click", () => {
    battle = board;
    guardLane = null;
    el("share-feedback").textContent = "";
    el("share-text").hidden = true;
    if (patreonTools) patreonTools.hidden = true;
    render();
    el("lanes").querySelector("input").focus();
  });

  el("share-game").addEventListener("click", async () => {
    const result = battle.verdict === "win" ?
      "Solved in " + attempts + (attempts === 1 ? " attempt." : " attempts.") + " All three recruits made it." :
      "One Guard per round. Can you keep all three recruits alive?";
    const text = "Hold the Line: Last Watch · " + dateText + "\n" + result +
      "\n\nFree A Guild’s Tale devlogs: " + patreon;
    el("share-text").hidden = true;
    el("share-feedback").textContent = "";
    if (navigator.share) {
      try {
        await navigator.share({ title: "Hold the Line: Last Watch", text, url: shareUrl.href });
        return;
      } catch (error) {
        if (error.name === "AbortError") return;
      }
    }
    const copy = text + "\nPlay the free puzzle: " + shareUrl.href;
    try {
      await navigator.clipboard.writeText(copy);
      el("share-feedback").textContent = "Share text copied.";
    } catch {
      el("share-text").value = copy;
      el("share-text").hidden = false;
      el("share-feedback").textContent = "Copy the text to share your puzzle and the devlogs.";
      el("share-text").focus();
      el("share-text").select();
    }
  });

  el("save-card").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    const result = battle.verdict === "win" ?
      "Solved in " + attempts + (attempts === 1 ? " attempt" : " attempts") : "Two rounds to win";
    const portraits = [...el("lanes").querySelectorAll(".ally .portrait")].map((portrait) => {
      const style = getComputedStyle(portrait);
      const [widthPercent, heightPercent] = style.backgroundSize.split(" ").map(parseFloat);
      return { position: style.backgroundPosition.split(" ").map(parseFloat), widthPercent, heightPercent };
    });
    button.disabled = true;
    try {
      const card = await renderChallengeCard({ dateText, result, patreon, portraits });
      if (!card) throw Error("Image encoding failed");
      const url = URL.createObjectURL(card);
      const download = document.createElement("a");
      download.href = url;
      download.download = "last-watch-" + day + ".png";
      document.body.append(download);
      download.click();
      download.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      el("share-feedback").textContent = "Image ready. Choose “" + el("share-game").textContent + "” to send the playable link.";
    } catch {
      el("share-feedback").textContent = "Could not save the image. You can still share the playable link.";
    } finally {
      button.disabled = false;
    }
  });

  render();
}

if (typeof document !== "undefined") startPage();
if (typeof module !== "undefined") module.exports = { advance, createBoard, chooseDay, solve };
