import { clearSession, getSession } from "./storage.js";

const $ = (id) => document.getElementById(id);

export function createPrivacy(game, logIn, onDeleted) {
    const dialog = $("privacy-dialog");
    const button = $("privacy-delete");
    const message = $("privacy-message");
    let isSure = false;

    function show(text = "") {
        const loggedIn = Boolean(getSession());
        isSure = false;
        button.textContent = "DELETE MY DATA";
        $("privacy-guest").hidden = loggedIn;
        $("privacy-player").hidden = !loggedIn;
        message.textContent = text;
    }

    function open(text) {
        show(text);
        if (!dialog.open) dialog.showModal();
    }

    button.addEventListener("click", async () => {
        if (!isSure) {
            isSure = true;
            button.textContent = "YES, DELETE IT";
            message.textContent = "THIS CANNOT BE UNDONE. PRESS AGAIN TO DELETE.";
            return;
        }

        button.disabled = true;
        message.textContent = ">> DELETING";

        try {
            await game.deleteData();
            clearSession();
            show("YOUR DATA HAS BEEN DELETED.");
            onDeleted();
        } catch (error) {
            console.error(error);
            if (error.status === 401) {
                clearSession();
                show("YOUR LOGIN EXPIRED. NOTHING WAS DELETED. LOG IN AGAIN.");
            } else {
                show("COULD NOT DELETE IT. TRY AGAIN.");
            }
        } finally {
            button.disabled = false;
        }
    });

    $("privacy-login-button").addEventListener("click", () => logIn("privacy"));
    $("privacy-close").addEventListener("click", () => dialog.close());
    $("privacy-button").addEventListener("click", () => open());

    return { open };
}
