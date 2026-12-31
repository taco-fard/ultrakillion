import { API_URL, MAX_GUESSES, SECONDS_PER_QUESTION } from "./config.js";
import { getPlayer, getSession, loadProgress, saveProgress } from "./storage.js";

async function request(path, options) {
    if (!API_URL) {
        throw new Error("LIVE_API is not set in js/config.js");
    }

    const response = await fetch(API_URL + path, options);

    if (!response.ok) {
        throw Object.assign(new Error(`${path} failed with status ${response.status}`), { status: response.status });
    }

    return response.json();
}

export class Game {
    constructor() {
        this.date = null;
        this.questions = [];
        this.currentQuestion = 0;
        this.wrongGuesses = 0;
        this.deadline = null;
        this.results = [];
    }

    get score() {
        return this.results.reduce((total, result) => total + result.points, 0);
    }

    get maxScore() {
        return this.questions.length * 100;
    }

    get answered() {
        return this.results.filter((result) => result.rank).length;
    }

    get secondsUsed() {
        return this.results.reduce((total, result) => total + (result.seconds ?? 0), 0);
    }

    async load() {
        const { date, questions } = await request("/today");

        this.date = date;
        this.questions = questions;

        const saved = loadProgress();
        const isToday = saved?.date === date
            && saved.questionIds.join() === questions.map((question) => question.id).join();

        this.results = isToday ? saved.results : [];
        this.currentQuestion = this.results.length;
        this.wrongGuesses = isToday ? saved.wrongGuesses : 0;
        this.deadline = isToday ? saved.deadline : null;
    }

    save() {
        saveProgress({
            date: this.date,
            questionIds: this.questions.map((question) => question.id),
            results: this.results,
            wrongGuesses: this.wrongGuesses,
            deadline: this.deadline
        });
    }

    setDeadline(deadline) {
        this.deadline = deadline;
        this.save();
    }

    addResult(result) {
        this.results.push(result);
        this.wrongGuesses = 0;
        this.deadline = null;
        this.save();
    }

    getCurrentQuestion() {
        return this.questions[this.currentQuestion] ?? null;
    }

    async submitAnswer(answer) {
        const question = this.getCurrentQuestion();
        const seconds = SECONDS_PER_QUESTION - Math.max(0, this.deadline - Date.now()) / 1000;

        const response = await request("/submit", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ date: this.date, questionId: question.id, answer, playerId: getPlayer().id })
        });

        if (response.ambiguous) {
            return { status: "ambiguous", options: response.options };
        }

        if (response.correct) {
            const result = {
                question: question.question,
                answerCount: question.answerCount,
                seconds,
                name: response.matched,
                image: response.image,
                rank: response.rank,
                points: response.points,
                picks: response.picks
            };
            this.addResult(result);
            return { status: "correct", ...result };
        }

        this.wrongGuesses++;
        this.save();

        if (this.wrongGuesses < MAX_GUESSES) {
            return { status: "wrong" };
        }

        this.failQuestion();
        return { status: "failed" };
    }

    failQuestion() {
        const { question, answerCount } = this.getCurrentQuestion();
        this.addResult({ question, answerCount, seconds: SECONDS_PER_QUESTION, name: null, image: null, rank: null, points: 0 });
    }

    sendFeedback(feedback) {
        return request("/feedback", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${getSession()}` },
            body: JSON.stringify({ date: this.date, ...feedback })
        });
    }

    getLeaderboard(join = false) {
        const headers = { "Content-Type": "application/json" };
        const session = getSession();
        if (session) headers.Authorization = `Bearer ${session}`;

        return request("/leaderboard", {
            method: "POST",
            headers,
            body: JSON.stringify({ date: this.date, playerId: getPlayer().id, join })
        });
    }

    logOut() {
        return request("/auth/logout", { method: "POST", headers: { Authorization: `Bearer ${getSession()}` } });
    }

    getShop() {
        const session = getSession();
        return request("/shop", { method: "POST", headers: session ? { Authorization: `Bearer ${session}` } : {} });
    }

    buy(item) {
        return request("/shop/buy", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${getSession()}` },
            body: JSON.stringify({ item })
        });
    }

    deleteData() {
        const headers = { "Content-Type": "application/json" };
        const session = getSession();
        if (session) headers.Authorization = `Bearer ${session}`;

        return request("/account/delete", {
            method: "POST",
            headers,
            body: JSON.stringify({ playerId: getPlayer().id })
        });
    }

    nextQuestion() {
        this.currentQuestion++;
    }
}
