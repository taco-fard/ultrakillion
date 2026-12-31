import { API_URL, LAYERS, SECONDS_PER_QUESTION, isLocal } from "./config.js";
import { getAvatar } from "./avatar.js";
import { createFeedback } from "./feedback.js";
import { Game } from "./game.js";
import { createPrivacy } from "./privacy.js";
import { createShop } from "./shop.js";
import { createShare } from "./share.js";
import { clearProgress, clearSession, createNonce, readLogin } from "./storage.js";

if (isLocal && new URLSearchParams(location.search).has("reset")) {
    clearProgress();
    history.replaceState(null, "", location.pathname);
}

const login = readLogin();
let joinOnResults = false;

const game = new Game();

const $ = (id) => document.getElementById(id);

const screens = [$("menu-screen"), $("game-screen"), $("results-screen")];

const playButton = $("play-button");
const menuMessage = $("menu-message");

const questionElement = $("question");
const infoElement = $("additional-info");
const progressElement = $("progress");
const answerForm = $("answer-form");
const answerInput = $("answer-input");
const submitButton = $("submit-button");
const feedbackElement = $("feedback");

const resultPanel = $("result-panel");
const resultImage = $("result-image");
const nextButton = $("next-button");

const choiceDialog = $("choice-dialog");
const choiceOptions = $("choice-options");

const timerElement = $("timer");
const timerFill = $("timer-fill");
const timerText = $("timer-text");

let timerId = null;

let scene = null;
import("./scene.js").then(({ createScene }) => {
    scene = createScene($("scene"), (index, name) => {
        $("layer").textContent = `LAYER ${index}: ${name}`;
    });
    scene.jumpTo(getDepth());
    scene.setAvatar(getAvatar());
}).catch((error) => {
    console.warn("3D background unavailable", error);
    $("scene").hidden = true;
});

function getLayer() {
    return Math.floor(getDepth() * (LAYERS.length - 1));
}

function getFinalRank() {
    return gradeFrom(getDepth(), { P: 1, S: 0.8, A: 0.6, B: 0.4, C: 0.2 });
}

function getDepth() {
    return game.maxScore ? game.score / game.maxScore : 0;
}

const ranks = await fetch("configs/ranks.json", { cache: "no-cache" }).then((response) => response.json());

function showScreen(screen) {
    for (const other of screens) {
        other.classList.toggle("active", other === screen);
    }
    document.body.classList.toggle("playing", screen !== screens[0]);
    document.body.classList.toggle("finished", screen === $("results-screen"));
    scrollTo(0, 0);
}

function setBusy(busy) {
    answerInput.disabled = busy;
    submitButton.disabled = busy;
}

function updateTimer() {
    const secondsLeft = Math.max(0, (game.deadline - Date.now()) / 1000);

    timerFill.style.transform = `scaleX(${secondsLeft / SECONDS_PER_QUESTION})`;
    timerText.textContent = secondsLeft.toFixed(1);
    timerElement.classList.toggle("low", secondsLeft <= 10);

    if (secondsLeft === 0) {
        stopTimer();
        choiceDialog.close();
        game.failQuestion();
        showResultPanel(game.results.at(-1), "OUT OF TIME");
    }
}

function runTimer(deadline) {
    stopTimer();
    game.setDeadline(deadline);
    timerId = setInterval(updateTimer, 50);
    updateTimer();
}

function stopTimer() {
    clearInterval(timerId);
    timerId = null;
}

function showRank(element, rank) {
    element.textContent = rank ? ranks[rank].Name : "FAILED";
    element.dataset.rank = rank ?? "";
}

function showQuestion() {
    const question = game.getCurrentQuestion();

    if (!question) {
        showResults();
        return;
    }

    questionElement.textContent = question.question.replaceAll("__", "");
    infoElement.textContent = question.additionalInfo ?? "";
    $("answer-count").textContent = describeCount(question);
    progressElement.textContent =
        `QUESTION ${game.currentQuestion + 1} / ${game.questions.length}`;

    answerInput.value = "";
    feedbackElement.textContent = "";
    resultPanel.hidden = true;
    answerForm.hidden = false;

    setBusy(false);
    answerInput.focus();
    runTimer(game.deadline ?? Date.now() + SECONDS_PER_QUESTION * 1000);
}

function showResultPanel({ name, image, rank, points, picks }, failReason = "OUT OF GUESSES") {
    if (rank) {
        scene?.fallTo(getDepth());
    } else {
        scene?.hurt();
    }

    showRank($("result-rank"), rank);
    $("result-name").textContent = name ?? failReason;
    $("result-points").textContent = `+${points}`;
    $("result-picks").textContent = describePicks(picks);

    resultImage.hidden = true;
    if (image) {
        resultImage.src = `assets/images/${image}`;
    } else {
        resultImage.removeAttribute("src");
    }

    const isLast = game.currentQuestion + 1 === game.questions.length;
    nextButton.textContent = isLast ? "RESULTS" : "NEXT";

    feedbackElement.textContent = "";
    answerForm.hidden = true;
    resultPanel.hidden = false;
    nextButton.focus();
}

