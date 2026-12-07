/* =========================================
   OPENMAP AUTHENTICATION
   Supabase Auth
========================================= */

const supabaseClient = window.openMapSupabase;

/* =========================================
   DOM ELEMENTS
========================================= */

const authOpen = document.getElementById("auth-open");
const authModal = document.getElementById("auth-modal");
const authClose = document.getElementById("auth-close");

const authTitle = document.getElementById("auth-title");
const authDescription = document.getElementById("auth-description");
const authMessage = document.getElementById("auth-message");

const loginForm = document.getElementById("login-form");
const signupForm = document.getElementById("signup-form");
const resetForm = document.getElementById("reset-form");

const showSignup = document.getElementById("show-signup");
const showLogin = document.getElementById("show-login");
const forgotPasswordOpen = document.getElementById("forgot-password-open");
const backToLogin = document.getElementById("back-to-login");

const userProfile = document.getElementById("user-profile");
const profileOpen = document.getElementById("profile-open");
const profileMenu = document.getElementById("profile-menu");

const profileName = document.getElementById("profile-name");
const profileAvatar = document.getElementById("profile-avatar");
const profileSubtitle = document.getElementById("profile-subtitle");
const profileEmail = document.getElementById("profile-email");
const logoutButton = document.getElementById("logout-button");

const loginSubmit = document.getElementById("login-submit");
const signupSubmit = document.getElementById("signup-submit");
const resetSubmit = document.getElementById("reset-submit");

let passwordRecoveryForm = null;


/* =========================================
   CONFIGURATION
========================================= */

if (!supabaseClient) {
    throw new Error(
        "OpenMap Supabase client not initialized. Check script loading order."
    );
}

const REDIRECT_URL =
    window.location.origin + window.location.pathname;


/* =========================================
   MESSAGE HANDLER
========================================= */

function showAuthMessage(message, type = "success") {

    authMessage.textContent = message;

    authMessage.className = `auth-message ${type}`;

    authMessage.style.display = "block";
}

function clearAuthMessage() {

    authMessage.textContent = "";
    authMessage.className = "auth-message";
    authMessage.style.display = "none";
}


/* =========================================
   LOADING BUTTON
========================================= */

function setButtonLoading(button, loading, originalText) {

    button.disabled = loading;

    button.textContent = loading
        ? "Please wait..."
        : originalText;
}


/* =========================================
   MODAL CONTROLS
========================================= */

function openAuthModal() {

    authModal.classList.add("active");

    clearAuthMessage();
}

function closeAuthModal() {

    authModal.classList.remove("active");
    clearAuthMessage();
}

authOpen.addEventListener("click", openAuthModal);

authClose.addEventListener("click", closeAuthModal);

authModal.addEventListener("click", event => {

    if (event.target === authModal) {
        closeAuthModal();
    }

});

document.addEventListener("keydown", event => {

    if (event.key !== "Escape") {
        return;
    }

    const settingsModal =
        document.getElementById("account-settings-modal");

    // Close the top-most dialog first
    if (settingsModal && settingsModal.classList.contains("active")) {
        settingsModal.classList.remove("active");
        return;
    }

    closeAuthModal();

    profileMenu.hidden = true;

});


/* =========================================
   AUTHENTICATION VIEW MANAGEMENT
========================================= */

function hideAllForms() {

    loginForm.hidden = true;
    signupForm.hidden = true;
    resetForm.hidden = true;

    if (passwordRecoveryForm) {
        passwordRecoveryForm.hidden = true;
    }

    clearAuthMessage();
}

function showLoginView() {

    hideAllForms();

    loginForm.hidden = false;

    authTitle.textContent = "Welcome to OpenMap";

    authDescription.textContent =
        "Sign in to access your OpenMap account.";
}

function showSignupView() {

    hideAllForms();

    signupForm.hidden = false;

    authTitle.textContent = "Create your account";

    authDescription.textContent =
        "Join OpenMap and explore the world.";
}

