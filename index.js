// DIFFICULTY CONFIG 
const DIFFICULTY = {
  easy:   { pairs: 3,  time: 60  },
  medium: { pairs: 6,  time: 90  },
  hard:   { pairs: 10, time: 120 }
};

// GAME STATE
let firstCard     = undefined;
let secondCard    = undefined;
let matchedPairs  = 0;
let totalPairs    = 0;
let clicks        = 0;
let timerInterval = null;
let timeLeft      = 0;
let maxTime       = 0;
let gameActive    = false;
let isChecking    = false;
let selectedDiff  = 'easy';
let powerupCount  = 1;

// DOCUMENT READY
$(document).ready(function () {

  // Theme toggle
  $("#themeToggle").on("click", function () {
    $("body").toggleClass("dark-theme");
    $(".theme-icon-light").toggleClass("hidden");
    $(".theme-icon-dark").toggleClass("hidden");
  });

  // Difficulty selection
  $(".diff-btn").on("click", function () {
    $(".diff-btn").removeClass("active");
    $(this).addClass("active");
    selectedDiff = $(this).data("diff");
  });

  // Buttons
  $("#startBtn").on("click", startGame);
  $("#resetBtn").on("click", resetGame);
  $("#overlayBtn").on("click", function () {
    $("#overlay").addClass("hidden");
    startGame();
  });

  // Power-up: reveal all unmatched cards for 3 seconds
  $("#powerupBtn").on("click", function () {
    if (!gameActive || powerupCount <= 0) return;

    powerupCount--;
    $("#powerupCount").text(powerupCount);
    if (powerupCount <= 0) $("#powerupBtn").prop("disabled", true);

    $(".card:not(.matched)").addClass("flip");

    setTimeout(function () {
      $(".card:not(.matched)").removeClass("flip");
      firstCard  = undefined;
      secondCard = undefined;
      isChecking = false;
    }, 3000);
  });
});

// FETCH RANDOM POKEMON
async function fetchRandomPokemon(count) {
  const listRes  = await fetch("https://pokeapi.co/api/v2/pokemon?limit=1025");
  const listData = await listRes.json();

  const shuffled = listData.results.sort(() => Math.random() - 0.5);
  const selected = shuffled.slice(0, count);

  const details = await Promise.all(
    selected.map(p => fetch(p.url).then(r => r.json()))
  );

  return details.map(p => ({
    id:    p.id,
    name:  p.name,
    image: p.sprites.other["official-artwork"].front_default
           || `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${p.id}.png`
  }));
}

// START GAME
async function startGame() {
  resetState();

  const config = DIFFICULTY[selectedDiff];
  totalPairs   = config.pairs;
  timeLeft     = config.time;
  maxTime      = config.time;

  powerupCount = 1;
  $("#powerupCount").text(powerupCount);
  $("#powerupBtn").prop("disabled", false);

  updateStatus();

  $("#emptyState").addClass("hidden");
  $("#spinner").removeClass("hidden");
  $("#game_grid").empty();

  try {
    const pokemon = await fetchRandomPokemon(totalPairs);
    $("#spinner").addClass("hidden");

    // Create pairs and shuffle
    const cardData = [...pokemon, ...pokemon].sort(() => Math.random() - 0.5);

    cardData.forEach(function (p) {
      const card = $(`
        <div class="card">
          <div class="front_face">
            <img src="${p.image}" alt="${p.name}" loading="lazy"/>
            <span class="card-name">${p.name}</span>
            <div class="matched-check hidden">&#10003;</div>
          </div>
          <div class="back_face">
            <img src="back.webp" alt="card back"/>
          </div>
        </div>
      `);
      card.on("click", function () { handleCardClick($(this)); });
      $("#game_grid").append(card);
    });

    gameActive = true;
    startTimer();

  } catch (err) {
    $("#spinner").addClass("hidden");
    $("#emptyState").removeClass("hidden");
    alert("Failed to load Pokemon. Please check your connection and try again.");
    console.error(err);
  }
}