function describeCount({ answerCount }) {
    if (!answerCount) return "";
    return answerCount === 1 ? "1 POSSIBLE ANSWER" : `${answerCount} POSSIBLE ANSWERS`;
}

function describePicks(picks) {
    if (!picks?.total) return "";
    if (picks.total === 1) return "FIRST CORRECT ANSWER TO THIS QUESTION";
    if (picks.same === 1) return "NOBODY ELSE HAS SAID THIS";
    return `${Math.max(1, Math.round(picks.same / picks.total * 100))}% OF CORRECT ANSWERS WERE THIS`;
}

function showStreak(streak, hasJoined) {
    const element = $("streak");
    element.hidden = !streak;
    if (!streak) return;

    const { days, next } = streak;
    const left = next.days - days;
    $("streak-days").textContent = days ? `${days} DAY STREAK` : "NO STREAK YET";
    $("streak-next").textContent = days && !hasJoined
        ? "ADD TODAY'S SCORE TO KEEP IT."
        : `${left} MORE ${left === 1 ? "DAY" : "DAYS"} FOR +${next.bonus} P`;
}

function gradeFrom(value, limits) {
    return Object.keys(limits).find((rank) => value >= limits[rank]) ?? "D";
}

function showGrade(element, rank) {
    element.textContent = rank;
    element.dataset.rank = rank;
}

function createElement(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text;
    return element;
}

function showResults() {
    const total = game.questions.length;
    const seconds = Math.round(game.secondsUsed);
    const secondsLeft = SECONDS_PER_QUESTION - game.secondsUsed / total;

    $("final-time").textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    $("final-answers").textContent = `${game.answered} / ${total}`;
    $("final-score").textContent = `${game.score} / ${game.maxScore}`;
    $("deepest-layer").textContent = LAYERS[getLayer()].name;

    showGrade($("time-rank"), gradeFrom(secondsLeft / SECONDS_PER_QUESTION, { S: 0.8, A: 0.65, B: 0.5, C: 0.3 }));
    showGrade($("answers-rank"), gradeFrom(game.answered / total, { S: 1, A: 0.8, B: 0.6, C: 0.4 }));
    showGrade($("final-rank"), getFinalRank());

    $("results-list").replaceChildren(...game.results.map((result) => {
        const row = document.createElement("li");
        const rank = createElement("div", "rank", "");
        showRank(rank, result.rank);

        row.append(
            createElement("div", "results-question", result.question.replaceAll("__", "")),
            createElement("div", "results-answer", result.name ?? "NO ANSWER"),
            rank,
            createElement("div", "results-points", `+${result.points}`),
            createElement("div", "results-count", [describeCount(result), describePicks(result.picks)].filter(Boolean).join(". "))
        );
        return row;
    }));

    showScreen($("results-screen"));
    leaderboardReady = updateLeaderboard(joinOnResults);
    joinOnResults = false;
}

let user = null;
let streak = null;
let leaderboardReady = null;

async function updateLeaderboard(join = false) {
    const message = $("leaderboard-message");
    message.textContent = ">> LOADING";
    $("join-button").disabled = true;

    try {
        const board = await game.getLeaderboard(join);
        user = board.user;
        streak = board.streak;

        $("leaderboard").replaceChildren(...board.leaderboard.map((row) => {
            const item = document.createElement("li");
            item.classList.toggle("you", row.you);
            item.append(
                createElement("span", "", `${row.place}.`),
                createElement("span", "leaderboard-name", row.name),
                createElement("span", "", row.score)
            );
            return item;
        }));

        const hasJoined = board.leaderboard.some((row) => row.you);
        const bonus = streak?.bonus ? `, +${streak.bonus} P STREAK BONUS` : "";
        showStreak(streak, hasJoined);
        $("earned").textContent = hasJoined ? `+${game.score} P EARNED${bonus}` : `ADD YOUR SCORE TO EARN ${game.score} P`;
        $("join").hidden = false;
        $("join-button").hidden = hasJoined;
        $("join-terms").hidden = hasJoined || Boolean(user);
        $("join-label").textContent = user ? `ADD SCORE AS ${user}` : "LOG IN WITH DISCORD TO ADD YOUR SCORE";
        $("logout-button").hidden = !user;
        message.textContent = board.leaderboard.length ? "" : "NO SCORES YET. BE THE FIRST.";
    } catch (error) {
        console.error(error);
        if (error.status === 401) {
            clearSession();
            await updateLeaderboard();
            message.textContent = "YOUR LOGIN EXPIRED. LOG IN AGAIN.";
            return;
        }
        message.textContent = join ? "COULD NOT ADD YOUR SCORE. TRY AGAIN." : "COULD NOT LOAD THE LEADERBOARD.";
    } finally {
        $("join-button").disabled = false;
    }
}