function showResetView() {

    hideAllForms();

    resetForm.hidden = false;

    authTitle.textContent = "Reset your password";

    authDescription.textContent =
        "Enter your registered email to receive a password reset link.";
}


/* =========================================
   SWITCH AUTHENTICATION FORMS
========================================= */

showSignup.addEventListener("click", showSignupView);

showLogin.addEventListener("click", showLoginView);

forgotPasswordOpen.addEventListener("click", showResetView);

backToLogin.addEventListener("click", showLoginView);


/* =========================================
   PASSWORD VISIBILITY
========================================= */

document.querySelectorAll(".auth-password-toggle")
    .forEach(button => {

        button.addEventListener("click", () => {

            const input = document.getElementById(
                button.dataset.target
            );

            if (!input) return;

            const isPassword = input.type === "password";

            input.type = isPassword ? "text" : "password";

            button.textContent = isPassword ? "Hide" : "Show";

        });

    });


/* =========================================
   USER PROFILE DISPLAY
========================================= */

function getInitials(name) {

    const parts = String(name || "")
        .trim()
        .split(/[\s._-]+/)
        .filter(Boolean);

    if (parts.length === 0) {
        return "U";
    }

    const first = parts[0].charAt(0);
    const last = parts.length > 1
        ? parts[parts.length - 1].charAt(0)
        : "";

    return (first + last).toUpperCase();
}

function setProfileIdentity(fullName, email) {

    profileName.textContent = fullName;

    if (profileAvatar) {
        profileAvatar.textContent = getInitials(fullName);
    }

    if (profileSubtitle) {
        profileSubtitle.textContent = email || "Signed in";
    }

    profileOpen.setAttribute(
        "aria-label",
        `Account menu for ${fullName}`
    );
}

function updateUserInterface(session) {

    const user = session?.user;

    if (user) {

        const fullName =
            user.user_metadata?.full_name ||
            user.email?.split("@")[0] ||
            "User";

        authOpen.hidden = true;
        userProfile.hidden = false;

        setProfileIdentity(fullName, user.email);
        profileEmail.textContent = user.email || "";

    } else {

        authOpen.hidden = false;
        userProfile.hidden = true;

        profileMenu.hidden = true;

        setProfileIdentity("User", "");
        profileEmail.textContent = "";

    }
}


/* =========================================
   USER REGISTRATION
========================================= */

signupForm.addEventListener("submit", async event => {

    event.preventDefault();

    clearAuthMessage();

    const fullName =
        document.getElementById("signup-name").value.trim();

    const email =
        document.getElementById("signup-email").value.trim();

    const password =
        document.getElementById("signup-password").value;

    const confirmPassword =
        document.getElementById("signup-confirm-password").value;

    if (!fullName || !email || !password) {

        showAuthMessage(
            "Please complete all required fields.",
            "error"
        );

        return;
    }

    if (password.length < 8) {

        showAuthMessage(
            "Password must contain at least 8 characters.",
            "error"
        );

        return;
    }

    if (password !== confirmPassword) {

        showAuthMessage(
            "Passwords do not match.",
            "error"
        );

        return;
    }

    setButtonLoading(
        signupSubmit,
        true,
        "Create Account"
    );

    try {

        const { data, error } =
            await supabaseClient.auth.signUp({

                email,
                password,

                options: {
                    data: {
                        full_name: fullName
                    },

                    emailRedirectTo: REDIRECT_URL
                }

            });

        if (error) {
            throw error;
        }

        if (data.session) {

            updateUserInterface(data.session);

            closeAuthModal();

            signupForm.reset();

        } else {

            signupForm.reset();

            showAuthMessage(
                "Account created! Check your email and click the verification link before logging in.",
                "success"
            );
        }

    } catch (error) {

        console.error("Registration error:", error);

        showAuthMessage(
            error.message || "Unable to create your account.",
            "error"
        );

    } finally {

        setButtonLoading(
            signupSubmit,
            false,
            "Create Account"
        );

    }

});


