import { clearSession, getSession } from "./storage.js";

const $ = (id) => document.getElementById(id);

const PROBLEMS = {
    400: "CHECK THE FORM. SOMETHING IS TOO SHORT OR TOO LONG.",
    429: "THAT IS THE LIMIT FOR TODAY. THANK YOU!"
};

export function createFeedback(game, logIn) {
    const dialog = $("feedback-dialog");
    const form = $("feedback-form");
    const message = $("feedback-message");

    const isReport = () => form.elements.kind.value === "report";

    function showFields() {
        const finished = game.questions.slice(0, game.results.length);
        const canReport = finished.length > 0;
        const report = isReport();

        $("report-question").replaceChildren(...finished.map(({ id, question }) => new Option(question.replaceAll("__", ""), id)));
        $("report-fields").hidden = !report || !canReport;
        $("report-empty").hidden = !report || canReport;
        $("suggest-fields").hidden = report;
        $("feedback-send").hidden = report && !canReport;

        $("report-fields").disabled = $("report-fields").hidden;
        $("suggest-fields").disabled = $("suggest-fields").hidden;
    }

    function showLogin(text = "") {
        const loggedIn = Boolean(getSession());
        $("feedback-login").hidden = loggedIn;
        form.hidden = !loggedIn;
        message.textContent = text;
    }

    async function open(text) {
        showLogin(text);
        showFields();
        if (!dialog.open) dialog.showModal();

        if (!game.date) {
            await game.load().catch((error) => console.error(error));
            showFields();
        }
    }

    for (const radio of form.elements.kind) {
        radio.addEventListener("change", () => {
            message.textContent = "";
            showFields();
        });
    }

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        $("feedback-send").disabled = true;
        message.textContent = ">> SENDING";

        try {
            await game.sendFeedback(isReport()
                ? { kind: "report", questionId: $("report-question").value, message: $("report-text").value }
                : { kind: "suggestion", question: $("suggest-question").value, message: $("suggest-answers").value });

            for (const id of ["report-text", "suggest-question", "suggest-answers"]) $(id).value = "";
            message.textContent = "SENT. THANK YOU!";
        } catch (error) {
            console.error(error);
            if (error.status === 401) {
                clearSession();
                showLogin("YOUR LOGIN EXPIRED. LOG IN AGAIN.");
            } else {
                message.textContent = PROBLEMS[error.status] ?? "COULD NOT SEND IT. TRY AGAIN.";
            }
        } finally {
            $("feedback-send").disabled = false;
        }
    });

    $("feedback-login-button").addEventListener("click", () => logIn("feedback"));
    $("feedback-close").addEventListener("click", () => dialog.close());
    for (const button of document.querySelectorAll(".open-feedback")) {
        button.addEventListener("click", () => open());
    }

    return { open };
}