function logIn(purpose) {
    const query = new URLSearchParams({ return: location.origin + location.pathname, nonce: createNonce(purpose) });
    location.href = `${API_URL}/auth/discord?${query}`;
}

function askWhichOne(options) {
    choiceOptions.replaceChildren(...options.map((option) => {
        const button = document.createElement("button");
        button.className = "menu-button";
        button.textContent = option.name;

        if (option.image) {
            const image = document.createElement("img");
            image.className = "choice-image";
            image.alt = "";
            image.src = `assets/images/${option.image}`;

            image.addEventListener("error", () => image.remove());
            button.prepend(image);
        }

        button.addEventListener("click", () => {
            choiceDialog.close();
            submit(option.id);
        });
        return button;
    }));

    choiceDialog.showModal();

    import("./previews.js").then(({ showPreview, clearPreviews }) => {
        clearPreviews();
        choiceDialog.addEventListener("close", clearPreviews, { once: true });
        options.forEach((option, i) => showPreview(option.id, choiceOptions.children[i]));
    }).catch((error) => console.warn("3D previews unavailable", error));
}

async function submit(answer) {
    const timeLeft = game.deadline - Date.now();
    stopTimer();
    setBusy(true);
    feedbackElement.textContent = ">> CHECKING";

    let result;
    try {
        result = await game.submitAnswer(answer);
    } catch (error) {
        console.error(error);
        feedbackElement.textContent = "CONNECTION LOST. TRY AGAIN.";
        setBusy(false);
        runTimer(Date.now() + timeLeft);
        return;
    }

    if (result.status === "ambiguous") {
        feedbackElement.textContent = "";
        setBusy(false);
        askWhichOne(result.options);
        runTimer(Date.now() + timeLeft);
        return;
    }

    if (result.status === "wrong") {
        feedbackElement.textContent = "INCORRECT. TRY AGAIN.";
        setBusy(false);
        answerInput.select();
        runTimer(Date.now() + timeLeft);
        return;
    }

    showResultPanel(game.results.at(-1));
}

async function play() {
    playButton.disabled = true;
    menuMessage.textContent = ">> FETCHING QUESTIONS";

    try {
        await game.load();
    } catch (error) {
        console.error(error);
        menuMessage.textContent = "COULD NOT REACH THE SERVER.";
        return;
    } finally {
        playButton.disabled = false;
    }

    if (game.questions.length === 0) {
        menuMessage.textContent = "NO QUESTIONS TODAY. COME BACK TOMORROW.";
        return;
    }

    menuMessage.textContent = "";
    scene?.jumpTo(getDepth());
    showScreen($("game-screen"));
    showQuestion();
}

playButton.addEventListener("click", play);

answerForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const answer = answerInput.value.trim();

    if (!answer) {
        feedbackElement.textContent = "ENTER AN ANSWER.";
        return;
    }

    submit(answer);
});

nextButton.addEventListener("click", () => {
    game.nextQuestion();
    showQuestion();
});

resultImage.addEventListener("load", () => {
    resultImage.hidden = false;
});

$("join-button").addEventListener("click", () => {
    if (user) {
        updateLeaderboard(true);
    } else {
        logIn("score");
    }
});

$("logout-button").addEventListener("click", async () => {
    await game.logOut().catch((error) => console.warn("Could not end the session on the server", error));
    clearSession();
    updateLeaderboard();
});

const shop = createShop(game, logIn, () => scene?.setAvatar(getAvatar()));

$("credits-button").addEventListener("click", () => $("credits-dialog").showModal());

$("choice-cancel").addEventListener("click", () => choiceDialog.close());

const feedback = createFeedback(game, logIn);

const privacy = createPrivacy(game, logIn, () => {
    user = null;
    if ($("results-screen").classList.contains("active")) updateLeaderboard();
});

createShare(async () => {
    await leaderboardReady;
    return {
        date: game.date,
        name: user,
        streak: user ? streak?.days ?? 0 : 0,
        layer: getLayer(),
        rank: getFinalRank(),
        score: game.score,
        maxScore: game.maxScore
    };
}, shop);

const loginProblem = { cancelled: "LOGIN CANCELLED.", failed: "DISCORD LOGIN FAILED. TRY AGAIN." }[login?.result] ?? "";

if (login?.purpose === "feedback") {
    feedback.open(loginProblem);
} else if (login?.purpose === "shop") {
    shop.open({ text: loginProblem });
} else if (login?.purpose === "privacy") {
    privacy.open(loginProblem);
} else if (login) {
    joinOnResults = login.result === "ok";
    await play();
    await leaderboardReady;
    if (loginProblem) $("leaderboard-message").textContent = loginProblem;
}