/* =========================================
   USER LOGIN
========================================= */

loginForm.addEventListener("submit", async event => {

    event.preventDefault();

    clearAuthMessage();

    const email =
        document.getElementById("login-email").value.trim();

    const password =
        document.getElementById("login-password").value;

    setButtonLoading(loginSubmit, true, "Login");

    try {

        const { data, error } =
            await supabaseClient.auth.signInWithPassword({

                email,
                password

            });

        if (error) {
            throw error;
        }

        updateUserInterface(data.session);

        loginForm.reset();

        closeAuthModal();

    } catch (error) {

        console.error("Login error:", error);

        showAuthMessage(
            error.message || "Login failed. Check your credentials.",
            "error"
        );

    } finally {

        setButtonLoading(loginSubmit, false, "Login");

    }

});


/* =========================================
   FORGOT PASSWORD
========================================= */

resetForm.addEventListener("submit", async event => {

    event.preventDefault();

    clearAuthMessage();

    const email =
        document.getElementById("reset-email").value.trim();

    setButtonLoading(
        resetSubmit,
        true,
        "Send Reset Link"
    );

    try {

        const { error } =
            await supabaseClient.auth.resetPasswordForEmail(
                email,
                {
                    redirectTo: REDIRECT_URL
                }
            );

        if (error) {
            throw error;
        }

        resetForm.reset();

        showAuthMessage(
            "If an account exists for this email, a password reset link will be sent. Check your inbox.",
            "success"
        );

    } catch (error) {

        console.error("Password reset error:", error);

        showAuthMessage(
            error.message || "Unable to send reset email.",
            "error"
        );

    } finally {

        setButtonLoading(
            resetSubmit,
            false,
            "Send Reset Link"
        );

    }

});


/* =========================================
   PASSWORD UPDATE FORM
   CREATED AFTER RESET LINK IS OPENED
========================================= */

function createPasswordRecoveryForm() {

    if (passwordRecoveryForm) {
        passwordRecoveryForm.remove();
    }

    passwordRecoveryForm = document.createElement("form");

    passwordRecoveryForm.id = "password-recovery-form";

    const heading = document.createElement("h3");
    heading.textContent = "Choose a new password";

    const passwordLabel = document.createElement("label");
    passwordLabel.textContent = "New password";
    passwordLabel.htmlFor = "recovery-password";

    const passwordInput = document.createElement("input");
    passwordInput.id = "recovery-password";
    passwordInput.type = "password";
    passwordInput.minLength = 8;
    passwordInput.autocomplete = "new-password";
    passwordInput.required = true;
    passwordInput.placeholder = "Enter new password";

    const confirmLabel = document.createElement("label");
    confirmLabel.textContent = "Confirm new password";
    confirmLabel.htmlFor = "recovery-confirm-password";

    const confirmInput = document.createElement("input");
    confirmInput.id = "recovery-confirm-password";
    confirmInput.type = "password";
    confirmInput.minLength = 8;
    confirmInput.autocomplete = "new-password";
    confirmInput.required = true;
    confirmInput.placeholder = "Confirm new password";

    const submitButton = document.createElement("button");
    submitButton.type = "submit";
    submitButton.textContent = "Update Password";

    const fieldOne = document.createElement("div");
    fieldOne.className = "auth-input-group";
    fieldOne.append(passwordLabel, passwordInput);

    const fieldTwo = document.createElement("div");
    fieldTwo.className = "auth-input-group";
    fieldTwo.append(confirmLabel, confirmInput);

    passwordRecoveryForm.append(
        heading,
        fieldOne,
        fieldTwo,
        submitButton
    );

    document.querySelector(".auth-card").appendChild(
        passwordRecoveryForm
    );

    passwordRecoveryForm.addEventListener(
        "submit",
        async event => {

            event.preventDefault();

            clearAuthMessage();

            const password = passwordInput.value;
            const confirmPassword = confirmInput.value;

            if (password.length < 8) {

                showAuthMessage(
                    "Password must contain at least 8 characters.",
                    "error"
                );

                return;
            }

            if (password !== confirmPassword) {

                showAuthMessage(
                    "Passwords do not match.",
                    "error"
                );

                return;
            }

            setButtonLoading(
                submitButton,
                true,
                "Update Password"
            );

            try {

                const { error } =
                    await supabaseClient.auth.updateUser({
                        password
                    });

                if (error) {
                    throw error;
                }

                passwordRecoveryForm.reset();

                showAuthMessage(
                    "Your password has been updated successfully.",
                    "success"
                );

                const { data } =
                    await supabaseClient.auth.getSession();

                updateUserInterface(data.session);

            } catch (error) {

                console.error("Password update error:", error);

                showAuthMessage(
                    error.message || "Unable to update password.",
                    "error"
                );

            } finally {

                setButtonLoading(
                    submitButton,
                    false,
                    "Update Password"
                );

            }

        }
    );

    return passwordRecoveryForm;
}