// CARD CLICK
function handleCardClick(card) {
  if (!gameActive)                    return;
  if (card.hasClass("matched"))       return;
  if (card.hasClass("flip") &&
      card.find(".front_face")[0] === firstCard) return;
  if (isChecking)                     return;
  if (secondCard !== undefined)       return;

  card.addClass("flip");
  clicks++;
  updateStatus();

  if (!firstCard) {
    firstCard = card.find(".front_face")[0];
  } else {
    secondCard = card.find(".front_face")[0];
    isChecking = true;
    checkForMatch();
  }
}

// CHECK MATCH
function checkForMatch() {
  const img1 = $(firstCard).find("img")[0];
  const img2 = $(secondCard).find("img")[0];
  const isMatch = img1.src === img2.src;

  if (isMatch) {
    $(firstCard).parent().addClass("matched").off("click");
    $(secondCard).parent().addClass("matched").off("click");
    $(firstCard).find(".matched-check").removeClass("hidden");
    $(secondCard).find(".matched-check").removeClass("hidden");

    matchedPairs++;
    updateStatus();

    firstCard  = undefined;
    secondCard = undefined;
    isChecking = false;

    if (matchedPairs === totalPairs) endGame(true);

  } else {
    setTimeout(function () {
      $(firstCard).parent().removeClass("flip");
      $(secondCard).parent().removeClass("flip");
      firstCard  = undefined;
      secondCard = undefined;
      isChecking = false;
    }, 1000);
  }
}

// TIMER
function startTimer() {
  clearInterval(timerInterval);
  timerInterval = setInterval(function () {
    if (!gameActive) { clearInterval(timerInterval); return; }
    timeLeft--;
    updateStatus();

    // Danger zone: under 10 seconds
    if (timeLeft <= 10) {
      $("#timer").addClass("danger");
      $("#timerBar").addClass("danger");
    }

    if (timeLeft <= 0) {
      clearInterval(timerInterval);
      endGame(false);
    }
  }, 1000);
}

// END GAME
function endGame(won) {
  gameActive = false;
  clearInterval(timerInterval);
  $(".card:not(.matched)").off("click").css("pointer-events", "none");

  $("#oClicks").text(clicks);
  $("#oMatched").text(matchedPairs);
  $("#oTime").text(timeLeft);

  if (won) {
    $("#overlayBadge").text("YOU WIN").removeClass("lose-badge").addClass("win-badge");
    $("#overlayTitle").text("Well Done!");
    $("#overlayMsg").text("You matched all " + totalPairs + " pairs with " + clicks + " clicks!");
  } else {
    $("#overlayBadge").text("GAME OVER").removeClass("win-badge").addClass("lose-badge");
    $("#overlayTitle").text("Time's Up");
    $("#overlayMsg").text("You matched " + matchedPairs + " of " + totalPairs + " pairs. Try again!");
  }

  setTimeout(function () {
    $("#overlay").removeClass("hidden");
  }, 500);
}

// UPDATE STATUS
function updateStatus() {
  $("#clicks").text(clicks);
  $("#matched").text(matchedPairs);
  $("#total").text(totalPairs);
  $("#pairsLeft").text(totalPairs - matchedPairs);
  $("#timer").text(timeLeft);

  // Timer progress bar
  const pct = maxTime > 0 ? (timeLeft / maxTime) * 100 : 100;
  $("#timerBar").css("width", pct + "%");
}

// RESET
function resetState() {
  clearInterval(timerInterval);
  gameActive   = false;
  firstCard    = undefined;
  secondCard   = undefined;
  matchedPairs = 0;
  clicks       = 0;
  isChecking   = false;
  timeLeft     = 0;
  maxTime      = 0;
  totalPairs   = 0;
  $("#timer").removeClass("danger");
  $("#timerBar").removeClass("danger").css("width", "100%");
  updateStatus();
}

function resetGame() {
  $("#overlay").addClass("hidden");
  $("#game_grid").empty();
  $("#emptyState").removeClass("hidden");
  resetState();
}