/* =========================================
   PROFILE MENU
========================================= */

profileOpen.addEventListener("click", () => {

    profileMenu.hidden = !profileMenu.hidden;

});

document.addEventListener("click", event => {

    if (
        !userProfile.contains(event.target)
    ) {
        profileMenu.hidden = true;
    }

});


/* =========================================
   USER LOGOUT
========================================= */

logoutButton.addEventListener("click", async () => {

    logoutButton.disabled = true;

    try {

        const { error } =
            await supabaseClient.auth.signOut();

        if (error) {
            throw error;
        }

        updateUserInterface(null);

        closeAuthModal();

        showLoginView();

        console.log("User logged out successfully.");

    } catch (error) {

        console.error("Logout error:", error);

        alert(error.message || "Unable to log out.");

    } finally {

        logoutButton.disabled = false;

    }

});


/* =========================================
   AUTHENTICATION STATE LISTENER
========================================= */

supabaseClient.auth.onAuthStateChange(
    (event, session) => {

        updateUserInterface(session);

        if (event === "SIGNED_IN") {

            closeAuthModal();

        }

        if (event === "SIGNED_OUT") {

            updateUserInterface(null);

        }

        if (event === "PASSWORD_RECOVERY") {

            hideAllForms();

            authTitle.textContent = "Reset your password";

            authDescription.textContent =
                "Enter your new password below.";

            passwordRecoveryForm =
                createPasswordRecoveryForm();

            passwordRecoveryForm.hidden = false;

            openAuthModal();

        }

    }
);


/* =========================================
   INITIAL SESSION CHECK
========================================= */

async function initializeAuthentication() {

    try {

        const { data, error } =
            await supabaseClient.auth.getSession();

        if (error) {
            throw error;
        }

        updateUserInterface(data.session);

    } catch (error) {

        console.error(
            "Authentication initialization error:",
            error
        );

        updateUserInterface(null);

    }

}


/* =========================================
   INITIALIZE
========================================= */

showLoginView();

initializeAuthentication();

console.log("OpenMap authentication initialized.");

// Enforce login before website access

function enforceLoginAccess(session) {
    const isLoggedIn = Boolean(session);

    document.documentElement.classList.toggle(
        "auth-locked",
        !isLoggedIn
    );

    if (!isLoggedIn) {
        authModal.classList.add("active");
        loginForm.hidden = false;
        signupForm.hidden = true;
        resetForm.hidden = true;
    } else {
        authModal.classList.remove("active");
    }
}

// Check existing login session
async function checkLoginAccess() {
    const { data, error } =
        await window.openMapSupabase.auth.getSession();

    if (error) {
        console.error("Session verification failed:", error);
        enforceLoginAccess(null);
        return;
    }

    enforceLoginAccess(data.session);
}

// Monitor login and logout events
window.openMapSupabase.auth.onAuthStateChange(
    (event, session) => {
        enforceLoginAccess(session);
    }
);

checkLoginAccess();


// ACCOUNT SETTINGS

const accountSettingsModal = document.getElementById(
    "account-settings-modal"
);

const accountSettingsOpen = document.getElementById(
    "account-settings-open"
);

const accountSettingsClose = document.getElementById(
    "account-settings-close"
);

const profileUpdateForm = document.getElementById(
    "profile-update-form"
);

const passwordUpdateForm = document.getElementById(
    "password-update-form"
);

const profileEditName = document.getElementById(
    "profile-edit-name"
);

const newPasswordInput = document.getElementById(
    "new-password"
);

const confirmNewPasswordInput = document.getElementById(
    "confirm-new-password"
);

const accountSettingsMessage = document.getElementById(
    "account-settings-message"
);

function showAccountMessage(message, isError = false) {
    accountSettingsMessage.textContent = message;
    accountSettingsMessage.className =
        `auth-message ${isError ? "error" : "success"}`;
}

function clearAccountMessage() {
    accountSettingsMessage.textContent = "";
    accountSettingsMessage.className = "auth-message";
}

/* ============================================================
   OPEN ACCOUNT SETTINGS
   (also opened from the toolbar's settings button)
============================================================ */

async function openAccountSettings() {

    clearAccountMessage();

    profileMenu.hidden = true;

    accountSettingsModal.classList.add("active");

    const { data, error } =
        await window.openMapSupabase.auth.getUser();

    if (error || !data.user) {

        showAccountMessage(
            "Unable to load account details. Please log in again.",
            true
        );

        return;
    }

    profileEditName.value =
        data.user.user_metadata?.full_name || "";

    profileEditName.focus();

}

window.openAccountSettings = openAccountSettings;

accountSettingsOpen.addEventListener(
    "click",
    openAccountSettings
);

accountSettingsClose.addEventListener("click", () => {
    accountSettingsModal.classList.remove("active");
});

// Close settings when clicking outside the card
accountSettingsModal.addEventListener("click", (event) => {
    if (event.target === accountSettingsModal) {
        accountSettingsModal.classList.remove("active");
    }
});

// UPDATE PROFILE
profileUpdateForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const fullName = profileEditName.value.trim();

    if (!fullName) {
        showAccountMessage("Please enter your name.", true);
        return;
    }

    const saveButton = document.getElementById(
        "profile-save-button"
    );

    saveButton.disabled = true;
    saveButton.textContent = "Saving...";

    const { data, error } =
        await window.openMapSupabase.auth.updateUser({
            data: {
                full_name: fullName
            }
        });

    saveButton.disabled = false;
    saveButton.textContent = "Save Profile";

    if (error) {
        showAccountMessage(error.message, true);
        return;
    }

    setProfileIdentity(
        data.user.user_metadata?.full_name || fullName,
        data.user.email
    );

    showAccountMessage("Profile updated successfully.");
});

// CHANGE PASSWORD
passwordUpdateForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const newPassword = newPasswordInput.value;
    const confirmPassword = confirmNewPasswordInput.value;

    if (newPassword.length < 8) {
        showAccountMessage(
            "Password must contain at least 8 characters.",
            true
        );
        return;
    }

    if (newPassword !== confirmPassword) {
        showAccountMessage("Passwords do not match.", true);
        return;
    }

    const passwordButton = document.getElementById(
        "password-save-button"
    );

    passwordButton.disabled = true;
    passwordButton.textContent = "Updating...";

    const { error } =
        await window.openMapSupabase.auth.updateUser({
            password: newPassword
        });

    passwordButton.disabled = false;
    passwordButton.textContent = "Update Password";

    if (error) {
        showAccountMessage(error.message, true);
        return;
    }

    passwordUpdateForm.reset();

    showAccountMessage("Password updated successfully.");
});